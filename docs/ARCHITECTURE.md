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
5. **Plan limits** are checked with Clerk `auth().has(...)` in
   `hasMentorCapacity` inside `createMentor` (and for the UI via
   `newMentorPermissions`). The page hiding the form is not the security
   boundary.

### Plans

- `pro_learner` -> unlimited mentors.
- feature `3_mentor_limit` -> 3 mentors.
- feature `10_mentor_limit` -> 10 mentors.
- otherwise -> 0 mentors (upgrade required).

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
| `user_id` | Clerk user id |
| `created_at` | timestamp |

### `bookmarks`
| Column | Notes |
|---|---|
| `id` | primary key |
| `mentor_id` | references `mentors.id` |
| `user_id` | Clerk user id |

The repository does not contain SQL migrations or RLS policies. Configure
tables and row-level policies in the Supabase project.

## Server actions

Defined in `lib/actions/mentor.actions.ts` and `lib/actions/voice.actions.ts`.

| Action | Auth | Input validation | Rate limit |
|---|---|---|---|
| `createMentor` | user + plan capacity | Zod: trimmed name, enum subject/voice/style, topic 1-200, duration int 1-480 | 10/min/user |
| `getAllMentors` | public | page/limit capped; subject/topic sanitized (PostgREST-safe characters only) | 120/min/IP |
| `getMentor` | public | id format check; invalid id returns `null` | - |
| `addToSessionHistory` | user | id format check | 20/min/user |
| `getUserSessions` | user (own) | `limit` int 1-100 (default 10) | - |
| `getUserMentors` | user (own) | - | - |
| `getUserPlan` | optional | - | - |
| `newMentorPermissions` | user | - | - |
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
   - loads `subject`, `topic`, `voice`, `style` from `mentors` (client values are ignored);
   - maps legacy values to the allowed enums and sanitizes `topic`
     (strips braces/control characters, collapses whitespace, max 200 chars);
   - builds the assistant DTO with `configureAssistant(voice, style)` from
     `lib/utils.ts` (voice config, tutor system prompt, first message);
   - POSTs `{ assistant, assistantOverrides: { variableValues: { subject, topic, style }, clientMessages: ["transcript"], serverMessages: [] } }`
     to `https://api.vapi.ai/call/web` with `Authorization: Bearer VAPI_API_KEY`;
   - returns `{ ok: true, webCall: { id, webCallUrl, transport: { callToken, videoRecordingStartMode }, artifactPlan, assistant } }`
     or `{ ok: false, error }`.
4. The browser calls `vapi.reconnect(webCall)` on the SDK instance from
   `lib/vapi.sdk.ts` (constructed with an empty token; it makes no API calls).
5. The SDK emits events handled by `MentorComponent`:
   - `call-start` -> status ACTIVE
   - `message` (final transcripts) -> appended to the on-screen transcript
   - `speech-start` / `speech-end` -> sound-wave animation
   - `call-end` -> status FINISHED and `addToSessionHistory(mentorId)`
   - `error`, `call-start-failed` -> generic error message shown; details logged in the browser console
6. Transcripts live only in component state and are cleared on page reload.

### Assistant configuration (`lib/utils.ts`)

- Transcriber: Deepgram `nova-3`, language `multi` (English/Hindi/Hinglish).
- Model: OpenAI `gpt-4o-mini` with a tutor system prompt that stays on
  `{{ topic }}` / `{{ subject }}`, uses `{{ style }}`, keeps replies short and
  spoken-style, replies in the student's language (Devanagari for Hindi), and
  treats topic/subject/style as data rather than instructions.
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
