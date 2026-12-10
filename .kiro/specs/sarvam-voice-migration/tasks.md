# Implementation Plan: Sarvam Voice Migration

## Overview

This task plan implements the Sarvam voice migration following a phase-by-phase approach. Each phase builds on the previous one, ensuring safety and testability. The implementation is structured to maintain existing functionality while incrementally adding Sarvam support.

**CRITICAL**: Do NOT commit or merge the `feature/sarvam-migration` branch without explicit confirmation from the project owner.

## Implementation Language

- **Language**: TypeScript
- **Runtime**: Node.js (relay), Next.js (browser app)
- **Package Manager**: npm

## Tasks

### Phase 0: Project Inventory and Verification

- [x] 0.1 Document current Vapi implementation patterns
  - _Requirements: 3.1-3.13_
  - Read `MentorComponent.tsx` and document state management
  - Read `lib/vapi.sdk.ts` and document API patterns
  - Read `lib/utils.ts` configureAssistant function
  - Document current transcript flow
  - Create `docs/VOICE.md` with findings

- [x] 0.2 Verify Sarvam API details
  - _Requirements: 15.7_
  - Confirm Sarvam Saaras STT endpoint and authentication
  - Confirm Sarvam 105B Conversations API and streaming support
  - Confirm Sarvam Bulbul V4 Flash TTS endpoint and streaming
  - Confirm actual speaker IDs for all voice/language combinations
  - Confirm audio format compatibility (PCM16 16kHz mono)
  - Document findings in `docs/VOICE.md` under "## Confirmed Sarvam Details"

- [x] 0.3 Verify sessions table existence
  - _Requirements: 8.1_
  - Check Supabase schema for existing `sessions` table
  - Document table structure if exists
  - Note any schema differences from design in `docs/VOICE.md`

- [x] 0.4 Run verification checks
  - _Requirements: N/A_
  - Run `npm run lint`
  - Run `npm run build`
  - Fix any existing linting or build errors
  - Document any blockers

### Phase 1: Database Schema and Types

- [ ] 1.1 Create database migration
  - _Requirements: 1.3, 14.1-14.15_
  - Create `supabase/migrations/<timestamp>_add_language_and_sessions.sql`
  - Add `language` column to `mentors` table with CHECK constraint
  - Create `sessions` table if not exists
  - Add all required columns per design
  - Add all three indexes

- [ ] 1.2 Update TypeScript types
  - _Requirements: 1.1-1.3, 8.14, 9.1_
  - Update `types/index.d.ts`
  - Add `language: 'en-IN' | 'hi-IN'` to CreateMentor interface
  - Add `language` to Mentor type if needed
  - Add SessionStatus type
  - Add SessionTranscriptMessage interface
  - Add Session interface
  - Add VoiceSessionState type
  - Add VoiceSessionHook interface
  - Add all relay message types
  - Add all relay event types

- [ ] 1.3 Update documentation
  - _Requirements: N/A_
  - Update `docs/VOICE.md` with final schema
  - Document any deviations from design

- [ ] 1.4 Verify Phase 1
  - _Requirements: N/A_
  - Run `npm run lint`
  - Run `npm run build`
  - Fix any type errors
  - Apply migration to development database
  - Verify `mentors` table has `language` column
  - Verify `sessions` table exists with correct schema

### Phase 2: Mentor Form and Server Actions

- [ ] 2.1 Create voice mapping module
  - _Requirements: 15.1-15.8_
  - Create `lib/sarvam.voices.ts`
  - Define SARVAM_VOICES constant with confirmed speaker IDs from Phase 0
  - Implement getSarvamVoice function
  - Export types

- [ ] 2.2 Update mentor form
  - _Requirements: 1.1-1.3_
  - Update `components/MentorForm.tsx`
  - Add language field to form schema with z.enum(['en-IN', 'hi-IN'])
  - Update duration max to 15 minutes
  - Add language to default values ('en-IN')
  - Add language FormField with English/Hindi options
  - Position after style field, before duration

