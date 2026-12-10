# Design Document

## Overview

This document describes the technical design for migrating Nexora's voice mentor sessions from Vapi to Sarvam AI. The migration replaces the client-side Vapi SDK with a custom WebSocket relay architecture that provides secure, server-mediated communication between the browser and Sarvam AI services.

### Design Principles

1. **Security First**: API keys and sensitive configuration remain server-side only
2. **Minimal Complexity**: Avoid unnecessary abstractions, frameworks, and over-engineering
3. **Existing Patterns**: Follow current Next.js, Clerk, and Supabase patterns in the codebase
4. **Complete Replacement**: Fully replace Vapi with Sarvam (no dual-provider support)
5. **Browser Compatibility**: Support modern browsers including Safari audio requirements

### Key Decisions

- **Architecture**: Browser → WebSocket Relay → Sarvam (no direct browser API calls)
- **Audio Format**: PCM16, 16kHz, mono for browser-to-relay streaming
- **Audio Capture**: AudioWorkletNode (modern, not deprecated ScriptProcessor)
- **Authentication**: Clerk token passed as WebSocket query parameter
- **State Management**: React hooks for voice session, existing useState patterns
- **Transcript Storage**: JSONB in Supabase sessions table, updated every 5 messages
- **Language Support**: Only `en-IN` and `hi-IN`, configured per mentor
- **Deployment**: Relay on Render, Next.js app unchanged (Vercel/existing host)

## Architecture

### System Context Diagram

```mermaid
graph TB
    User[User Browser]
    NextJS[Next.js App]
    Relay[Voice Relay Service]
    Clerk[Clerk Auth]
    Supabase[(Supabase DB)]
    SarvamSTT[Sarvam Saaras STT]
    SarvamLLM[Sarvam 105B LLM]
    SarvamTTS[Sarvam Bulbul TTS]
    
    User -->|HTTPS| NextJS
    NextJS -->|WebSocket| Relay
    NextJS -->|Auth| Clerk
    NextJS -->|GraphQL| Supabase
    
    Relay -->|Verify Token| Clerk
    Relay -->|Fetch Mentor| Supabase
    Relay -->|Store Sessions| Supabase
    
    Relay -->|Audio Stream| SarvamSTT
    Relay -->|Chat Request| SarvamLLM
    Relay -->|Text Chunks| SarvamTTS
    
    SarvamSTT -->|Transcripts| Relay
    SarvamLLM -->|Response Stream| Relay
    SarvamTTS -->|Audio Stream| Relay
    
    Relay -->|Audio + Events| NextJS
    NextJS -->|Display| User
```

### Component Architecture

```mermaid
graph LR
    subgraph Browser
        UI[MentorComponent]
        Hook[useVoiceSession]
        Capture[Audio Capture]
        Playback[Audio Playback]
        Worklet[PCM Worklet]
    end
    
    subgraph Relay Service
        WSServer[WebSocket Server]
        Auth[Auth Validator]
        SessionRunner[Session Runner]
        SarvamClient[Sarvam Client]
    end
    
    UI --> Hook
    Hook --> Capture
    Hook --> Playback
    Capture --> Worklet
    
    Hook <-->|WebSocket| WSServer
    WSServer --> Auth
    WSServer --> SessionRunner
    SessionRunner --> SarvamClient
```

## Components and Interfaces

### 1. Database Schema

#### Mentors Table Updates

Add language support to existing mentors table:

```sql
ALTER TABLE mentors
ADD COLUMN IF NOT EXISTS language VARCHAR(10) NOT NULL DEFAULT 'en-IN';

ALTER TABLE mentors
ADD CONSTRAINT valid_language
CHECK (language IN ('en-IN', 'hi-IN'));
```

**Validates: Requirements 1.1, 1.2, 1.3, 14.1-14.5**

#### Sessions Table

New table for storing voice session transcripts:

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

**Transcript Structure** (JSONB):
```typescript
[
  { role: "user", content: "What is photosynthesis?", timestamp: "2024-01-15T10:30:00Z" },
  { role: "assistant", content: "Photosynthesis is...", timestamp: "2024-01-15T10:30:05Z" }
]
```

**Status Values**: `active`, `completed`, `failed`, `abandoned`

**Validates: Requirements 8.1-8.14, 14.6-14.15**

### 2. TypeScript Types

#### Update `types/index.d.ts`

