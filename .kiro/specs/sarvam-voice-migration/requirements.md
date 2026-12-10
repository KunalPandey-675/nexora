# Requirements Document

## Introduction

This document specifies the requirements for migrating Nexora's voice mentor sessions from Vapi to Sarvam AI. The migration will enable support for both English (`en-IN`) and Hindi (`hi-IN`) language mentoring sessions while maintaining the existing user experience and interface.

The current system uses Vapi for voice interactions with mentors created by users. The new system will completely replace Vapi with Sarvam AI's voice pipeline, consisting of Saaras STT (Speech-to-Text), Sarvam 105B Conversations LLM, and Bulbul V4 Flash TTS (Text-to-Speech).

The migration follows a phase-by-phase approach to ensure safety and stability. The implementation will focus on core functionality without over-engineering, avoiding unnecessary abstractions, dashboards, or complex frameworks.

### Project Context

- **Platform**: Next.js App Router with TypeScript
- **Authentication**: Clerk
- **Database**: Supabase
- **Current Voice Provider**: Vapi (@vapi-ai/web)
- **Target Voice Provider**: Sarvam AI
- **Package Manager**: npm
- **Deployment**: Render (for voice relay service)

### Migration Goals

1. Replace Vapi with Sarvam AI for all voice interactions
2. Support English (`en-IN`) and Hindi (`hi-IN`) language sessions
3. Maintain existing UI/UX and project architecture
4. Implement secure browser-to-relay-to-Sarvam communication
5. Persist session transcripts in Supabase
6. Enforce 15-minute maximum session duration

## Glossary

| Term | Definition |
|------|------------|
| **Mentor** | An AI voice tutor created by users to teach specific subjects and topics. Contains configuration like name, subject, topic, voice, style, and duration. |
| **Session** | A real-time voice conversation between a user and a mentor. Includes audio streaming, transcription, and LLM responses. |
| **Voice Relay** | A WebSocket server that mediates communication between the browser and Sarvam AI APIs. Handles authentication, mentor configuration fetching, and audio/transcript processing. |
| **Transcript** | A timestamped record of all messages (user and assistant) exchanged during a session. Stored as JSONB in the sessions table. |
| **Sarvam AI** | The target voice AI provider, offering Saaras STT, Sarvam 105B Conversations LLM, and Bulbul V4 Flash TTS. |
| **Vapi** | The current voice AI provider being replaced. Uses @vapi-ai/web SDK. |
| **STT** | Speech-to-Text service that converts user audio to text transcripts. |
| **TTS** | Text-to-Speech service that converts assistant text responses to audio. |
| **LLM** | Large Language Model that generates mentor responses based on conversation context and system prompts. |
| **Browser** | The client-side Next.js application running in the user's web browser. |
| **PCM16** | 16-bit Pulse Code Modulation audio format used for uncompressed audio streaming. |
| **System Prompt** | The instruction text that configures the LLM's behavior as a mentor for a specific subject, topic, and style. |
| **Barge-in** | The ability for users to interrupt the assistant while it is speaking by starting to talk. |

## Requirements

### Requirement 1: Language Support

**User Story**: As a user, I want to create mentors that teach in either English or Hindi so that I can learn in my preferred language.

#### Acceptance Criteria

1.1 THE system SHALL allow users to select language when creating a mentor

1.2 THE system SHALL restrict language selection to exactly two options: `en-IN` (English) and `hi-IN` (Hindi)

1.3 WHEN a user creates a mentor, THE system SHALL persist the selected language in the mentors table

1.4 WHEN a mentor language is `en-IN`, THE system SHALL conduct the voice session in English

1.5 WHEN a mentor language is `hi-IN`, THE system SHALL conduct the voice session in Hindi

1.6 THE system SHALL use the mentor's language setting to configure STT, LLM, and TTS services

### Requirement 2: Session Duration Management

**User Story**: As a user, I want my mentor sessions to have a maximum duration limit so that I can manage my time effectively.

#### Acceptance Criteria

2.1 THE system SHALL enforce a maximum mentor duration of 15 minutes

2.2 WHEN a user creates a mentor, THE system SHALL reject duration values less than 1 minute

2.3 WHEN a user creates a mentor, THE system SHALL reject duration values greater than 15 minutes

2.4 WHEN a session reaches its maximum duration, THE system SHALL automatically end the session

2.5 WHEN a session is automatically ended due to duration limit, THE system SHALL save the session transcript

2.6 WHEN a session is automatically ended due to duration limit, THE system SHALL mark the session status as `completed`

### Requirement 3: Voice Relay Service