- [ ] 2.3 Update mentor validation schema
  - _Requirements: 1.1-1.3, 2.1-2.3_
  - Update `lib/actions/mentor.actions.ts`
  - Update CreateMentorSchema to include language enum
  - Change duration max from 480 to 15
  - Ensure language is validated and inserted

- [ ] 2.4 Update newMentorPermissions logic
  - _Requirements: N/A_
  - Review `newMentorPermissions()` in mentor.actions.ts
  - If using documented count bug pattern, fix to use `{ count, error }`
  - Verify plan metadata key is consistent (`publicMetadata.tier`)

- [ ] 2.5 Verify Phase 2
  - _Requirements: N/A_
  - Run `npm run lint`
  - Run `npm run build`
  - Manually test creating English mentor
  - Manually test creating Hindi mentor
  - Verify language is saved in database
  - Verify duration validation works (reject > 15)

### Phase 3: Voice Relay Skeleton

- [ ] 3.1 Initialize relay project
  - _Requirements: 3.1-3.13_
  - Create `relay/` directory
  - Create `relay/package.json` with dependencies
  - Create `relay/tsconfig.json`
  - Create `relay/src/` directory
  - Run `npm install` in relay directory

- [ ] 3.2 Create relay types
  - _Requirements: N/A_
  - Create `relay/src/types.ts`
  - Define RelayMessage types
  - Define RelayEvent types
  - Define SessionStatus enum

- [ ] 3.3 Create utility modules
  - _Requirements: 3.3-3.5, 3.9-3.13_
  - Create `relay/src/logger.ts` with console logging
  - Create `relay/src/clerk.ts` with verifyClerkToken function
  - Create `relay/src/supabase.ts` with createSupabaseServiceClient function
  - Copy SARVAM_VOICES from browser code or import pattern

- [ ] 3.4 Create HTTP and WebSocket server
  - _Requirements: 3.1-3.7_
  - Create `relay/src/server.ts`
  - Set up HTTP server with GET /health endpoint
  - Set up WebSocketServer on /session path
  - Validate origin against ALLOWED_ORIGIN env var
  - Extract token from query parameter
  - Verify token with Clerk
  - Close connection with 4401 if invalid
  - Accept connection if valid
  - Add basic message handler (log only)
  - Add close and error handlers

- [ ] 3.5 Add relay environment variables
  - _Requirements: 16.1-16.9_
  - Update root `.env.local` with NEXT_PUBLIC_VOICE_RELAY_URL
  - Create `relay/.env.example` with all required vars
  - Document PORT, ALLOWED_ORIGIN, SARVAM_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLERK_SECRET_KEY
  - Create actual `relay/.env` from example (not committed)

- [ ] 3.6 Verify Phase 3
  - _Requirements: N/A_
  - Run `cd relay && npm install`
  - Run `cd relay && npm run typecheck`
  - Run `cd relay && npm run dev`
  - Verify server starts on PORT
  - Test `curl http://localhost:8080/health` returns `{"ok":true}`
  - Test WebSocket connection with invalid token (should reject 4401)
  - Stop relay server

### Phase 4: SessionRunner and Sarvam Pipeline

- [ ] 4.1 Create Sarvam client skeleton
  - _Requirements: 5.1-5.5, 6.1-6.8, 7.1-7.4_
  - Create `relay/src/sarvam.ts`
  - Define SarvamClientOptions interface
  - Create SarvamClient class with constructor
  - Implement connect() method (TODO comments for actual SDK calls)
  - Implement sendAudio() method (TODO comments)
  - Implement disconnect() method (TODO comments)
  - Add callback handlers for STT, LLM, TTS events

- [ ] 4.2 Implement SessionRunner core
  - _Requirements: 3.8-3.11, 8.1-8.14, 9.1-9.8, 13.1-13.5_
  - Create `relay/src/SessionRunner.ts`
  - Implement constructor with WebSocket and userId
  - Implement handleMessage() for binary and JSON messages
  - Implement handleStart() with mentor fetching
  - Implement buildSystemPrompt() using mentor config
  - Create session in database with status 'active'
  - Set up duration timer based on mentor.duration
  - Set up idle timer (60 seconds)
  - Implement handleStop() with reason parameter