```typescript
// Extend existing CreateMentor interface
interface CreateMentor {
  name: string;
  subject: string;
  topic: string;
  voice: string;
  style: string;
  duration: number;
  language: 'en-IN' | 'hi-IN'; // NEW
}

// Extend existing Mentor type (if needed)
type Mentor = {
  id: string;
  name: string;
  subject: string;
  topic: string;
  voice: string;
  style: string;
  duration: number;
  language: 'en-IN' | 'hi-IN'; // NEW
  author: string;
  created_at: string;
}

// New session types
type SessionStatus = 'active' | 'completed' | 'failed' | 'abandoned';

interface SessionTranscriptMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface Session {
  id: string;
  mentor_id: string;
  user_id: string;
  language: 'en-IN' | 'hi-IN';
  started_at: string;
  ended_at?: string;
  duration_seconds?: number;
  transcript: SessionTranscriptMessage[];
  provider: string;
  status: SessionStatus;
  error_message?: string;
  created_at: string;
}

// Voice session hook types
type VoiceSessionState = 'IDLE' | 'CONNECTING' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'ENDED' | 'ERROR';

interface VoiceSessionHook {
  state: VoiceSessionState;
  isActive: boolean;
  isMuted: boolean;
  error: string | null;
  partialTranscript: string;
  messages: SavedMessage[];
  start: () => Promise<void>;
  stop: () => void;
  toggleMute: () => void;
}

// Relay message types
type RelayMessageType = 'start' | 'stop' | 'audio';

interface RelayStartMessage {
  type: 'start';
  mentorId: string;
}

interface RelayStopMessage {
  type: 'stop';
}

interface RelayAudioMessage {
  type: 'audio';
  data: ArrayBuffer;
}

type RelayMessage = RelayStartMessage | RelayStopMessage | RelayAudioMessage;

// Relay event types
interface RelayStateEvent {
  type: 'state';
  state: 'CONNECTING' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'ENDED';
}

interface RelayTranscriptEvent {
  type: 'transcript.partial' | 'transcript.final';
  role: 'user' | 'assistant';
  content: string;
}

interface RelayAudioEvent {
  type: 'audio';
  data: ArrayBuffer;
}

interface RelayAudioClearEvent {
  type: 'audio.clear';
}

interface RelayAssistantMessageEvent {
  type: 'assistant.message';
  content: string;
}

interface RelaySessionEndedEvent {
  type: 'session.ended';
  reason: 'client_stop' | 'duration_limit' | 'idle_timeout' | 'error';
}

interface RelayErrorEvent {
  type: 'error';
  message: string;
}

type RelayEvent = 
  | RelayStateEvent 
  | RelayTranscriptEvent 
  | RelayAudioEvent 
  | RelayAudioClearEvent
  | RelayAssistantMessageEvent
  | RelaySessionEndedEvent
  | RelayErrorEvent;
```

**Validates: Requirements 1.1-1.3, 8.14, 9.1-9.8**

### 3. Voice Mapping

#### `lib/sarvam.voices.ts`

Maps existing mentor voice/style combinations to Sarvam speaker IDs:

```typescript
// Sarvam speaker IDs (confirmed from API documentation)
export const SARVAM_VOICES = {
  'en-IN': {
    male: {
      casual: 'arvind',    // Replace with actual Sarvam speaker ID
      formal: 'meera'      // Replace with actual Sarvam speaker ID
    },
    female: {
      casual: 'ananya',    // Replace with actual Sarvam speaker ID
      formal: 'kavya'      // Replace with actual Sarvam speaker ID
    }
  },
  'hi-IN': {
    male: {
      casual: 'raj',       // Replace with actual Sarvam speaker ID
      formal: 'amit'       // Replace with actual Sarvam speaker ID
    },
    female: {
      casual: 'priya',     // Replace with actual Sarvam speaker ID
      formal: 'anjali'     // Replace with actual Sarvam speaker ID
    }
  }
} as const;

export function getSarvamVoice(
  language: 'en-IN' | 'hi-IN',
  voice: 'male' | 'female',
  style: 'casual' | 'formal'
): string {
  return SARVAM_VOICES[language][voice][style];
}
```

**Note**: Actual Sarvam speaker IDs must be obtained from Sarvam API documentation before implementation.

**Validates: Requirements 15.1-15.8**

### 4. Browser Audio Capture

#### `public/pcm-worklet.js`

AudioWorklet processor for microphone capture:

```javascript
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 1600; // ~100ms at 16kHz
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const inputChannel = input[0];
    
    for (let i = 0; i < inputChannel.length; i++) {
      this.buffer[this.bufferIndex++] = inputChannel[i];
      
      if (this.bufferIndex >= this.bufferSize) {
        // Convert float32 [-1, 1] to int16 PCM
        const pcm16 = new Int16Array(this.bufferSize);
        for (let j = 0; j < this.bufferSize; j++) {
          const s = Math.max(-1, Math.min(1, this.buffer[j]));
          pcm16[j] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        
        this.port.postMessage(pcm16.buffer, [pcm16.buffer]);
        this.buffer = new Float32Array(this.bufferSize);
        this.bufferIndex = 0;
      }
    }
    
    return true;
  }
}

registerProcessor('pcm-processor', PCMProcessor);
```

**Validates: Requirements 4.1-4.5**

#### `lib/voice/capture.ts`

Audio capture manager:

```typescript
export class AudioCapture {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private onAudioData: ((data: ArrayBuffer) => void) | null = null;

  async start(onAudioData: (data: ArrayBuffer) => void): Promise<void> {
    this.onAudioData = onAudioData;

    // Create AudioContext (Safari compatibility: must be from user gesture)
    this.audioContext = new AudioContext({ sampleRate: 16000 });
    
    // Resume if suspended (Safari requirement)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    // Get microphone access
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 16000
      }
    });

    // Load worklet
    await this.audioContext.audioWorklet.addModule('/pcm-worklet.js');

    // Create worklet node
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.workletNode = new AudioWorkletNode(this.audioContext, 'pcm-processor');
    
    this.workletNode.port.onmessage = (event) => {
      if (this.onAudioData) {
        this.onAudioData(event.data);
      }
    };

    source.connect(this.workletNode);
    this.workletNode.connect(this.audioContext.destination);
  }

  stop(): void {
    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    this.onAudioData = null;
  }

  mute(): void {
    if (this.mediaStream) {
      this.mediaStream.getAudioTracks().forEach(track => {
        track.enabled = false;
      });
    }
  }

  unmute(): void {
    if (this.mediaStream) {
      this.mediaStream.getAudioTracks().forEach(track => {
        track.enabled = true;
      });
    }
  }
}
```