**User Story**: As a system, I need a secure relay service to mediate browser-to-Sarvam communication so that API keys remain protected and mentor configurations are validated server-side.

#### Acceptance Criteria

3.1 THE system SHALL provide a WebSocket endpoint at `/session` for browser connections

3.2 THE system SHALL provide an HTTP health check endpoint at `/health`

3.3 WHEN a browser connects to `/session`, THE system SHALL require a Clerk authentication token as a query parameter

3.4 WHEN a Clerk token is invalid, THE system SHALL close the WebSocket connection with error code 4401

3.5 WHEN a Clerk token is valid, THE system SHALL accept the WebSocket connection

3.6 THE system SHALL validate the connection origin against an allowed origins list

3.7 WHEN a connection origin is not allowed, THE system SHALL reject the WebSocket connection

3.8 THE system SHALL accept JSON messages with types: `start` and `stop`

3.9 WHEN the relay receives a `start` message with `mentorId`, THE system SHALL fetch the mentor configuration from Supabase

3.10 WHEN a mentor does not exist, THE system SHALL send an error event and close the connection

3.11 THE system SHALL construct the system prompt using mentor subject, topic, and style server-side

3.12 THE system SHALL never expose `SARVAM_API_KEY` to the browser

3.13 THE system SHALL never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser

### Requirement 4: Audio Capture and Streaming

**User Story**: As a user, I want to speak into my microphone during a session so that the mentor can hear and respond to my questions.

#### Acceptance Criteria

4.1 THE system SHALL request microphone access from the user before starting a session

4.2 THE system SHALL capture audio using AudioWorkletNode (not deprecated ScriptProcessor)

4.3 THE system SHALL convert microphone audio to 16 kHz, mono, PCM16 format

4.4 THE system SHALL send audio to the relay in approximately 100ms frames

4.5 THE system SHALL apply echo cancellation, noise suppression, and auto gain control to microphone input

4.6 WHEN microphone access is denied, THE system SHALL display an error message

4.7 THE system SHALL forward binary audio frames from browser to relay

4.8 THE system SHALL forward binary audio frames from relay to Sarvam STT

4.9 THE system SHALL handle Safari AudioContext requirements by creating/resuming AudioContext from user click

### Requirement 5: Speech Recognition and Transcription

**User Story**: As a user, I want my spoken words to be transcribed so that I can see what the system understood and review the conversation.

#### Acceptance Criteria

5.1 THE system SHALL connect to Sarvam Saaras STT service when a session starts

5.2 THE system SHALL stream user audio frames to Sarvam STT in real-time

5.3 WHEN Sarvam STT produces a partial transcript, THE system SHALL send a `transcript.partial` event to the browser

5.4 WHEN Sarvam STT produces a final transcript, THE system SHALL send a `transcript.final` event to the browser

5.5 WHEN a final transcript is received, THE system SHALL append the user message to the session transcript

5.6 THE system SHALL display transcripts in the browser UI with user role indicated

5.7 THE system SHALL preserve the transcript display format: user messages and assistant messages differentiated

### Requirement 6: LLM Response Generation

**User Story**: As a user, I want the mentor to generate intelligent responses based on my questions so that I can learn effectively.

#### Acceptance Criteria

6.1 WHEN a final user transcript is received, THE system SHALL send the conversation history to Sarvam 105B Conversations LLM

6.2 THE system SHALL include the mentor-specific system prompt in the LLM request

6.3 THE system SHALL use streaming mode for LLM responses when supported by Sarvam

6.4 THE system SHALL buffer LLM output by sentence boundaries (`.`, `?`, `!`, `।`) or 150 characters

6.5 WHEN an LLM sentence chunk is complete, THE system SHALL send it to Sarvam TTS

6.6 WHEN the complete LLM response is received, THE system SHALL send an `assistant.message` event to the browser

6.7 WHEN the complete LLM response is received, THE system SHALL append the assistant message to the session transcript

6.8 IF LLM response takes longer than 15 seconds, THE system SHALL send a timeout message asking the user to repeat

### Requirement 7: Speech Synthesis and Playback

**User Story**: As a user, I want to hear the mentor's responses as natural speech so that I can engage in a conversational learning experience.

#### Acceptance Criteria

7.1 THE system SHALL connect to Sarvam Bulbul V4 Flash TTS service when a session starts

7.2 THE system SHALL send LLM response chunks to Sarvam TTS

7.3 THE system SHALL use the mentor's configured voice and language for TTS

7.4 THE system SHALL stream TTS audio chunks from relay to browser as binary frames

7.5 THE system SHALL queue received audio chunks in an AudioContext playback buffer

7.6 THE system SHALL play queued audio chunks smoothly without gaps