- [ ] 4.3 Implement transcript management
  - _Requirements: 5.6-5.7, 8.1-8.14_
  - Add transcript array to SessionRunner
  - Implement handleTranscriptPartial() sending event to browser
  - Implement handleTranscriptFinal() adding to transcript
  - Implement handleAssistantComplete() adding to transcript
  - Implement saveTranscript() with every-5-messages logic
  - Update session in database on stop with final transcript

- [ ] 4.4 Implement state management
  - _Requirements: 9.1-9.8_
  - Add sendState() method to SessionRunner
  - Send 'CONNECTING' on start
  - Send 'LISTENING' when STT ready
  - Send 'THINKING' when processing LLM
  - Send 'SPEAKING' when TTS playing
  - Send 'ENDED' on session end

- [ ] 4.5 Implement duration and idle timeouts
  - _Requirements: 2.4-2.6, 13.1-13.5_
  - Set duration timer in handleStart()
  - Call handleStop('duration_limit') on timeout
  - Reset idle timer on audio received
  - Call handleStop('idle_timeout') on idle timeout
  - Clear both timers on handleStop()

- [ ] 4.6 Integrate SessionRunner into server
  - _Requirements: 3.8_
  - Update `relay/src/server.ts`
  - Create SessionRunner instance on WebSocket connection
  - Forward ws.onmessage to session.handleMessage()
  - Forward ws.onclose to session.handleClose()

- [ ] 4.7 Connect Sarvam pipeline (requires Phase 0 verification)
  - _Requirements: 5.1-5.5, 6.1-6.8, 7.1-7.4_
  - Implement actual STT connection in sarvam.ts
  - Implement actual LLM streaming in sarvam.ts
  - Implement actual TTS streaming in sarvam.ts
  - Add sentence buffering logic (., ?, !, ।, or 150 chars)
  - Add LLM 15-second timeout
  - Wire up all callbacks to SessionRunner

- [ ] 4.8 Implement retry logic
  - _Requirements: 12.1-12.3_
  - Add STT connection retry (max 2 attempts, 1s delay)
  - Add TTS connection retry (max 2 attempts, 1s delay)
  - Send error event to browser after retries exhausted

- [ ] 4.9 Verify Phase 4
  - _Requirements: N/A_
  - Run `cd relay && npm run typecheck`
  - Fix any type errors
  - Start relay server
  - Use WebSocket test client to simulate start message
  - Verify mentor is fetched from database
  - Verify session created in database
  - Verify state events are sent
  - Send test audio frames if Sarvam connected
  - Verify transcripts are processed
  - Stop relay server

### Phase 5: Browser Audio Capture and Playback

- [ ] 5.1 Create PCM worklet
  - _Requirements: 4.1-4.5_
  - Create `public/pcm-worklet.js`
  - Implement PCMProcessor class extending AudioWorkletProcessor
  - Set buffer size to 1600 samples (~100ms at 16kHz)
  - Implement process() method
  - Convert float32 to int16 PCM
  - Post message when buffer full
  - Register processor

- [ ] 5.2 Create audio capture manager
  - _Requirements: 4.1-4.9, 10.3-10.4_
  - Create `lib/voice/capture.ts`
  - Create AudioCapture class
  - Implement start() method with getUserMedia
  - Configure constraints: echoCancellation, noiseSuppression, autoGainControl, 16kHz, mono
  - Create AudioContext with 16kHz sample rate
  - Handle suspended state for Safari
  - Load pcm-worklet.js via audioWorklet.addModule
  - Create AudioWorkletNode and wire up
  - Handle worklet messages and forward to callback
  - Implement stop() method with cleanup
  - Implement mute() and unmute() methods

