# Nexora Architecture

Last updated: December 2026

## Overview

Nexora is a voice-powered AI learning platform built on Next.js 16 (App
Router), TypeScript, Clerk (auth, subscription plans), Supabase (PostgreSQL),
Vapi AI (voice pipeline), Tailwind CSS v4 and shadcn/ui components.

Users create AI mentors and hold real-time voice sessions with them. The
browser never holds a Vapi API key: the server creates each web call and the
browser joins it.

## System diagram

```
+----------------------------- Browser -----------------------------+
|  React client components                                           |
|  - MentorForm (create mentor)                                      |
|  - MentorCard (bookmarks)                                          |
|  - MentorComponent (voice UI + @vapi-ai/web SDK via reconnect)     |
+------------------------------+-------------------------------------+
                               | HTTPS / Server Action calls
                               v
+-------------------------- Next.js server --------------------------+
|  proxy.ts (Clerk middleware; route protection)                     |
|  Server Components (pages fetch data through server actions)       |
|  Server Actions                                                    |
|    lib/actions/mentor.actions.ts                                   |
|    lib/actions/voice.actions.ts   (creates Vapi web calls)        |
|  lib/validation.ts  lib/rateLimit.ts  lib/errorLogger.ts           |
+--------+------------------+----------------------+----------------+
         |                  |                      |
         v                  v                      v
   +-----------+     +--------------+      +--------------------+
   | Clerk     |     | Supabase     |      | Vapi REST API      |
   | auth,     |     | PostgreSQL   |      | POST /call/web     |
   | plans     |     | (Clerk JWT)  |      +---------+----------+
   +-----------+     +--------------+                |
                                                    v
                                          Vapi voice pipeline
                                          (Deepgram STT, OpenAI LLM,
                                           ElevenLabs / Vapi TTS,
                                           WebRTC via Daily)
```

## Routes and access control

Protected by `proxy.ts` (`clerkMiddleware` + `createRouteMatcher`):

- `/dashboard(.*)`
- `/profile(.*)`
- `/subscriptions(.*)`
- `/mentor/new-mentor(.*)`
- `/mentor/:id`

Public: `/`, `/sign-in`, `/mentor` (the mentor library).

Server actions do not rely on `proxy.ts`: every action checks `auth()`
independently so they are safe even if invoked directly.

## Authentication and authorization

1. **Clerk** validates the session and issues a token.
2. **`proxy.ts`** calls `auth.protect()` for protected pages, redirecting
   unauthenticated users to `/sign-in`.
3. **Server actions** call `await auth()` themselves. Every user-scoped read
   (`getUserSessions`, `getUserMentors`, `getBookmarkedMentors`,
   `getBookmarkedMentorIds`) derives `userId` from `auth()`; no action accepts
   a client-supplied user id. Writes (`createMentor`, `addToSessionHistory`,
   bookmarks, `startMentorSession`) require a signed-in user.
4. **Supabase** is accessed from the server with the publishable key plus a
   Clerk access token (`lib/supabase.ts`), so database authorization can also
   be enforced with row-level policies in Supabase.
5. **Plan limits** are resolved from Clerk `auth().has(...)` in
   `lib/planServer.ts` and `lib/plans.ts`, then enforced server-side in
   `createMentor` (via `getMentorCapacityForUser`) and `startMentorSession`.
   The UI only mirrors the limits.

### Plans

| Tier | Mentors | Conversations | Features |
|---|---|---|---|
| Basic Plan | 2 | 3 / UTC calendar month, max 2 per mentor | AI session recaps |
| Core Learner (`core_learner`, legacy `10_mentor_limit`) | 5 | Unlimited | Saved transcripts, inline quizzes, monthly report |
| Pro Learner (`pro_learner`) | Unlimited | Unlimited | Full performance dashboard |

Monthly conversations are counted in `lib/quotaServer.ts` from `session_history`
rows in the current UTC month with statuses `active`/`completed`/`expired`
(plus fresh `reserved` holds). `cancelled`, `refunded` and `legacy` rows do not
consume quota. `getUsageSummary()` feeds the navbar counters; `getMonthlyReport`
and `getPerformanceStats` gate the Core/Pro dashboard sections.

## Data model

Tables used by the code (Supabase / PostgreSQL):

### `mentors`
| Column | Notes |
|---|---|
| `id` | primary key |
| `name` | 2-100 chars |
| `subject` | `maths`, `language`, `science`, `history`, `coding`, `economics`, `other` |
| `topic` | 1-200 chars |
| `voice` | `male` or `female` |
| `style` | `formal` or `casual` |
| `duration` | minutes, 1-480 |
| `author` | Clerk user id of the creator |
| `created_at` / `updated_at` | timestamps |

### `session_history`
| Column | Notes |
|---|---|
| `id` | primary key |
| `mentor_id` | references `mentors.id` |
| `user_id` | Clerk user id of the learner who started it |
| `status` | `reserved`, `active`, `completed`, `cancelled` (never connected), `refunded` (internal error), `expired`, `legacy` (pre-upgrade rows) |
| `planned_seconds` | session length snapshot at start |
| `started_at` / `expires_at` / `ended_at` | server-clock timing; `expires_at` drives the countdown |
| `duration_seconds` | time actually spent |
| `transcript` | `jsonb` array of `{ role, content }` final transcript turns |
| `created_at` | timestamp |