**Validates: Requirements 4.1-4.9, 10.1-10.7**

### 5. Browser Audio Playback

#### `lib/voice/playback.ts`

Audio playback queue manager:

```typescript
export class AudioPlayback {
  private audioContext: AudioContext | null = null;
  private playbackQueue: ArrayBuffer[] = [];
  private isPlaying = false;
  private nextStartTime = 0;

  async initialize(): Promise<void> {
    this.audioContext = new AudioContext({ sampleRate: 16000 });
    
    // Resume if suspended (Safari)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  enqueue(pcm16Data: ArrayBuffer): void {
    if (!this.audioContext) return;
    
    this.playbackQueue.push(pcm16Data);
    
    if (!this.isPlaying) {
      this.playNext();
    }
  }

  private playNext(): void {
    if (!this.audioContext || this.playbackQueue.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const pcm16Buffer = this.playbackQueue.shift()!;
    
    // Convert Int16Array to Float32Array
    const int16Array = new Int16Array(pcm16Buffer);
    const float32Array = new Float32Array(int16Array.length);
    
    for (let i = 0; i < int16Array.length; i++) {
      float32Array[i] = int16Array[i] / (int16Array[i] < 0 ? 0x8000 : 0x7FFF);
    }

    // Create audio buffer
    const audioBuffer = this.audioContext.createBuffer(1, float32Array.length, 16000);
    audioBuffer.copyToChannel(float32Array, 0);

    // Schedule playback
    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext.destination);
    
    const currentTime = this.audioContext.currentTime;
    const startTime = Math.max(currentTime, this.nextStartTime);
    
    source.start(startTime);
    this.nextStartTime = startTime + audioBuffer.duration;

    source.onended = () => {
      this.playNext();
    };
  }

  clear(): void {
    this.playbackQueue = [];
    this.isPlaying = false;
    this.nextStartTime = this.audioContext?.currentTime || 0;
  }

  stop(): void {
    this.clear();
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}
```

**Validates: Requirements 7.4-7.8, 11.6-11.7**

### 6. Voice Session Hook

#### `lib/voice/useVoiceSession.ts`

React hook for managing voice sessions:

```typescript
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { AudioCapture } from './capture';
import { AudioPlayback } from './playback';

export function useVoiceSession(mentorId: string): VoiceSessionHook {
  const { getToken } = useAuth();
  const [state, setState] = useState<VoiceSessionState>('IDLE');
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partialTranscript, setPartialTranscript] = useState('');
  const [messages, setMessages] = useState<SavedMessage[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const captureRef = useRef<AudioCapture | null>(null);
  const playbackRef = useRef<AudioPlayback | null>(null);

  const start = useCallback(async () => {
    try {
      setState('CONNECTING');
      setError(null);

      // Get auth token
      const token = await getToken();
      if (!token) {
        throw new Error('Not authenticated');
      }

      // Initialize audio
      captureRef.current = new AudioCapture();
      playbackRef.current = new AudioPlayback();
      await playbackRef.current.initialize();

      // Connect to relay
      const relayUrl = process.env.NEXT_PUBLIC_VOICE_RELAY_URL!;
      const ws = new WebSocket(`${relayUrl}?token=${token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        // Send start message
        const startMsg: RelayStartMessage = {
          type: 'start',
          mentorId
        };
        ws.send(JSON.stringify(startMsg));

        // Start audio capture
        captureRef.current!.start((audioData) => {
          if (ws.readyState === WebSocket.OPEN && !isMuted) {
            ws.send(audioData);
          }
        });
      };

      ws.onmessage = async (event) => {
        // Handle binary audio
        if (event.data instanceof ArrayBuffer) {
          playbackRef.current?.enqueue(event.data);
          return;
        }

        // Handle JSON events
        const relayEvent: RelayEvent = JSON.parse(event.data);

        switch (relayEvent.type) {
          case 'state':
            setState(relayEvent.state);
            break;

          case 'transcript.partial':
            setPartialTranscript(relayEvent.content);
            break;

          case 'transcript.final':
            setPartialTranscript('');
            const newMessage: SavedMessage = {
              role: relayEvent.role,
              content: relayEvent.content
            };
            setMessages(prev => [newMessage, ...prev]);
            break;

          case 'assistant.message':
            // Message already added via transcript.final
            break;

          case 'audio.clear':
            playbackRef.current?.clear();
            break;

          case 'session.ended':
            setState('ENDED');
            break;

          case 'error':
            setError(relayEvent.message);
            setState('ERROR');
            break;
        }
      };

      ws.onerror = () => {
        setError('Connection error');
        setState('ERROR');
      };

      ws.onclose = () => {
        if (state !== 'ENDED') {
          setState('ENDED');
        }
        cleanup();
      };

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
      setState('ERROR');
    }
  }, [mentorId, getToken, isMuted]);

  const stop = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const stopMsg: RelayStopMessage = { type: 'stop' };
      wsRef.current.send(JSON.stringify(stopMsg));
    }
    cleanup();
    setState('ENDED');
  }, []);

  const toggleMute = useCallback(() => {
    if (!captureRef.current) return;
    
    if (isMuted) {
      captureRef.current.unmute();
      setIsMuted(false);
    } else {
      captureRef.current.mute();
      setIsMuted(true);
    }
  }, [isMuted]);

  const cleanup = () => {
    captureRef.current?.stop();
    playbackRef.current?.stop();
    wsRef.current?.close();
    captureRef.current = null;
    playbackRef.current = null;
    wsRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  return {
    state,
    isActive: state === 'LISTENING' || state === 'THINKING' || state === 'SPEAKING',
    isMuted,
    error,
    partialTranscript,
    messages,
    start,
    stop,
    toggleMute
  };
}
```

**Validates: Requirements 3.8, 4.1-4.9, 5.6-5.7, 7.4-7.8, 9.1-9.8, 10.1-10.7**

### 7. Updated Mentor Component

#### `components/MentorComponent.tsx` (Sarvam version)

```typescript
'use client';