- [ ] 5.3 Create audio playback manager
  - _Requirements: 7.4-7.8, 11.6-11.7_
  - Create `lib/voice/playback.ts`
  - Create AudioPlayback class
  - Implement initialize() with AudioContext creation
  - Handle suspended state for Safari
  - Implement enqueue() method adding to queue
  - Implement playNext() with scheduling logic
  - Convert int16 PCM to float32
  - Create audio buffer and schedule playback
  - Track nextStartTime to prevent gaps
  - Implement clear() method for barge-in
  - Implement stop() method with cleanup

- [ ] 5.4 Create development test page (optional but recommended)
  - _Requirements: N/A_
  - Create `app/dev/voice/page.tsx` if dev routes allowed
  - Add simple UI with Start/Stop buttons
  - Test audio capture to relay
  - Test audio playback from relay
  - Verify Safari compatibility
  - Remove or disable before production

- [ ] 5.5 Verify Phase 5
  - _Requirements: N/A_
  - Run `npm run lint`
  - Run `npm run build`
  - Fix any build errors
  - Start relay server
  - Open dev page or test with browser console
  - Click start and grant microphone permission
  - Verify binary audio frames reach relay (check relay logs)
  - If relay returns test audio, verify playback works
  - Verify no console errors in browser
  - Test on Safari if available

### Phase 6: Integrate Sarvam Into MentorComponent

- [ ] 6.1 Create voice session hook
  - _Requirements: 4.1-4.9, 5.6-5.7, 7.4-7.8, 9.1-9.8, 10.1-10.7_
  - Create `lib/voice/useVoiceSession.ts`
  - Import AudioCapture and AudioPlayback
  - Use Clerk's useAuth for getToken
  - Set up state management with useState
  - Implement start() callback
  - Get Clerk token
  - Initialize AudioCapture and AudioPlayback
  - Connect WebSocket with token in query
  - Send start message with mentorId
  - Start audio capture with callback
  - Handle WebSocket messages (state, transcripts, audio, errors)
  - Implement stop() callback
  - Implement toggleMute() callback
  - Implement cleanup on unmount
  - Return hook interface

- [ ] 6.2 Update MentorComponent for Sarvam
  - _Requirements: 4.1-4.9, 9.1-9.8, 10.1-10.7_
  - Update `components/MentorComponent.tsx`
  - Import useVoiceSession hook
  - Replace Vapi logic with useVoiceSession
  - Remove Vapi imports and event handlers
  - Map relay states to UI call status
  - Update start button to call hook.start()
  - Update stop button to call hook.stop()
  - Update mute button to call hook.toggleMute()
  - Display partialTranscript with opacity/italic styling
  - Display messages from hook
  - Display error banner if hook.error exists
  - Remove addToSessionHistory call (relay owns this)

- [ ] 6.3 Add environment variable
  - _Requirements: 16.1_
  - Verify NEXT_PUBLIC_VOICE_RELAY_URL is in .env.local
  - Update `.env_example` if not present
  - Set to ws://localhost:8080/session for development

- [ ] 6.4 Keep Vapi code (do not delete yet)
  - _Requirements: 17.1-17.8_
  - Do NOT remove @vapi-ai/web from package.json
  - Do NOT delete lib/vapi.sdk.ts
  - Do NOT delete types/vapi.d.ts
  - Vapi removal happens in Phase 9 only

- [ ] 6.5 Verify Phase 6
  - _Requirements: N/A_
  - Run `npm run lint`
  - Run `npm run build`
  - Fix any build errors
  - Start relay server in background
  - Start Next.js dev server
  - Create a test mentor (English)
  - Navigate to mentor session page
  - Click Start Session
  - Grant microphone permission
  - Speak a test sentence
  - Verify partial transcript appears
  - Verify final transcript appears in messages
  - Verify assistant response (if Sarvam connected)
  - Test mute/unmute button
  - Click End Session
  - Verify session saved in database
  - Check Supabase sessions table for transcript

### Phase 7: Barge-in, Reliability, and UX Polish

