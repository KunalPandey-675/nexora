# Voice Integration Documentation

This document tracks the migration from Vapi to Sarvam AI for voice capabilities in Nexora.

## Phase 0 Findings

### Database Schema Verification (Task 0.3)

#### Sessions Table Status
**Verification Date**: Task 0.3 execution
**Result**: ❌ **Sessions table does NOT exist**

**Findings**:
- Attempted to query `sessions` table from Supabase database
- Error received: "Could not find the table 'public.sessions' in the schema cache"
- Confirmed that table does not exist in current database schema

**Existing Tables Verified**:
- ✅ `mentors` - exists
- ✅ `session_history` - exists (stores only metadata: mentor_id, user_id, created_at)
- ✅ `bookmarks` - exists

**Design Requirements for Sessions Table** (from requirements.md 8.1 and design.md):
The design specifies a new `sessions` table with the following structure:

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NOT NULL,
  language VARCHAR(10) NOT NULL CHECK (language IN ('en-IN', 'hi-IN')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_seconds INT,
  transcript JSONB NOT NULL DEFAULT '[]',
  provider VARCHAR(50) NOT NULL DEFAULT 'sarvam',
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_started ON sessions(user_id, started_at DESC);
CREATE INDEX idx_sessions_mentor_started ON sessions(mentor_id, started_at DESC);
CREATE INDEX idx_sessions_status ON sessions(status);
```

**Key Differences from Current Implementation**:
1. **Transcript Storage**: Design requires JSONB transcript column with structure:
   ```typescript
   [
     { role: "user", content: "...", timestamp: "2024-01-15T10:30:00Z" },
     { role: "assistant", content: "...", timestamp: "2024-01-15T10:30:05Z" }
   ]
   ```
   Current `session_history` table does NOT store transcripts.

2. **Language Support**: Design requires `language` column with CHECK constraint for 'en-IN' and 'hi-IN'.
   Current `session_history` has no language tracking.

3. **Session Metadata**: Design requires:
   - `ended_at` timestamp
   - `duration_seconds` integer
   - `status` field with values: 'active', 'completed', 'failed', 'abandoned'
   - `error_message` text field
   - `provider` field (default 'sarvam')
   
   Current `session_history` only has: mentor_id, user_id, created_at

4. **Indexes**: Design requires three indexes for performance:
   - User sessions ordered by time
   - Mentor sessions ordered by time  
   - Status filtering
   
   Current `session_history` indexes are unknown (not verified).

**Next Steps**:
- Phase 1 will need to create the `sessions` table with proper schema
- Existing `session_history` table serves a different purpose (simple tracking) and should remain
- The new `sessions` table will provide full transcript persistence and session analytics

### Current Vapi Implementation Analysis

#### 1. SDK Initialization (`lib/vapi.sdk.ts`)
- **Pattern**: Single global instance created at module level
- **Implementation**: 
  ```typescript
  import Vapi from "@vapi-ai/web"
  export const vapi = new Vapi(process.env.NEXT_PUBLIC_VAPI_API_KEY!)
  ```
- **Key Characteristics**:
  - Singleton pattern with API key from environment variable
  - Browser-side SDK (`@vapi-ai/web`)
  - Single shared instance across entire application

#### 2. Assistant Configuration (`lib/utils.ts`)
- **Function**: `configureAssistant(voice: string, style: string)`
- **Voice Mapping**:
  - Male voices: `casual: "2BJW5coyhAzSr8STdHbE"`, `formal: "c6SfcYrb2t09NHXiT80T"`
  - Female voices: `casual: "ZIlrSGI4jZqobxRKprJz"`, `formal: "sarah"`
- **Configuration Structure** (`CreateAssistantDTO`):
  - **Name**: "Mentor"
  - **First Message**: Template-based greeting with `{{topic}}` variable
  - **Transcriber**: 
    - Provider: Deepgram
    - Model: nova-3
    - Language: English
  - **Voice** (ElevenLabs):
    - Provider: 11labs
    - Voice ID: Dynamically selected based on user preference
    - Settings: `stability: 0.4`, `similarityBoost: 0.8`, `speed: 1`, `style: 0.5`, `useSpeakerBoost: true`
  - **Model** (OpenAI):
    - Provider: openai
    - Model: gpt-4
    - System Message: Comprehensive tutor instructions including:
      - Topic/subject constraint: `{{topic}}` and `{{subject}}` variables
      - Teaching style: `{{style}}` variable
      - Guidelines for pacing, comprehension checks, and conversational flow
      - Voice-specific constraints (short responses, no special characters)
  - **Messages**: Client and server messages set to `undefined` in base config

#### 3. State Management (`components/MentorComponent.tsx`)

##### State Variables
- **`callStatus`** (`CallStatus` enum): Tracks call lifecycle
  - States: `INACTIVE`, `CONNECTING`, `ACTIVE`, `FINISHED`
- **`isSpeaking`** (boolean): Real-time indicator of assistant speech
- **`isMuted`** (boolean): User microphone mute state
- **`messages`** (`SavedMessage[]`): Transcript history array
  - Structure: `{ role: "user" | "system" | "assistant", content: string }`
  - Display order: Newest first (prepended to array)

##### Event Handlers (useEffect Hook)
Vapi event listeners registered on component mount:

1. **`call-start`**: 
   - Sets status to `ACTIVE`
   - Triggered when connection established

2. **`call-end`**: 
   - Sets status to `FINISHED`
   - Calls `addToSessionHistory(mentorId)` to save session record
   - No transcript data saved to database (only session metadata)

3. **`message`**: 
   - Filters for transcript messages: `type === 'transcript' && transcriptType === 'final'`
   - Creates `SavedMessage` with `{ role: message.role, content: message.transcript }`
   - Prepends to messages array for display
   - **Critical**: Only processes final transcripts, ignoring partial transcriptions

4. **`speech-start`**: Sets `isSpeaking` to `true` (triggers Lottie animation)

5. **`speech-end`**: Sets `isSpeaking` to `false` (stops animation)

6. **`error`**: Logs errors via `errorLogger` with context (mentorId, mentorName)

##### Call Control Functions

**`handleCall()`**:
- Sets status to `CONNECTING`
- Creates assistant overrides:
  ```typescript
  {
    variableValues: { subject, topic, style },
    clientMessages: ["transcript"],
    serverMessages: []
  }
  ```
- Calls `vapi.start(configureAssistant(voice, style), assistantOverrides)`
- Note: Type assertion used (`@ts-expect-error`) suggesting API mismatch

**`handleDisconnect()`**:
- Sets status to `FINISHED`
- Calls `vapi.stop()`

**`toggleMicrophone()`**:
- Reads current mute state via `vapi.isMuted()`
- Toggles with `vapi.setMuted(!isMuted)`
- Updates local state

#### 4. Transcript Flow

**Current Architecture**:
1. **Collection**: Transcript messages collected via `message` event handler
2. **Filtering**: Only `final` transcript types processed
3. **Storage (In-Memory)**: Stored in component state (`messages` array)
4. **Persistence**: None - transcripts not saved to database
5. **Display**: Rendered in real-time with role-based styling:
   - Assistant messages: Show mentor's first name + content
   - User messages: Show username + content (styled in accent blue)
   - Order: Newest messages at top

**Data Flow**:
```
Vapi Event → message handler → Filter (final only) → 
State update (prepend) → Re-render → Display in transcript section
```

#### 5. Session Persistence

**What Gets Saved** (`addToSessionHistory`):
- Database: `session_history` table
- Fields: `mentor_id`, `user_id`, `created_at` (auto)
- **No transcript data**: Only metadata indicating a session occurred

**What Doesn't Get Saved**:
- Transcript messages (user or assistant)
- Session duration
- Audio recordings
- Call quality metrics

#### 6. UI/UX Patterns

**Visual States**:
- **INACTIVE/FINISHED**: BookAudio icon visible
- **CONNECTING**: BookAudio icon pulsing (animated)
- **ACTIVE**: Lottie soundwave animation (controlled by `isSpeaking`)

**Lottie Animation Control**:
- Ref-based: `lottieRef.current?.play()` / `.stop()`
- Triggered by `isSpeaking` state changes
- Provides visual feedback during assistant speech

**Button States**:
- Microphone toggle: Disabled unless `ACTIVE`
- Call button: 
  - Text changes based on status (Start/Connecting.../End)
  - Color changes (green → red when active)
  - Pointer events disabled during `CONNECTING`

#### 7. Key Dependencies

**External Libraries**:
- `@vapi-ai/web`: Core Vapi SDK
- `lottie-react`: Animation for speaking indicator
- ElevenLabs: Voice synthesis (via Vapi)
- Deepgram: Speech-to-text (via Vapi)
- OpenAI GPT-4: Conversation model (via Vapi)

**Type Definitions** (`types/vapi.d.ts`):
- `Message`: Union type for transcript/function-call messages
- `TranscriptMessage`: Contains `role`, `transcriptType`, `transcript`
- Enums: `MessageTypeEnum`, `MessageRoleEnum`, `TranscriptMessageTypeEnum`

#### 8. Migration Considerations

**Challenges Identified**:
1. **Singleton Pattern**: Global Vapi instance may conflict with multi-provider architecture
2. **Event-Driven Architecture**: Sarvam integration needs equivalent event system
3. **Assistant Configuration**: Complex nested config (transcriber + voice + model) needs mapping
4. **Real-time Transcript**: Requires WebSocket or similar for Sarvam
5. **Variable Substitution**: Template variables (`{{topic}}`, `{{subject}}`, `{{style}}`) need equivalent
6. **No Transcript Persistence**: Consider adding for Sarvam implementation
7. **Type Safety**: Current implementation uses `@ts-expect-error` - improve for new integration

**Strengths to Preserve**:
- Clear state management with explicit status enum
- Separation of concerns (SDK, config, component)
- Real-time visual feedback (speaking indicator)
- Simple message structure for display
- Error logging integration

## Confirmed Sarvam Details

### Speech-to-Text (Saaras STT)

#### Endpoints
- **Realtime Streaming (Primary)**: `wss://api.sarvam.ai/speech-to-text-realtime/ws`
  - WebSocket-based streaming API with true partial transcripts
  - Supports VAD-based turn detection and manual endpointing
  - Millisecond-based VAD tuning parameters
  - Live mid-stream reconfiguration via `config.update` messages
- **Legacy Streaming**: `wss://api.sarvam.ai/speech-to-text/ws`
  - WebSocket-based, but no partial transcripts (final only)
  - Not recommended for new integrations
- **REST API**: `POST https://api.sarvam.ai/speech-to-text`
  - For short audio files (max 30 seconds)
  - Not suitable for real-time voice sessions

#### Authentication
- **Method**: API subscription key
- **Header**: `api-subscription-key: YOUR_SARVAM_API_KEY`
- **WebSocket**: Can also pass key via WebSocket subprotocol `api-subscription-key.<key>` for browser clients

#### Streaming Protocol (Realtime)
- **Connection Type**: WebSocket (wss://)
- **Model**: `saaras:v4` (default, recommended) or `saaras:v3-realtime` (legacy)
- **Audio Message Format**: JSON with base64-encoded audio
  ```json
  {"event": "audio_input", "audio": "<base64-encoded-pcm16>"}
  ```
- **Client Messages**: `audio_input`, `speech_start`, `speech_end`, `flush`, `config.update`, `end`, `ping`
- **Server Messages**: `session.begin`, `vad.speech_start`, `vad.speech_end`, `transcript.partial`, `transcript.final`, `config.updated`, `pong`, `session.end`, `error`

#### Connection Parameters (Query String)
| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `language_code` | Yes | - | BCP-47 code or `auto` for detection. Supports: `en-IN`, `hi-IN`, and 22 other Indian languages |
| `model` | No | `saaras:v4` | Use `saaras:v4` for new integrations |
| `stream_type` | No | `balanced` | Options: `fast` (voice agents), `balanced`, `simulated` (no partials) |
| `mode` | No | `transcribe` | Task mode: `transcribe`, `translate`, `verbatim`, `translit`, `codemix` |
| `endpointing` | No | `vad` | Turn detection: `vad` (auto) or `manual` (client-controlled) |
| `encoding` | No | `linear16` | Audio encoding: `linear16`, `linear32`, `mulaw`, `alaw` |
| `sample_rate` | No | `16000` | Sample rate in Hz: `8000` or `16000` only |
| `threshold` | No | `0.3` | VAD sensitivity (0.0-1.0), only for `endpointing=vad` |
| `silence_duration_ms` | No | `1000` | Silence duration marking end-of-turn (ms) |
| `prefix_padding_ms` | No | `300` | Audio kept before speech start (ms) |
| `min_speech_duration_ms` | No | `250` | Minimum speech duration to count as utterance (ms) |
| `return_timestamps` | No | `false` | Add `start_s`/`end_s` to `transcript.final` |
| `prompt` | No | - | Optional terminology hint for final transcript |
| `keyterms` | No | - | JSON array of up to 50 keyterms (64 chars each) for `saaras:v4` |

#### Language Support
- **Supported**: 24 languages including `en-IN`, `hi-IN`, and 22 other Indian languages
- **Auto-detection**: Set `language_code="auto"` for adaptive detection
- **Output Fields**: When using `auto`, transcripts include `language` and `language_confidence` fields

#### Audio Format Requirements
- **Encoding**: linear16 (16-bit PCM), linear32, mulaw, or alaw
- **Sample Rate**: 8000 Hz or 16000 Hz (only these two values accepted)
- **Channels**: Mono only
- **Recommended**: 16 kHz, mono, linear16 PCM
- **Frame Size**: ~100ms chunks (3200 bytes at 16kHz mono 16-bit)

#### Error Handling
- **Close Codes**:
  - `1003`: Invalid subscription key, rate limit, or quota exceeded
  - `1008`: No audio for 60 seconds (inactivity timeout)
  - `1011`: Internal server error (retry with backoff)
  - `4000`: Invalid parameter (model, language_code, sample_rate, etc.)
- **Error Events**: Include `code`, `message`, `is_fatal`, `status_code`

#### Transcript Types
- **Partial** (`transcript.partial`): Real-time interim transcripts as user speaks
- **Final** (`transcript.final`): Complete utterance transcripts with optional timestamps

#### Recommended Configuration for Voice Agents
```
language_code=en-IN or hi-IN
stream_type=fast
model=saaras:v4
endpointing=vad
encoding=linear16
sample_rate=16000
threshold=0.3
silence_duration_ms=1000
```

---

### Large Language Model (Sarvam 105B Conversations)

#### Endpoint
- **Chat Completions**: `POST https://api.sarvam.ai/v2/chat/completions`
  - OpenAI-compatible format
  - Also available on legacy `POST /v1/chat/completions`
  - Recommended: Use V2 for new integrations

#### Authentication
- **Method**: API subscription key
- **Header Options**:
  - `api-subscription-key: YOUR_SARVAM_API_KEY`, or
  - `Authorization: Bearer YOUR_SARVAM_API_KEY` (V2 endpoint only, OpenAI SDK compatible)

#### Model IDs
- **`sarvam-105b`**: Flagship model for complex reasoning, coding, agentic workflows
  - Context: 128K tokens
  - Reasoning: On by default (can disable with `reasoning_effort=None`)
  - Default temperature: 1.0 (with reasoning), 0.6 (without reasoning)
- **`sarvam-105b-conversations`**: Conversational variant for real-time dialogue and voice agents
  - Context: 32K tokens
  - Reasoning: Always off (ignores `reasoning_effort` parameter)
  - Default temperature: 0.6

#### Streaming Support
- **Enabled**: Yes, fully supported
- **Parameter**: Set `"stream": true` in request body
- **Response**: Server-sent events (SSE) format
- **Chunk Structure**: 
  ```json
  {"choices": [{"delta": {"content": "token"}}]}
  ```

#### Request Format (OpenAI-compatible)
```json
{
  "model": "sarvam-105b-conversations",
  "messages": [
    {"role": "system", "content": "You are a helpful tutor..."},
    {"role": "user", "content": "Explain quantum mechanics"},
    {"role": "assistant", "content": "Quantum mechanics is..."}
  ],
  "temperature": 0.6,
  "top_p": 1,
  "max_tokens": 2048,
  "stream": true
}
```

#### Parameters
| Parameter | Type | Range/Values | Default | Description |
|-----------|------|--------------|---------|-------------|
| `model` | string | `sarvam-105b` or `sarvam-105b-conversations` | Required | Model to use |
| `messages` | array | - | Required | Conversation history |
| `temperature` | float | 0-2 | 0.6 (conversations), 1.0 (flagship with reasoning) | Sampling temperature |
| `top_p` | float | 0-1 | 1 | Nucleus sampling |
| `max_tokens` | int | Starter: 4096, Pro: 16384, Business: 128000 | V1: 2048, V2: until limit | Max completion tokens |
| `stream` | boolean | - | false | Enable streaming |
| `frequency_penalty` | float | -2 to 2 | 0 | Penalize frequent tokens |
| `presence_penalty` | float | -2 to 2 | 0 | Penalize present tokens |
| `stop` | array | Up to 4 sequences | - | Stop generation sequences |
| `reasoning_effort` | string | `low`, `medium`, `high`, `None` | `low` (flagship only) | Reasoning mode (ignored for conversations) |

#### Language Support
- **Fully supported**: 10 most-spoken Indian languages + English
- **Input modes**: Native script, romanized, code-mixed
- **Recommended for voice**: `sarvam-105b-conversations` with temperature 0.6

#### Rate Limits
- Plan-dependent (see Sarvam pricing documentation)
- Includes token-based billing (₹10 per 1M input, ₹25 per 1M output tokens)

#### Recommended Configuration for Voice Sessions
```json
{
  "model": "sarvam-105b-conversations",
  "temperature": 0.6,
  "top_p": 1,
  "max_tokens": 2048,
  "stream": true
}
```

---

### Text-to-Speech (Bulbul V4 Flash)

#### Endpoints
- **HTTP Streaming (Recommended for voice agents)**: `POST https://api.sarvam.ai/text-to-speech/stream`
  - Binary audio stream (Transfer-Encoding: chunked)
  - Starts streaming before full synthesis completes
  - No WebSocket handshake required
  - Max 3,500 characters per request
- **WebSocket Streaming**: `GET https://api.sarvam.ai/text-to-speech/ws`
  - Persistent connection for multiple utterances
  - Base64-encoded audio chunks as they're generated
  - Max 2,500 characters per message
- **REST API**: `POST https://api.sarvam.ai/text-to-speech`
  - Complete audio in one JSON response (base64-encoded)
  - Max 2,500 characters per request

#### Authentication
- **Method**: API subscription key
- **Header**: `api-subscription-key: YOUR_SARVAM_API_KEY`

#### Model
- **Model ID**: `bulbul:v4-flash`
- **Previous version**: `bulbul:v3` (default when model omitted, legacy)
- **Voices**: 200+ persona voices for V4 Flash

#### Streaming Protocol (HTTP Stream)
- **Content Type**: Raw binary audio stream
- **Default Format**: MP3 (`audio/mpeg`)
- **Chunk Delivery**: Progressive (audio arrives while synthesis continues)
- **Use Case**: Voice agents, IVR, real-time playback

#### Request Format
```json
{
  "text": "Welcome to Sarvam AI!",
  "language_code": "en-IN",
  "model": "bulbul:v4-flash",
  "speaker": "simran_en_customer",
  "output_audio_codec": "mp3",
  "speech_sample_rate": 16000
}
```

#### Parameters
| Parameter | Type | Values | Default | Description |
|-----------|------|--------|---------|-------------|
| `text` | string | Max 2500 chars (REST/WS), 3500 (HTTP stream) | Required | Text to synthesize |
| `language_code` | string | `hi-IN`, `en-IN`, `bn-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `od-IN`, `pa-IN`, `ta-IN`, `te-IN` | Required | Language code |
| `model` | string | `bulbul:v4-flash`, `bulbul:v3` | `bulbul:v3` | Model version |
| `speaker` | string | V4: 200+ personas, V3: 37 speakers | V4: `shubh_enhi_ads` | Voice/persona ID |
| `output_audio_codec` | string | `mp3`, `wav`, `aac`, `flac`, `opus`, `linear16`, `mulaw`, `alaw` | REST: `wav`, Stream/WS: `mp3` | Audio format |
| `speech_sample_rate` | int | 8000, 16000, 22050, 24000 (Stream/WS); also 32000, 44100, 48000 (REST) | 22050 | Sample rate in Hz |
| `pace` | float | 0.5 to 2.0 | 1.0 | Speaking speed |
| `pitch` | float | -0.5 to 0.5 | 0.0 | Voice pitch |
| `loudness` | float | 0.1 to 2.5 | 1.0 | Volume |
| `temperature` | float | 0.01 to 1.0 | 0.5 | Expressiveness |
| `dict_id` | string | Dictionary UUID | - | Pronunciation dictionary ID |

#### Audio Format Compatibility
- **PCM16 Support**: Yes - use `output_audio_codec="linear16"`
  - Returns raw 16-bit PCM audio
  - Compatible with 16kHz mono requirement
  - Content-Type: `audio/pcm`
- **Sample Rates**: 
  - Streaming/WebSocket: 8000, 16000, 22050, 24000 Hz
  - REST: Also supports 32000, 44100, 48000 Hz
- **Recommendation**: Use `linear16` codec at 16000 Hz sample rate for voice agent integration

#### Speaker IDs (Bulbul V4 Flash)

**Voice Naming Convention**: `<name>_<language>_<style>`
- Language codes: `hi`, `en`, `bn`, `gu`, `kn`, `ml`, `mr`, `pa`, `ta`, `te`
- Special: `enhi` for English-Hindi code-mixed personas

**Recommended Speakers for Voice Agents** (from [best practices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/best-practices)):

**English (en-IN) - Customer Support/Conversational**:
- **Male Casual**: `dev_en_conversational`, `deven_en_conversation`, `rohan_en_recovery`
- **Male Formal**: Not explicitly listed in featured voices; fallback options: `shubh_en_narration`, `girish_en_documentary`
- **Female Casual**: `simran_en_customer`, `simran_en_conversation`, `neha_en_customer`, `shalini_en_customer`
- **Female Formal**: `ishita_en_customer`, `aparna_en_companion`, `sanchita_en_companion`

**Hindi (hi-IN) - Customer Support/Conversational**:
- **Male Casual**: `mani_hi_conversational`, `mohit_hi_conversational`, `aditya_hi_conversational`, `rahul_hi_conversational`
- **Male Formal**: `shubh_hi_customer`, `anand_hi_news`, `ashok_hi_news`
- **Female Casual**: `ritu_hi_conversation`, `simran_hi_conversation`, `roopa_hi_conversational`, `shreya_hi_conversational`
- **Female Formal**: `ishita_hi_banking`, `sanchita_hi_assistant`, `aparna_hi_customer`, `ritu_hi_customer`

**English-Hindi Code-Mixed (enhi)**:
- **Male**: `shubh_enhi_companion`, `shubh_enhi_banking`, `sunny_enhi_customer`
- **Female**: `simran_enhi_customer`, `simran_enhi_companion`, `ishita_enhi_customer`, `shalini_enhi_customer`

**Note on Voice Mapping**:
- Current Vapi implementation uses male/female + casual/formal combinations
- Sarvam V4 Flash has 200+ personas with specific use-case styling (customer, conversational, assistant, banking, etc.)
- Recommended mapping strategy:
  - `male + casual` → `dev_en_conversational` (en-IN), `mani_hi_conversational` (hi-IN)
  - `male + formal` → `shubh_en_narration` (en-IN), `shubh_hi_customer` (hi-IN)
  - `female + casual` → `simran_en_customer` (en-IN), `ritu_hi_conversation` (hi-IN)
  - `female + formal` → `ishita_en_customer` (en-IN), `ishita_hi_banking` (hi-IN)

#### Audio Format Requirements
- **PCM16 at 16kHz Mono**: ✅ Fully compatible
  - Set `output_audio_codec="linear16"` and `speech_sample_rate=16000`
  - Returns raw PCM data suitable for browser AudioContext playback
  - Mono channel (single channel audio)
- **Other formats**: MP3, WAV, AAC, FLAC, Opus, μ-law, A-law all supported

#### Language Support
- **Full support**: 11 Indian languages
- **V4 Flash coverage**: Hindi, English, Bengali, Gujarati, Kannada, Marathi, Punjabi, Tamil, Telugu (9 languages)
- **V3 coverage**: All 11 languages including Malayalam and Odia

#### Rate Limits
- Plan-dependent (see Sarvam pricing documentation)
- Character-based billing

#### Best Practices for Voice Agents
- Use HTTP streaming endpoint for lowest latency
- Keep text chunks under 500 characters for fastest first-audio
- Use `stream_type="fast"` on STT side for tight turn-taking
- Use `linear16` codec at 16000 Hz for seamless browser integration
- For Hindi, choose from `_hi_conversational` or `_hi_customer` personas

---

### Authentication Summary

All Sarvam APIs use the same authentication method:
- **Header**: `api-subscription-key: YOUR_SARVAM_API_KEY`
- **Obtain Key**: From [Sarvam dashboard](https://indus.sarvam.ai/key-management)
- **Environment Variable**: Store as `SARVAM_API_KEY` in relay service
- **Security**: Never expose API key to browser - relay service handles all API calls

---

### Implementation Notes

#### Confirmed Compatible Configurations
1. **STT → Relay**: 16kHz mono linear16 PCM via WebSocket
2. **Relay → LLM**: Standard HTTPS with streaming
3. **Relay → TTS**: HTTPS streaming with linear16 output
4. **TTS → Browser**: Binary PCM16 frames for AudioContext playback

#### No Blockers Identified
All required API details confirmed:
- ✅ STT WebSocket endpoint and authentication
- ✅ STT audio format support (PCM16 16kHz mono)
- ✅ LLM streaming endpoint (OpenAI-compatible)
- ✅ TTS streaming endpoint and audio formats
- ✅ Speaker IDs for all voice/language combinations
- ✅ Language support for en-IN and hi-IN

#### Voice Mapping Matrix (Requirements 15.3-15.7)

| Voice | Style | Language | Sarvam Speaker ID | Use Case |
|-------|-------|----------|-------------------|----------|
| Male | Casual | en-IN | `dev_en_conversational` | Customer support, general conversation |
| Male | Formal | en-IN | `shubh_en_narration` | Professional, narration |
| Female | Casual | en-IN | `simran_en_customer` | Customer support, friendly tone |
| Female | Formal | en-IN | `ishita_en_customer` | Professional customer service |
| Male | Casual | hi-IN | `mani_hi_conversational` | Casual Hindi conversation |
| Male | Formal | hi-IN | `shubh_hi_customer` | Formal Hindi customer service |
| Female | Casual | hi-IN | `ritu_hi_conversation` | Casual Hindi conversation |
| Female | Formal | hi-IN | `ishita_hi_banking` | Formal Hindi banking/professional |

#### Next Steps
- Proceed with Phase 1 implementation using confirmed API details
- No additional API research required
- Voice mapping table ready for implementation in relay service


## Phase 1: Database Schema

**Status**: ? **COMPLETED**

Migration file created and TypeScript types updated. Ready for database application.