7.7 THE system SHALL provide methods to clear the playback queue

7.8 THE system SHALL provide methods to stop audio playback

### Requirement 8: Session Persistence

**User Story**: As a user, I want my session transcripts to be saved automatically so that I can review my conversations later.

#### Acceptance Criteria

8.1 WHEN a session starts, THE system SHALL create a new row in the sessions table

8.2 WHEN a session is created, THE system SHALL set status to `active`

8.3 WHEN a session is created, THE system SHALL set provider to `sarvam`

8.4 WHEN a session is created, THE system SHALL record the mentor_id, user_id, language, and started_at timestamp

8.5 THE system SHALL update the session transcript every 5 messages

8.6 WHEN a session ends normally, THE system SHALL save the final transcript

8.7 WHEN a session ends normally, THE system SHALL calculate and store duration_seconds

8.8 WHEN a session ends normally, THE system SHALL set ended_at timestamp

8.9 WHEN a session ends normally, THE system SHALL set status to `completed`

8.10 WHEN a session fails with an error, THE system SHALL set status to `failed`

8.11 WHEN a session fails with an error, THE system SHALL store the error message in error_message field

8.12 WHEN a session is abandoned (browser disconnect without stop), THE system SHALL set status to `abandoned`

8.13 WHEN a session is abandoned, THE system SHALL save any accumulated transcript

8.14 THE system SHALL store transcript as JSONB array with role and content fields

### Requirement 9: Session State Management

**User Story**: As a user, I want clear visual feedback about the session state so that I know when to speak and when the mentor is responding.

#### Acceptance Criteria

9.1 THE system SHALL send state events to the browser: `CONNECTING`, `LISTENING`, `THINKING`, `SPEAKING`, `ENDED`

9.2 WHEN a session is starting, THE system SHALL emit state `CONNECTING`

9.3 WHEN STT is ready and waiting for user input, THE system SHALL emit state `LISTENING`

9.4 WHEN processing an LLM request, THE system SHALL emit state `THINKING`

9.5 WHEN TTS audio is playing, THE system SHALL emit state `SPEAKING`

9.6 WHEN a session ends, THE system SHALL emit state `ENDED`

9.7 THE system SHALL map relay states to UI call status values

9.8 THE system SHALL display appropriate visual indicators for each state

### Requirement 10: Microphone Control

**User Story**: As a user, I want to mute and unmute my microphone during a session so that I can control when the mentor can hear me.

#### Acceptance Criteria

10.1 THE system SHALL provide a microphone toggle button in the UI

10.2 WHEN the microphone toggle button is clicked, THE system SHALL toggle the mute state

10.3 WHEN microphone is muted, THE system SHALL stop sending audio frames to the relay

10.4 WHEN microphone is unmuted, THE system SHALL resume sending audio frames to the relay

10.5 THE system SHALL display the current mute state visually (icon change)

10.6 THE system SHALL display descriptive text indicating the current mute state

10.7 THE system SHALL disable the microphone toggle button when session is not active

### Requirement 11: Barge-in Support

**User Story**: As a user, I want to interrupt the mentor while it is speaking so that I can ask clarifying questions naturally.

#### Acceptance Criteria

11.1 WHILE the session state is `SPEAKING`, THE system SHALL continue listening to the microphone

11.2 WHEN the user speaks during `SPEAKING` state for more than 400 milliseconds, THE system SHALL recognize a barge-in

11.3 WHEN a barge-in is recognized, THE system SHALL abort the current LLM generation

11.4 WHEN a barge-in is recognized, THE system SHALL abort the current TTS generation

11.5 WHEN a barge-in is recognized, THE system SHALL send an `audio.clear` event to the browser

11.6 WHEN the browser receives `audio.clear`, THE system SHALL clear the audio playback queue

11.7 WHEN the browser receives `audio.clear`, THE system SHALL stop current audio playback

11.8 WHEN a barge-in is processed, THE system SHALL return to `LISTENING` state

### Requirement 12: Error Handling and Recovery

**User Story**: As a user, I want the system to handle errors gracefully and retry when appropriate so that temporary issues don't ruin my learning session.

#### Acceptance Criteria

12.1 WHEN STT connection drops, THE system SHALL retry connection up to 2 times

12.2 WHEN TTS connection drops, THE system SHALL retry connection up to 2 times

12.3 WHEN connection retries are exhausted, THE system SHALL send an error message to the browser

12.4 WHEN microphone access is blocked, THE system SHALL display a user-friendly error message

12.5 WHEN WebSocket connection is lost, THE system SHALL display a connection lost error message

12.6 WHEN Sarvam API rate limit is hit, THE system SHALL display a rate limit error message