- [ ] 7.1 Implement barge-in detection
  - _Requirements: 11.1-11.8_
  - Update `relay/src/SessionRunner.ts`
  - Track speaking state
  - Continue listening to STT during SPEAKING state
  - Detect user speech with ~400ms confirmation
  - Abort current LLM generation on barge-in
  - Abort current TTS generation on barge-in
  - Send 'audio.clear' event to browser
  - Return to LISTENING state

- [ ] 7.2 Implement audio.clear handling
  - _Requirements: 11.6-11.7_
  - Update `lib/voice/useVoiceSession.ts`
  - Handle 'audio.clear' event
  - Call playback.clear() to stop queued audio

- [ ] 7.3 Enhance error handling
  - _Requirements: 12.4-12.7_
  - Update `lib/voice/useVoiceSession.ts`
  - Map error types to user-friendly messages
  - Microphone denied: "Microphone access is required..."
  - Connection lost: "Connection lost. Please check your internet..."
  - Rate limit: "Too many requests. Please wait..."
  - Generic: "Something went wrong. Please try again."
  - Display errors in MentorComponent error banner

- [ ] 7.4 Add development latency logging
  - _Requirements: 12.8_
  - Update `relay/src/SessionRunner.ts`
  - Log final transcript → LLM first token latency
  - Log LLM first token → first audio latency
  - Log final transcript → first audio latency
  - Use logger.info() with timestamps
  - Only log in development mode (check NODE_ENV)

- [ ] 7.5 Verify Phase 7
  - _Requirements: N/A_
  - Run `npm run lint`
  - Run `npm run build`
  - Start relay server
  - Start Next.js dev server
  - Test barge-in: Start session, let assistant speak, interrupt
  - Verify audio stops quickly
  - Verify new speech is processed
  - Test connection error: Disconnect internet briefly
  - Verify error message displays
  - Test microphone denial: Block permission
  - Verify error message displays
  - Check relay logs for latency information

### Phase 8: Documentation and Deployment Preparation

- [ ] 8.1 Complete VOICE.md documentation
  - _Requirements: N/A_
  - Update `docs/VOICE.md`
  - Add local relay setup instructions
  - Document all environment variables
  - Document WebSocket protocol
  - Add Sarvam models and voices used
  - Add common errors section
  - Add manual QA checklist from design
  - Add rollback steps

- [ ] 8.2 Update project documentation
  - _Requirements: N/A_
  - Update `docs/PROJECT_WORKFLOW.md` with voice migration
  - Update `docs/SYSTEM_ARCHITECTURE.md` with relay architecture
  - Update `docs/QUICK_REFERENCE.md` if needed
  - Update root `README.md` with new setup steps

- [ ] 8.3 Verify environment examples
  - _Requirements: 16.8-16.9_
  - Review root `.env_example`
  - Ensure all required Next.js env vars documented
  - Ensure no real secrets present
  - Review `relay/.env.example`
  - Ensure all required relay env vars documented
  - Ensure no real secrets present

- [ ] 8.4 Manual QA - English session
  - _Requirements: N/A_
  - Create English mentor
  - Start session
  - Speak 5 conversational turns
  - Verify transcripts display correctly
  - Verify audio playback works
  - Test mute/unmute
  - Manually end session
  - Verify transcript saved in database

- [ ] 8.5 Manual QA - Hindi session
  - _Requirements: N/A_
  - Create Hindi mentor
  - Start session
  - Speak 5 conversational turns in Hindi
  - Verify transcripts display correctly
  - Verify audio playback works
  - Test mute/unmute
  - Manually end session
  - Verify transcript saved in database

- [ ] 8.6 Manual QA - Duration limit
  - _Requirements: 2.4-2.6_
  - Create mentor with 1-minute duration
  - Start session
  - Wait for auto-end at 1 minute
  - Verify session ends gracefully
  - Verify session marked 'completed' in database
  - Verify transcript saved

- [ ] 8.7 Manual QA - Barge-in and errors
  - _Requirements: 11.1-11.8, 12.1-12.8_
  - Start session
  - Let assistant speak
  - Interrupt by speaking
  - Verify audio stops immediately
  - Verify new input processed
  - Test connection drop if practical
  - Verify error message
  - Test microphone denial
  - Verify error message

