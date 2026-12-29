# Nexora Quick Reference

## What is Nexora?

A voice-powered AI learning platform. Users create personalized AI mentors
(name, subject, topic, voice, teaching style, session duration) and learn
through real-time voice conversations with them. Built with Next.js 16,
TypeScript, Clerk, Supabase, Vapi AI and Tailwind CSS v4.

## Architecture in 30 seconds

```
Browser (React client components + Vapi web SDK)
   |
   v
Next.js server (Server Components, Server Actions, proxy.ts route protection)
   |-- Clerk      authentication, subscriptions/plans
   |-- Supabase   PostgreSQL data (mentors, session_history, bookmarks)
   |-- Vapi AI    voice pipeline (STT -> LLM -> TTS)
```

- The Vapi API key stays on the server. `startMentorSession` creates the web
  call and the browser only joins it with `vapi.reconnect(webCall)`.
- All database writes and user-scoped reads go through server actions in
  `lib/actions/`. User identity always comes from Clerk `auth()`, never from
  client-supplied ids.

## User journey

1. Sign in with Clerk (`/sign-in`).
2. Create a mentor (`/mentor/new-mentor`) if the current plan allows it.
3. Browse the mentor library (`/mentor`) and filter by subject/topic.
4. Start a session (`/mentor/[id]`), talk to the mentor, read the live transcript.
5. End the session; it is recorded in `session_history` and shown on
   `/dashboard` and `/profile`.

## Routes

| Route | Description | Auth |
|---|---|---|
| `/` | Landing page (hero, features, pricing) | Public |
| `/sign-in` | Clerk sign-in / sign-up | Public |
| `/mentor` | Mentor library with subject/topic filtering | Public |
| `/dashboard` | Recent sessions | Required |
| `/mentor/new-mentor` | Create a mentor | Required |
| `/mentor/[id]` | Voice session with a mentor | Required |
| `/profile` | Profile, created mentors, sessions, bookmarks, plan | Required |
| `/subscriptions` | Clerk pricing table | Required |

Route protection lives in `proxy.ts` (Clerk `clerkMiddleware` +
`createRouteMatcher`). Each server action also checks auth independently.

## Subscription plans

Plan definitions live in `lib/plans.ts`; Clerk entitlements are resolved in
`lib/planServer.ts` (`pro_learner` -> Pro, `core_learner` / legacy
`10_mentor_limit` -> Core, everything else -> Basic).

| Plan | Mentors | Conversations | Unlocked extras |
|---|---|---|---|
| Basic Plan (free) | 2 | 3 / calendar month (UTC), max 2 per mentor | AI session recaps |
| Core Learner | 5 | Unlimited | Saved history/transcripts, AI quizzes, monthly report |
| Pro Learner | Unlimited | Unlimited | Everything in Core + full performance dashboard |

- Monthly conversations are counted from `session_history` rows created in the
  current UTC calendar month with status `active`, `completed`, `expired` (plus
  fresh `reserved` holds); `cancelled`/`refunded`/`legacy` do not count.
- The navbar pill shows remaining mentor slots and conversations via
  `getUsageSummary()`.
- Limits are enforced server-side in `createMentor`, `startMentorSession`, and
  the feature-gated actions; the UI only mirrors them.

## Server actions

`lib/actions/mentor.actions.ts`:

| Action | Auth | Notes |
|---|---|---|
| `createMentor(data)` | Required | Validates enums/fields, enforces plan limit, rate limited 10/min |
| `getAllMentors({ limit, page, subject, topic })` | Public | Paginated library search, sanitized filters, 120/min per IP |
| `getMentor(id)` | Public | Returns a mentor or `null` for invalid ids |
| `addToSessionHistory(mentorId)` | Required | Records a completed session, 20/min |
| `getUserSessions(limit)` | Required | Current user's recent sessions |
| `getUserMentors()` | Required | Current user's created mentors |
| `getUserPlan()` | Optional | Returns plan name, tier and `isFinal` |
| `newMentorPermissions()` | Required | Returns mentor capacity (`mentorLimit`, `mentorsUsed`, `remaining`, `canCreate`) |
| `getUsageSummary()` | Optional | Plan + remaining mentors/conversations for the navbar |