12.7 WHEN any unhandled error occurs, THE system SHALL display a generic failure message

12.8 THE system SHALL log errors to the console in development mode with latency information

### Requirement 13: Idle Timeout

**User Story**: As a system, I want to close inactive sessions automatically so that server resources are not wasted on abandoned connections.

#### Acceptance Criteria

13.1 WHEN the session state is `LISTENING` and no user input is received for 60 seconds, THE system SHALL trigger an idle timeout

13.2 WHEN an idle timeout occurs, THE system SHALL save the current transcript

13.3 WHEN an idle timeout occurs, THE system SHALL set session status to `abandoned`

13.4 WHEN an idle timeout occurs, THE system SHALL close the WebSocket connection

13.5 WHEN an idle timeout occurs, THE system SHALL send a `session.ended` event with reason `idle_timeout`

### Requirement 14: Database Schema

**User Story**: As a system, I need proper database tables to store mentor language preferences and session transcripts.

#### Acceptance Criteria

14.1 THE mentors table SHALL include a language column

14.2 THE language column SHALL have type VARCHAR(10)

14.3 THE language column SHALL have a NOT NULL constraint

14.4 THE language column SHALL have a default value of `en-IN`

14.5 THE language column SHALL have a CHECK constraint allowing only `en-IN` and `hi-IN`

14.6 THE system SHALL include a sessions table with columns: id, mentor_id, user_id, language, started_at, ended_at, duration_seconds, transcript, provider, status, error_message, created_at

14.7 THE sessions.id column SHALL be a UUID primary key with default gen_random_uuid()

14.8 THE sessions.mentor_id column SHALL be a foreign key referencing mentors(id) with CASCADE delete

14.9 THE sessions.language column SHALL have a CHECK constraint allowing only `en-IN` and `hi-IN`

14.10 THE sessions.transcript column SHALL be JSONB with default empty array

14.11 THE sessions.provider column SHALL have default value `sarvam`

14.12 THE sessions.status column SHALL have default value `active`

14.13 THE sessions table SHALL have an index on (user_id, started_at DESC)

14.14 THE sessions table SHALL have an index on (mentor_id, started_at DESC)

14.15 THE sessions table SHALL have an index on (status)

### Requirement 15: Voice Mapping

**User Story**: As a system, I need to map existing mentor voice/style preferences to Sarvam speaker IDs so that created mentors continue to work with the new provider.

#### Acceptance Criteria

15.1 THE system SHALL provide a voice mapping module

15.2 THE system SHALL map mentor voice and style combinations to Sarvam speaker IDs

15.3 THE system SHALL support mapping for male/casual voice combination

15.4 THE system SHALL support mapping for male/formal voice combination

15.5 THE system SHALL support mapping for female/casual voice combination

15.6 THE system SHALL support mapping for female/formal voice combination

15.7 THE system SHALL use confirmed Sarvam speaker IDs from API documentation

15.8 THE relay SHALL use the voice mapping when configuring TTS

### Requirement 16: Environment Configuration

**User Story**: As a developer, I want clear environment variable configuration so that I can deploy the system correctly.

#### Acceptance Criteria

16.1 THE browser application SHALL require environment variable `NEXT_PUBLIC_VOICE_RELAY_URL`

16.2 THE relay service SHALL require environment variable `PORT`

16.3 THE relay service SHALL require environment variable `ALLOWED_ORIGIN`

16.4 THE relay service SHALL require environment variable `SARVAM_API_KEY`

16.5 THE relay service SHALL require environment variable `SUPABASE_URL`

16.6 THE relay service SHALL require environment variable `SUPABASE_SERVICE_ROLE_KEY`

16.7 THE relay service SHALL require environment variable `CLERK_SECRET_KEY`

16.8 THE system SHALL document all required environment variables in .env_example

16.9 THE system SHALL never include real secrets in .env_example

### Requirement 17: Vapi Removal

**User Story**: As a developer, I want to cleanly remove Vapi code after successful Sarvam deployment so that the codebase remains maintainable.

#### Acceptance Criteria

17.1 THE system SHALL remove @vapi-ai/web dependency from package.json

17.2 THE system SHALL delete lib/vapi.sdk.ts file

17.3 THE system SHALL delete types/vapi.d.ts file

17.4 THE system SHALL remove Vapi-related code from MentorComponent.tsx

17.5 THE system SHALL remove Vapi voice configuration from lib/utils.ts

17.6 THE system SHALL remove Vapi environment variables from .env_example

17.7 THE system SHALL update package lock file after dependency removal

17.8 THE system SHALL verify no Vapi imports remain in the codebase