- [ ] 8.8 Manual QA - Transcript recovery
  - _Requirements: 8.12-8.13_
  - Start session
  - Speak 3 turns
  - Close browser tab abruptly
  - Check database for session
  - Verify status is 'abandoned'
  - Verify partial transcript saved

- [ ] 8.9 Deploy relay to Render (staging)
  - _Requirements: N/A_
  - Create Render Web Service
  - Connect to repository
  - Set build command: `npm install && npm run build`
  - Set start command: `npm start`
  - Set root directory: `relay`
  - Add all environment variables
  - Deploy and verify health check
  - Update Next.js NEXT_PUBLIC_VOICE_RELAY_URL to staging relay

- [ ] 8.10 Final verification before production
  - _Requirements: N/A_
  - Run all manual QA tests against staging relay
  - Document any issues found
  - Fix critical issues
  - Confirm all tests pass
  - **DO NOT merge to main without explicit approval**

### Phase 9: Vapi Cleanup (After One Stable Week in Production)

**IMPORTANT**: Only execute Phase 9 tasks after receiving explicit confirmation that:
- Sarvam has been stable in production for at least one week
- No rollback to Vapi is needed

- [ ] 9.1 Remove Vapi from MentorComponent
  - _Requirements: 17.4_
  - Remove all Vapi-specific code from `components/MentorComponent.tsx`
  - Remove any Vapi-related imports
  - Remove any Vapi-related state or handlers
  - Clean up any unused code

- [ ] 9.2 Delete Vapi files
  - _Requirements: 17.2-17.3_
  - Delete `lib/vapi.sdk.ts`
  - Delete `types/vapi.d.ts`

- [ ] 9.3 Remove Vapi helpers
  - _Requirements: 17.5_
  - Update `lib/utils.ts`
  - Remove configureAssistant function
  - Remove voices constant
  - Remove any Vapi-related imports

- [ ] 9.4 Remove Vapi dependency
  - _Requirements: 17.1, 17.7_
  - Update `package.json`
  - Remove @vapi-ai/web from dependencies
  - Run `npm install` to update package-lock.json

- [ ] 9.5 Update environment examples
  - _Requirements: 17.6_
  - Update `.env_example`
  - Remove NEXT_PUBLIC_VAPI_API_KEY
  - Remove any other Vapi-related env vars

- [ ] 9.6 Update documentation
  - _Requirements: N/A_
  - Update all docs to reflect Sarvam as only provider
  - Remove Vapi references from README
  - Remove Vapi references from PROJECT_WORKFLOW
  - Remove Vapi references from SYSTEM_ARCHITECTURE

- [ ] 9.7 Verify Phase 9
  - _Requirements: 17.8_
  - Run `npm install`
  - Run `npm run lint`
  - Run `npm run build`
  - Start dev server
  - Test English session
  - Test Hindi session
  - Verify no import errors
  - Search codebase for 'vapi' (case insensitive)
  - Search codebase for '@vapi-ai/web'
  - Search codebase for 'VAPI'
  - Confirm zero results

## Checkpoint: Pre-Production Approval

**CRITICAL CHECKPOINT**: Before deploying to production or merging this branch:

1. All Phase 8 manual QA tests must pass
2. Staging deployment must be verified and stable
3. All team members must review the changes
4. Explicit approval must be obtained from project owner
5. Rollback plan must be documented and understood

**DO NOT**:
- Merge `feature/sarvam-migration` branch to main without approval
- Deploy to production without approval
- Delete Vapi code (Phase 9) until one week of production stability
- Skip any manual QA tests

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["0.1", "0.2", "0.3", "0.4"] },
    { "id": 1, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5"] },
    { "id": 3, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6"] },
    { "id": 4, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8", "4.9"] },
    { "id": 5, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5"] },
    { "id": 6, "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5"] },
    { "id": 7, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 8, "tasks": ["8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.8", "8.9", "8.10"] },
    { "id": 9, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "9.6", "9.7"] }
  ]
}
```