### `session_reviews`
One review per completed session: `session_id` (PK, references `session_history.id`), `mentor_id`, `user_id`, `rating` 1-5, `comment` (<= 500 chars), timestamps.

### `session_ai_artifacts`
Cached AI output per session: PK `(session_id, kind)` where `kind` is `summary` or `quiz`, `payload jsonb`, `model`, `created_at`. Generated once via OpenRouter, then reused.

### `mentor_stats` (view)
`mentor_id`, `plays`, `learners` (distinct users), `avg_rating`, `review_count`. Counts `active`/`completed`/`expired` sessions only.

### `bookmarks`
| Column | Notes |
|---|---|
| `id` | primary key |
| `mentor_id` | references `mentors.id` |
| `user_id` | Clerk user id |

The repository does not contain RLS policies. Configure them in the Supabase
project. Feature-upgrade schema changes live in
`supabase/migrations/20261229_feature_upgradation.sql` and must be applied to
the Supabase project.

## Server actions

Defined in `lib/actions/mentor.actions.ts` and `lib/actions/voice.actions.ts`.

| Action | Auth | Input validation | Rate limit |
|---|---|---|---|
| `createMentor` | user + plan capacity | Zod: trimmed name, enum subject/voice/style, topic 1-200, duration int 1-480 | 10/min/user |
| `getAllMentors` | public | page/limit capped; subject/topic sanitized (PostgREST-safe characters only) | 120/min/IP |
| `getMentor` | public | id format check; invalid id returns `null` | - |
| `addToSessionHistory` | user | id format check | 20/min/user |
| `getUserSessions` | user (own) | `limit` int 1-100 (default 10) | - |
| `activateSession` / `cancelSession` / `completeSession` / `refundSession` | user (own) | id format check; ownership; transcript sanitized | refunds 5/day/user |
| `getMentorAllowance` / `getPastSessions` / `getSessionTranscript` | user (own; transcript Core+) | id format check | - |
| `submitSessionReview` | user (own, completed session) | rating 1-5, comment <= 500 | 10/min/user |
| `getSessionSummary` / `getSessionQuiz` | user (own, cached; quiz Core+) | id format check; Zod-validated AI output | 12/min/user |
| `getMonthlyReport` / `getPerformanceStats` | user (Core+ / Pro) | - | - |
| `getUserMentors` | user (own) | - | - |
| `getUserPlan` | optional | - | - |
| `newMentorPermissions` / `getUsageSummary` | user | - | - |
| `addBookmark` / `removeBookmark` | user | id format check | 30/min/user |
| `getBookmarkedMentors` / `getBookmarkedMentorIds` | user (own) | - | - |
| `startMentorSession` | user | id format check; loads mentor server-side | 10/min/user |

Errors: server actions log details with `errorLogger` and throw/return
user-safe messages. Raw database/Vapi error messages are not sent to clients.
Zod validation messages are returned for invalid user input.

## Voice session flow

1. The user clicks **Start Session** in `components/MentorComponent.tsx`.
2. The client calls `startMentorSession(mentorId)` (`lib/actions/voice.actions.ts`).
3. The action:
   - requires a signed-in user and applies the rate limit;
   - loads `subject`, `topic`, `voice`, `style`, `duration` from `mentors` (client values are ignored);
   - maps legacy values to the allowed enums and sanitizes `topic`
     (strips braces/control characters, collapses whitespace, max 200 chars);
   - enforces the Basic Plan quota (3 conversations per UTC calendar month across all
     mentors, including max 2 per mentor): counts `active`/`completed`/`expired` rows plus
     fresh `reserved` rows (a reservation holds a slot for 2 minutes, so failed
     connections never use a credit). Core and Pro are unlimited;
   - inserts a `reserved` row and builds the assistant DTO with
     `configureAssistant(voice, style, duration)` from `lib/utils.ts`
     (voice config, tutor prompt with time-pacing rules, `maxDurationSeconds` hard cutoff);
   - POSTs `{ assistant, assistantOverrides: { variableValues: { subject, topic, style, duration }, clientMessages: ["transcript"], serverMessages: [] } }`
     to `https://api.vapi.ai/call/web` with `Authorization: Bearer VAPI_API_KEY`;
     releases the reservation if the call cannot be created;
   - returns `{ ok: true, webCall, sessionId, allowance }` or `{ ok: false, error, code }`.
4. The browser calls `vapi.reconnect(webCall)` on the SDK instance from
   `lib/vapi.sdk.ts` (constructed with an empty token; it makes no API calls).
5. The SDK emits events handled by `MentorComponent`:
   - `call-start` -> `activateSession` sets `started_at`/`expires_at` on the server;
     the countdown runs from the server deadline (skew-corrected) and the mentor
     page shows the time left with a progress bar;
   - `message` (final transcripts) -> prepended to the on-screen transcript and kept in a ref;
   - `speech-start` / `speech-end` -> sound-wave animation;
   - `call-end` -> `completeSession` stores `duration_seconds` and the transcript, then the
     review dialog opens; `vapi.stop()` at zero ends the session the same way;
   - `error` after connecting -> `refundSession` returns the play; `call-start-failed`,
     failed joins -> `cancelSession` releases the reservation; details are logged.