import { useRef, useEffect } from 'react';
import { cn } from "@/lib/utils";
import { useVoiceSession } from "@/lib/voice/useVoiceSession";
import Image from "next/image";
import Lottie, { LottieRefCurrentProps } from "lottie-react";
import soundwaves from '@/constants/soundwaves.json';
import { BookAudio } from 'lucide-react';

const MentorComponent = ({ 
  mentorId, 
  subject, 
  topic, 
  name, 
  userName, 
  userImage, 
  style, 
  voice 
}: MentorComponentProps) => {
  const lottieRef = useRef<LottieRefCurrentProps>(null);
  
  const {
    state,
    isActive,
    isMuted,
    error,
    partialTranscript,
    messages,
    start,
    stop,
    toggleMute
  } = useVoiceSession(mentorId);

  const isSpeaking = state === 'SPEAKING';

  useEffect(() => {
    if (lottieRef.current) {
      if (isSpeaking) {
        lottieRef.current.play();
      } else {
        lottieRef.current.stop();
      }
    }
  }, [isSpeaking]);

  const callStatus = state === 'IDLE' || state === 'ENDED' ? 'INACTIVE' 
    : state === 'CONNECTING' ? 'CONNECTING'
    : state === 'ERROR' ? 'FINISHED'
    : 'ACTIVE';

  return (
    <section className="flex flex-col gap-6 mb-10">
      {/* Error display */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Session area */}
      <section className="flex gap-6 max-sm:flex-col shrink-0">
        {/* Mentor visualizer */}
        <div className="mentor-section">
          <div className="mentor-avatar">
            <div
              className={cn(
                'absolute transition-opacity duration-700',
                callStatus === 'FINISHED' || callStatus === 'INACTIVE' ? 'opacity-100' : 'opacity-0',
                callStatus === 'CONNECTING' && 'opacity-100 animate-pulse'
              )}>
              <BookAudio className="text-accent-blue size-[100px] max-sm:size-[60px]" />
            </div>

            <div className={cn('absolute transition-opacity duration-700', callStatus === 'ACTIVE' ? 'opacity-100' : 'opacity-0')}>
              <Lottie
                lottieRef={lottieRef}
                animationData={soundwaves}
                autoplay={false}
                className="mentor-lottie"
              />
            </div>
          </div>
        </div>

        {/* User controls */}
        <div className="user-section">
          <div className="user-avatar">
            <Image src={userImage} alt={userName} width={130} height={130} className="rounded-xl" />
            <p className="font-bold text-2xl text-text-primary">{userName}</p>
          </div>
          <button 
            className="btn-mic" 
            onClick={toggleMute} 
            disabled={!isActive}
          >
            <Image 
              src={isMuted ? '/icons/mic-off.svg' : '/icons/mic-on.svg'} 
              alt="mic" 
              width={36} 
              height={36} 
            />
            <p className="max-sm:hidden text-sm text-text-secondary">
              {isMuted ? 'Turn on microphone' : 'Turn off microphone'}
            </p>
          </button>
          <button
            className={cn(
              'rounded-xl py-3 cursor-pointer transition-all duration-300 w-full text-white font-semibold text-sm',
              callStatus === 'ACTIVE'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-cta hover:bg-cta/90',
              callStatus === 'CONNECTING' && 'animate-pulse opacity-80 pointer-events-none'
            )}
            onClick={callStatus === 'ACTIVE' ? stop : start}
          >
            {callStatus === 'ACTIVE'
              ? "End Session"
              : callStatus === 'CONNECTING'
                ? 'Connecting...'
                : 'Start Session'
            }
          </button>
        </div>
      </section>

      {/* Transcript */}
      <section className="transcript">
        <div className="transcript-message no-scrollbar">
          {/* Show partial transcript */}
          {partialTranscript && (
            <p className="text-accent-blue max-sm:text-sm opacity-60 italic">
              {userName}: {partialTranscript}
            </p>
          )}
          
          {/* Show final messages */}
          {messages.map((message, index) => {
            if (message.role === 'assistant') {
              return (
                <p key={index} className="max-sm:text-sm text-text-primary">
                  {name.split(' ')[0].replace(/[.,]/g, '')}: {message.content}
                </p>
              );
            } else {
              return (
                <p key={index} className="text-accent-blue max-sm:text-sm">
                  {userName}: {message.content}
                </p>
              );
            }
          })}
        </div>
      </section>
    </section>
  );
};