`lib/actions/session.actions.ts`:

| Action | Auth | Notes |
|---|---|---|
| `getMentorAllowance(mentorId)` | Required | Plan-aware monthly/per-mentor remaining counts |
| `getSessionTranscript(sessionId)` | Required (Core+) | `upgrade_required` on Basic |
| `getSessionSummary(sessionId)` | Required | AI recap (all plans, cached) |
| `getSessionQuiz(sessionId)` | Required (Core+) | 5-MCQ quiz, `upgrade_required` on Basic |

`lib/actions/insights.actions.ts`:

| Action | Auth | Notes |
|---|---|---|
| `getMonthlyReport()` | Required (Core+) | Current-month learning report |
| `getPerformanceStats()` | Required (Pro) | All-time stats and subject breakdown |
| `addBookmark(mentorId)` / `removeBookmark(mentorId)` | Required | 30/min |
| `getBookmarkedMentors()` / `getBookmarkedMentorIds()` | Required | Current user's bookmarks |

`lib/actions/voice.actions.ts`:

| Action | Auth | Notes |
|---|---|---|
| `startMentorSession(mentorId)` | Required | Rate limited 10/min; builds the assistant server-side and creates a Vapi web call; returns join details only |

## Data model

- `mentors`: `id`, `name`, `subject`, `topic`, `voice`, `style`, `duration`, `author` (Clerk user id), `created_at`
- `session_history`: `id`, `mentor_id` (-> mentors), `user_id` (Clerk user id), `created_at`
- `bookmarks`: `id`, `mentor_id`, `user_id`

Allowed values: subjects `maths | language | science | history | coding | economics | other`,
voice `male | female`, style `formal | casual`, duration 1-480 minutes.

## Environment variables

Copy `.env.example` to `.env.local` and fill in the values. `.env.local` is gitignored.

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=
VAPI_API_KEY=
```

`VAPI_API_KEY` is a private, server-only key. Never prefix it with `NEXT_PUBLIC_`.

## Developer commands

```bash
npm install        # install dependencies
npm run dev        # start dev server at http://localhost:3000
npm run build      # production build (also type-checks)
npm run start      # start production server
npm run lint       # run ESLint
npx tsc --noEmit   # type-check only
```

## Key files

| Path | Purpose |
|---|---|
| `proxy.ts` | Clerk middleware and protected-route matcher |
| `lib/actions/mentor.actions.ts` | Mentor, session history, bookmark, plan actions |
| `lib/actions/voice.actions.ts` | Server-side Vapi web call creation |
| `lib/supabase.ts` | Supabase client using Clerk access token |
| `lib/utils.ts` | `cn` helper and `configureAssistant` Vapi assistant config |
| `lib/validation.ts` | Enums, id validation, search/prompt sanitizers |
| `lib/rateLimit.ts` | In-memory per-user/IP rate limiter |
| `lib/errorLogger.ts` | Logging utility (console; Sentry placeholder) |
| `lib/vapi.sdk.ts` | Browser Vapi SDK instance (joined via `vapi.reconnect`) |
| `components/MentorComponent.tsx` | Voice session UI, Vapi events, transcript |
| `components/MentorForm.tsx` | Create-mentor form (React Hook Form + Zod) |
| `next.config.ts` | Security headers and image remote patterns |

## Common issues

| Symptom | Things to check |
|---|---|
| Voice session fails to start | `VAPI_API_KEY` must be a private Vapi key, valid and server-side; check server logs for the Vapi status code |
| "User is not signed in" | Clerk keys/sign-in URL env vars; clear cookies and retry |
| "You've reached your mentor limit" | Current plan features in Clerk; mentor count in `mentors` table |
| Database requests fail | Supabase URL/publishable key; Clerk session token; table names |
| Redirect loop on protected pages | `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / fallback URLs |
| Session not showing in history | `addToSessionHistory` runs on `call-end`; check the network/server logs |

## Known gaps

- Transcripts are kept only in client state during a session, not persisted.
- Mentor `duration` is displayed but not enforced by a session timer.
- Rate limiting is in-memory and per instance; use a shared store for strict limits.
- Supabase Row Level Security policies are not defined in this repository.
- `errorLogger` logs to the console; a Sentry-style integration is still a TODO.