6. Time pacing: at 50% the client sends a system `add-message` time check; with
   `min(2 min, 25%)` left it sends one with `triggerResponseEnabled` so the mentor wraps up.
7. The mentor page lists the signed-in user's own completed sessions ("Past Sessions").
   Opening one loads the transcript and a cached AI summary (OpenRouter, Gemini Flash);
   the Quiz tab lazily generates and caches 5 MCQs. `getUserSessions` powers "Recent Sessions"
   on the dashboard/profile and always filters by `user_id = auth()`.

### Assistant configuration (`lib/utils.ts`)

- Transcriber: Deepgram `nova-3`, language `multi` (English/Hindi/Hinglish).
- Model: OpenAI `gpt-4o-mini` with a tutor system prompt that stays on
  `{{ topic }}` / `{{ subject }}`, uses `{{ style }}`, keeps replies short and
  spoken-style, replies in the student's language (Devanagari for Hindi), and
  treats topic/subject/style as data rather than instructions. `{{ duration }}`
  adds time-pacing rules; `maxDurationSeconds` ends the call at the limit.
- Voice: Vapi provider (`Sagar` for male/casual, etc.) or ElevenLabs voices
  for the remaining combinations, with a female/formal fallback.
- First message: `Hello, let's start the session. Today we'll be talking about {{topic}}.`

## Security measures

- **No secret in the browser:** `VAPI_API_KEY` is only read in a server action.
  `CLERK_SECRET_KEY` is server-only. Everything exposed to the client is
  either designed to be public (Clerk publishable key, Supabase publishable
  key) or short-lived call join data.
- **Input validation:** `lib/validation.ts` holds the enum lists, id format
  check (alphanumeric/underscore/hyphen up to 64 chars), `sanitizeSearchTerm`
  (strips characters meaningful to PostgREST filters before building `ilike`
  patterns) and `sanitizePromptText`.
- **Query safety:** Supabase queries are built with the query builder and
  sanitized terms; no raw SQL.
- **Rate limiting:** `lib/rateLimit.ts` implements a fixed-window in-memory
  limiter. It is best-effort per server instance; use a shared store
  (Redis or Postgres) for hard guarantees across instances.
- **Security headers** (`next.config.ts`): `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`,
  `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
  `poweredByHeader` is disabled.
- **Error handling:** `lib/errorLogger.ts` logs WARN/ERROR/CRITICAL in all
  environments (INFO only in development). A Sentry-style integration is a
  TODO in that file.
- **Dependencies:** Next.js 16.5.x and Clerk 6.39.x; `npm audit --omit=dev`
  reports 0 vulnerabilities at the time of writing.

## Project structure

```
app/
  layout.tsx, page.tsx (landing), globals.css
  dashboard/, mentor/, mentor/[id]/, mentor/new-mentor/
  profile/, sign-in/[[...sign-in]]/, subscriptions/
components/
  MentorComponent.tsx (voice session UI)
  MentorForm.tsx (create form)
  MentorCard.tsx, RecentlyCompleted.tsx, RecentlyCreated.tsx
  Navbar.tsx, NavItems.tsx, Footer.tsx, CTA.tsx
  SubjectFilter.tsx, SubjectInput.tsx, skeletons.tsx
  ui/ (shadcn/ui primitives)
lib/
  actions/mentor.actions.ts
  actions/voice.actions.ts
  supabase.ts
  utils.ts (cn + configureAssistant)
  validation.ts
  rateLimit.ts
  errorLogger.ts
  vapi.sdk.ts
proxy.ts                 Clerk middleware / protected routes
next.config.ts           security headers + image config
types/                   global TypeScript declarations
constants/               soundwaves.json (Lottie animation data)
public/                  images + icons
```

## Environment variables

See `.env.example`. `.env.local` is gitignored.

| Variable | Scope | Used by |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | public | Clerk provider |
| `CLERK_SECRET_KEY` | server | Clerk server SDK |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | public | Clerk redirects (`/sign-in`) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | public | Clerk redirect after sign-in |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | public | Clerk redirect after sign-up |
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase client |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | public | Supabase client |
| `VAPI_API_KEY` | server only | `startMentorSession` (`POST /call/web`) |

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
npm run build                # production build + type-check
npm run lint                 # ESLint
```

## Known gaps and next steps

- Session transcripts are not stored in the database.
- Session `duration` is not enforced by a timer; `duration` is informational.
- Rate limiter is in-memory per instance.
- No unique constraints enforced in code for duplicate bookmarks/history rows.
- Supabase RLS policies are not in the repo.
- `errorLogger` needs a production transport (e.g. Sentry).
- No automated test suite yet.
- Some pre-existing ESLint errors remain (`app/mentor/new-mentor/page.tsx`
  unescaped apostrophes); warnings exist for unused imports in a few components.