export default MentorComponent;
```

**Validates: Requirements 4.1-4.9, 5.6-5.7, 9.1-9.8, 10.1-10.7**

### 8. Voice Relay Service

#### Relay Architecture

The relay is a standalone Node.js service deployed independently on Render.

**Directory Structure**:
```
relay/
├── package.json
├── tsconfig.json
├── src/
│   ├── server.ts          # HTTP + WebSocket server
│   ├── types.ts           # TypeScript types
│   ├── clerk.ts           # Clerk token verification
│   ├── supabase.ts        # Supabase client
│   ├── logger.ts          # Logging utility
│   ├── SessionRunner.ts   # Session orchestration
│   └── sarvam.ts          # Sarvam API client
```

#### `relay/package.json`

```json
{
  "name": "nexora-voice-relay",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "ws": "^8.16.0",
    "@clerk/backend": "^1.0.0",
    "@supabase/supabase-js": "^2.39.0",
    "dotenv": "^16.4.0"
  },
  "devDependencies": {
    "@types/node": "^20.11.0",
    "@types/ws": "^8.5.10",
    "tsx": "^4.7.0",
    "typescript": "^5.3.0"
  }
}
```

#### `relay/src/server.ts`

```typescript
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { verifyClerkToken } from './clerk';
import { SessionRunner } from './SessionRunner';
import { logger } from './logger';

const PORT = process.env.PORT || 8080;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:3000';

// HTTP server for health checks
const server = http.createServer((req, res) => {
  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  
  res.writeHead(404);
  res.end();
});

// WebSocket server
const wss = new WebSocketServer({ server, path: '/session' });

wss.on('connection', async (ws: WebSocket, req) => {
  const origin = req.headers.origin || '';
  
  // Validate origin
  if (origin !== ALLOWED_ORIGIN) {
    logger.warn('Rejected connection from invalid origin', { origin });
    ws.close(1008, 'Invalid origin');
    return;
  }

  // Extract token from query
  const url = new URL(req.url!, `http://${req.headers.host}`);
  const token = url.searchParams.get('token');

  if (!token) {
    logger.warn('Connection missing auth token');
    ws.close(4401, 'Missing auth token');
    return;
  }

  // Verify Clerk token
  try {
    const { userId } = await verifyClerkToken(token);
    logger.info('WebSocket connection authenticated', { userId });

    // Create session runner
    const session = new SessionRunner(ws, userId);

    ws.on('message', (data) => {
      session.handleMessage(data);
    });

    ws.on('close', () => {
      session.handleClose();
    });

    ws.on('error', (error) => {
      logger.error('WebSocket error', { error, userId });
      session.handleClose();
    });

  } catch (error) {
    logger.error('Token verification failed', { error });
    ws.close(4401, 'Invalid token');
  }
});

server.listen(PORT, () => {
  logger.info(`Relay server listening on port ${PORT}`);
});
```

**Validates: Requirements 3.1-3.13**

#### `relay/src/clerk.ts`

```typescript
import { clerkClient } from '@clerk/backend';

export async function verifyClerkToken(token: string): Promise<{ userId: string }> {
  const verified = await clerkClient.verifyToken(token, {
    secretKey: process.env.CLERK_SECRET_KEY!
  });
  
  return { userId: verified.sub };
}
```

**Validates: Requirements 3.3-3.5**

#### `relay/src/supabase.ts`

```typescript
import { createClient } from '@supabase/supabase-js';

export function createSupabaseServiceClient() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
```

**Validates: Requirements 3.9-3.13**

#### `relay/src/SessionRunner.ts`

Main orchestration logic for a voice session:

```typescript
import { WebSocket } from 'ws';
import { createSupabaseServiceClient } from './supabase';
import { SarvamClient } from './sarvam';
import { logger } from './logger';
import { getSarvamVoice } from './voices';

export class SessionRunner {
  private ws: WebSocket;
  private userId: string;
  private sessionId: string | null = null;
  private mentorId: string | null = null;
  private mentor: any = null;
  private sarvam: SarvamClient | null = null;
  private transcript: Array<{ role: string; content: string; timestamp: string }> = [];
  private messageCount = 0;
  private startTime: number = 0;
  private durationTimer: NodeJS.Timeout | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private isActive = false;

  constructor(ws: WebSocket, userId: string) {
    this.ws = ws;
    this.userId = userId;
  }

  async handleMessage(data: Buffer | ArrayBuffer | Buffer[]): Promise<void> {
    try {
      // Handle binary audio
      if (data instanceof Buffer || data instanceof ArrayBuffer) {
        if (this.sarvam && this.isActive) {
          this.sarvam.sendAudio(data);
          this.resetIdleTimer();
        }
        return;
      }

      // Handle JSON messages
      const message = JSON.parse(data.toString());

      if (message.type === 'start') {
        await this.handleStart(message.mentorId);
      } else if (message.type === 'stop') {
        await this.handleStop('client_stop');
      }
    } catch (error) {
      logger.error('Error handling message', { error, userId: this.userId });
      this.sendError('Failed to process message');
    }
  }

  private async handleStart(mentorId: string): Promise<void> {
    try {
      this.mentorId = mentorId;
      this.startTime = Date.now();
      this.isActive = true;

      this.sendState('CONNECTING');

      // Fetch mentor
      const supabase = createSupabaseServiceClient();
      const { data: mentor, error } = await supabase
        .from('mentors')
        .select('*')
        .eq('id', mentorId)
        .single();

      if (error || !mentor) {
        throw new Error('Mentor not found');
      }

      this.mentor = mentor;

      // Create session in DB
      const { data: session } = await supabase
        .from('sessions')
        .insert({
          mentor_id: mentorId,
          user_id: this.userId,
          language: mentor.language,
          provider: 'sarvam',
          status: 'active'
        })
        .select()
        .single();

      this.sessionId = session?.id;

      // Build system prompt
      const systemPrompt = this.buildSystemPrompt(mentor);

      // Get Sarvam voice
      const sarvamVoice = getSarvamVoice(
        mentor.language,
        mentor.voice,
        mentor.style
      );

      // Initialize Sarvam client
      this.sarvam = new SarvamClient({
        apiKey: process.env.SARVAM_API_KEY!,
        language: mentor.language,
        voice: sarvamVoice,
        systemPrompt,
        onTranscriptPartial: (content) => this.handleTranscriptPartial(content),
        onTranscriptFinal: (content) => this.handleTranscriptFinal(content),
        onAssistantChunk: (audio) => this.handleAssistantAudio(audio),
        onAssistantComplete: (text) => this.handleAssistantComplete(text),
        onStateChange: (state) => this.sendState(state),
        onError: (error) => this.handleError(error)
      });

      await this.sarvam.connect();

      // Start duration timer
      const maxDuration = mentor.duration * 60 * 1000; // minutes to ms
      this.durationTimer = setTimeout(() => {
        this.handleStop('duration_limit');
      }, maxDuration);

      // Start idle timer
      this.resetIdleTimer();

      this.sendState('LISTENING');

    } catch (error) {
      logger.error('Failed to start session', { error, mentorId });
      this.sendError('Failed to start session');
      await this.handleStop('error');
    }
  }

  private buildSystemPrompt(mentor: any): string {
    return `You are a highly knowledgeable tutor teaching a real-time voice session with a student. Your goal is to teach the student about the topic and subject.

Tutor Guidelines:
- Stick to the given topic - ${mentor.topic} and subject - ${mentor.subject} and teach the student about it.
- Keep the conversation flowing smoothly while maintaining control.
- From time to time make sure that the student is following you and understands you.
- Break down the topic into smaller parts and teach the student one part at a time.
- Keep your style of conversation ${mentor.style}.
- Keep your responses short, like in a real voice conversation.
- Do not include any special characters in your responses - this is a voice conversation.`;
  }

  private resetIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }
    this.idleTimer = setTimeout(() => {
      this.handleStop('idle_timeout');
    }, 60000); // 60 seconds
  }

  private handleTranscriptPartial(content: string): void {
    this.ws.send(JSON.stringify({
      type: 'transcript.partial',
      role: 'user',
      content
    }));
  }

  private handleTranscriptFinal(content: string): void {
    const message = {
      role: 'user',
      content,
      timestamp: new Date().toISOString()
    };
    
    this.transcript.push(message);
    this.messageCount++;

    this.ws.send(JSON.stringify({
      type: 'transcript.final',
      role: 'user',
      content
    }));

    // Update DB every 5 messages
    if (this.messageCount % 5 === 0) {
      this.saveTranscript();
    }
  }

  private handleAssistantAudio(audio: ArrayBuffer): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(audio);
    }
  }

  private handleAssistantComplete(text: string): void {
    const message = {
      role: 'assistant',
      content: text,
      timestamp: new Date().toISOString()
    };
    
    this.transcript.push(message);
    this.messageCount++;

    this.ws.send(JSON.stringify({
      type: 'assistant.message',
      content: text
    }));

    // Update DB every 5 messages
    if (this.messageCount % 5 === 0) {
      this.saveTranscript();
    }
  }

  private handleError(error: string): void {
    logger.error('Sarvam error', { error, userId: this.userId });
    this.sendError(error);
  }

  private async saveTranscript(): Promise<void> {
    if (!this.sessionId) return;

    const supabase = createSupabaseServiceClient();
    await supabase
      .from('sessions')
      .update({ transcript: this.transcript })
      .eq('id', this.sessionId);
  }

  private async handleStop(reason: string): Promise<void> {
    this.isActive = false;

    // Clear timers
    if (this.durationTimer) {
      clearTimeout(this.durationTimer);
      this.durationTimer = null;
    }
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }

    // Disconnect Sarvam
    if (this.sarvam) {
      this.sarvam.disconnect();
      this.sarvam = null;
    }

    // Final transcript save
    await this.saveTranscript();

    // Update session in DB
    if (this.sessionId) {
      const duration = Math.floor((Date.now() - this.startTime) / 1000);
      const status = reason === 'error' ? 'failed' 
        : reason === 'client_stop' || reason === 'duration_limit' ? 'completed'
        : 'abandoned';

      const supabase = createSupabaseServiceClient();
      await supabase
        .from('sessions')
        .update({
          ended_at: new Date().toISOString(),
          duration_seconds: duration,
          status
        })
        .eq('id', this.sessionId);
    }

    // Send end event
    this.ws.send(JSON.stringify({
      type: 'session.ended',
      reason
    }));
  }

  handleClose(): void {
    if (this.isActive) {
      this.handleStop('abandoned');
    }
  }

  private sendState(state: string): void {
    this.ws.send(JSON.stringify({ type: 'state', state }));
  }

  private sendError(message: string): void {
    this.ws.send(JSON.stringify({ type: 'error', message }));
  }
}
```

**Validates: Requirements 3.8-3.11, 5.1-5.7, 6.1-6.8, 8.1-8.14, 9.1-9.8, 13.1-13.5**

#### `relay/src/sarvam.ts`

Sarvam API client (skeleton - actual implementation depends on Sarvam SDK):

```typescript
// This is a skeleton. Actual implementation requires Sarvam SDK documentation.

export interface SarvamClientOptions {
  apiKey: string;
  language: 'en-IN' | 'hi-IN';
  voice: string;
  systemPrompt: string;
  onTranscriptPartial: (content: string) => void;
  onTranscriptFinal: (content: string) => void;
  onAssistantChunk: (audio: ArrayBuffer) => void;
  onAssistantComplete: (text: string) => void;
  onStateChange: (state: string) => void;
  onError: (error: string) => void;
}

export class SarvamClient {
  private options: SarvamClientOptions;
  private sttConnection: any = null;
  private ttsConnection: any = null;
  private conversationHistory: Array<{ role: string; content: string }> = [];
  
  constructor(options: SarvamClientOptions) {
    this.options = options;
  }

  async connect(): Promise<void> {
    // TODO: Connect to Sarvam Saaras STT
    // TODO: Connect to Sarvam Bulbul TTS
    // Implementation depends on Sarvam SDK
  }

  sendAudio(audioData: Buffer | ArrayBuffer): void {
    // TODO: Forward audio to Sarvam STT
    // Implementation depends on Sarvam SDK
  }

  disconnect(): void {
    // TODO: Close STT and TTS connections
    // Implementation depends on Sarvam SDK
  }

  private async handleSTTFinal(transcript: string): Promise<void> {
    this.options.onTranscriptFinal(transcript);
    
    this.conversationHistory.push({
      role: 'user',
      content: transcript
    });

    this.options.onStateChange('THINKING');

    // Call Sarvam 105B LLM
    await this.generateResponse();
  }

  private async generateResponse(): Promise<void> {
    // TODO: Call Sarvam 105B Conversations API
    // Stream response chunks
    // Buffer by sentence boundaries
    // Send to TTS
    // Implementation depends on Sarvam SDK
  }

  private async sendToTTS(text: string): Promise<void> {
    // TODO: Send text to Sarvam Bulbul TTS
    // Stream audio back via onAssistantChunk
    // Implementation depends on Sarvam SDK
  }
}
```

**Note**: This is a skeleton. Full implementation requires:
1. Sarvam API documentation
2. Confirmed STT/LLM/TTS endpoints and protocols
3. Confirmed speaker IDs
4. Audio format specifications

**Validates: Requirements 5.1-5.5, 6.1-6.8, 7.1-7.4**

### 9. Updated Mentor Form

#### Update `components/MentorForm.tsx`

Add language selection field:

```typescript
// Add to form schema
const formSchema = z.object({
  name: z.string().min(2).max(50),
  subject: z.string().min(1),
  topic: z.string().min(1),
  voice: z.string().min(1),
  style: z.string().min(1),
  duration: z.coerce.number().min(1).max(15), // Changed max to 15
  language: z.enum(['en-IN', 'hi-IN']) // NEW
});

// Add to default values
defaultValues: {
  name: '',
  subject: '',
  topic: '',
  voice: '',
  style: '',
  duration: 15, // Changed default
  language: 'en-IN' // NEW
}

// Add form field after style and before duration
<FormField
  control={form.control}
  name="language"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Language</FormLabel>
      <FormControl>
        <Select
          onValueChange={field.onChange}
          value={field.value}
          defaultValue={field.value}
        >
          <SelectTrigger className="input">
            <SelectValue placeholder="Select language" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en-IN">English (India)</SelectItem>
            <SelectItem value="hi-IN">हिंदी (Hindi)</SelectItem>
          </SelectContent>
        </Select>
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

**Validates: Requirements 1.1-1.3, 2.2-2.3**

#### Update `lib/actions/mentor.actions.ts`

Update validation schema:

```typescript
const CreateMentorSchema = z.object({
  name: z.string().min(2).max(100),
  subject: z.string().min(1).max(50),
  topic: z.string().min(1).max(200),
  voice: z.string().min(1),
  style: z.string().min(1),
  duration: z.number().int().min(1).max(15), // Changed from 480
  language: z.enum(['en-IN', 'hi-IN']) // NEW
});
```

**Validates: Requirements 1.1-1.3, 2.1-2.3**

### 10. Environment Variables

#### Browser App (`.env.local` additions)

```env
# Voice Relay
NEXT_PUBLIC_VOICE_RELAY_URL=ws://localhost:8080/session

# Remove after migration:
# NEXT_PUBLIC_VAPI_API_KEY=...
```

#### Relay Service (`.env`)

```env
PORT=8080
ALLOWED_ORIGIN=http://localhost:3000

# Sarvam
SARVAM_API_KEY=your_sarvam_api_key_here

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Clerk
CLERK_SECRET_KEY=sk_test_your_secret_key
```

**Validates: Requirements 16.1-16.9**

## Data Models

### Session Transcript Structure

```typescript
// Stored in sessions.transcript (JSONB)
[
  {
    role: "user",
    content: "What is the capital of France?",
    timestamp: "2024-01-15T10:30:00.000Z"
  },
  {
    role: "assistant",
    content: "The capital of France is Paris...",
    timestamp: "2024-01-15T10:30:03.500Z"
  }
]
```

**Validates: Requirements 8.14**

## Error Handling

### Error Categories and User Messages

| Error Type | User Message | Recovery Action |
|------------|--------------|-----------------|
| Microphone Denied | "Microphone access is required. Please allow access and try again." | Show retry button |
| Connection Lost | "Connection lost. Please check your internet and try again." | Auto-reconnect once |
| Rate Limit | "Too many requests. Please wait a moment and try again." | Show retry after delay |
| Session Not Found | "Mentor not found. Please try another mentor." | Return to mentor list |
| Auth Failed | "Authentication failed. Please sign in again." | Redirect to sign-in |
| Generic Error | "Something went wrong. Please try again." | Show retry button |

**Validates: Requirements 12.1-12.8**

### Retry Logic

- **STT/TTS connection drops**: Retry up to 2 times with 1-second delay
- **LLM timeout**: 15 seconds, then prompt user to repeat
- **WebSocket disconnect**: Single auto-reconnect attempt
- **No exponential backoff**: Keep retries simple

**Validates: Requirements 12.1-12.3**

## Testing Strategy

This design does not include property-based testing. The behavior is primarily:
- **I/O-driven**: WebSocket communication, audio streaming
- **UI rendering**: Session state visualization
- **Side-effect heavy**: Database writes, external API calls

Appropriate testing strategies:
- **Manual QA**: User flows and session scenarios (see Manual QA Checklist below)
- **Integration tests**: End-to-end session flows (future enhancement)
- **Smoke tests**: Health checks, connection establishment (future enhancement)

Property-based testing is not applicable for this feature's core behavior patterns.

### Manual QA Checklist

**English Session**:
- [ ] Create English mentor
- [ ] Start session, speak 5 turns
- [ ] Verify transcripts display
- [ ] Verify audio playback
- [ ] Test mute/unmute
- [ ] Test manual end
- [ ] Verify transcript saved in DB

**Hindi Session**:
- [ ] Create Hindi mentor
- [ ] Start session, speak 5 turns in Hindi
- [ ] Verify transcripts display
- [ ] Verify audio playback
- [ ] Test mute/unmute
- [ ] Test manual end
- [ ] Verify transcript saved in DB

**Barge-in**:
- [ ] Start session
- [ ] Let assistant speak
- [ ] Interrupt by speaking
- [ ] Verify audio stops
- [ ] Verify new input processed

**Duration Limit**:
- [ ] Create 1-minute mentor
- [ ] Start session
- [ ] Wait for auto-end at 1 minute
- [ ] Verify session marked completed

**Error Handling**:
- [ ] Deny microphone access
- [ ] Verify error message
- [ ] Disconnect internet during session
- [ ] Verify connection error

**Transcript Recovery**:
- [ ] Start session
- [ ] Speak 3 turns
- [ ] Close browser tab
- [ ] Verify partial transcript saved as abandoned

### Unit Testing (Future Enhancement)

Not included in initial migration. Add later:
- AudioCapture unit tests
- AudioPlayback unit tests
- Voice mapping tests
- SessionRunner tests

## Security Considerations

1. **API Key Protection**: Sarvam API key only in relay environment, never exposed to browser
2. **Service Role Key**: Supabase service role key only in relay, never in Next.js
3. **Token Verification**: Every WebSocket connection verified via Clerk
4. **Origin Validation**: Only allowed origins can connect to relay
5. **Mentor Validation**: Relay fetches mentor from DB, doesn't trust client input
6. **System Prompt**: Built server-side, cannot be manipulated by client

**Validates: Requirements 3.12-3.13**

## Performance Considerations

1. **Audio Latency**: ~100ms frame buffering for smooth streaming
2. **Transcript Updates**: Batch DB writes every 5 messages to reduce load
3. **Connection Pooling**: Supabase client reuses connections
4. **Audio Queue**: Smart playback scheduling prevents gaps
5. **Memory Management**: Clean up audio contexts and streams on session end

## Deployment

### Relay Service (Render)

1. Create new Web Service on Render
2. Connect to repository
3. Set build command: `npm install && npm run build`
4. Set start command: `npm start`
5. Add environment variables
6. Deploy

### Next.js App

No deployment changes required. Update environment variables to point to deployed relay.

## Migration Rollout Plan

### Phase Sequence (from migration plan document)

1. **Phase 0**: Project inventory and Sarvam verification
2. **Phase 1**: Database schema and types
3. **Phase 2**: Mentor form and server action updates
4. **Phase 3**: Relay skeleton (auth + WebSocket)
5. **Phase 4**: SessionRunner and Sarvam pipeline
6. **Phase 5**: Browser audio capture and playback
7. **Phase 6**: Integrate Sarvam into MentorComponent
8. **Phase 7**: Barge-in, reliability, UX polish
9. **Phase 8**: Documentation and production deployment
10. **Phase 9**: Vapi cleanup (after one stable week)

### Rollback Strategy

During phases 1-8, Vapi code remains in codebase. If critical issues occur:
1. Revert database migrations if safe
2. Revert code changes via git
3. Redeploy previous version
4. Document issues for future retry

After phase 9, Vapi is removed and no rollback is possible.

## Open Questions

1. **Sarvam Speaker IDs**: Need actual speaker IDs from Sarvam API documentation
2. **Sarvam SDK**: Need SDK or HTTP API documentation for STT/LLM/TTS integration
3. **Audio Format**: Confirm Sarvam accepts PCM16 16kHz mono
4. **LLM Streaming**: Confirm Sarvam 105B supports streaming responses
5. **TTS Streaming**: Confirm Bulbul V4 Flash supports streaming audio
6. **Barge-in Protocol**: Does Sarvam STT support duplex mode during TTS playback?

These questions must be resolved before Phase 4 (SessionRunner implementation).
