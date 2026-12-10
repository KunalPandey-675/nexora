// type User = {
//   name: string;
//   email: string;
//   image?: string;
//   accountId: string;
// };

type Mentor = Models.DocumentList<Models.Document> & {
  $id: string;
  name: string;
  subject: Subject;
  topic: string;
  duration: number;
  bookmarked: boolean;
};

interface CreateMentor {
  name: string;
  subject: string;
  topic: string;
  voice: string;
  style: string;
  duration: number;
  language: 'en-IN' | 'hi-IN';
}

interface GetAllMentors{
  limit?: number;
  page?: number;
  subject?: string | string[];
  topic?: string | string[];
}

interface BuildClient {
  key?: string;
  sessionToken?: string;
}

interface CreateUser {
  email: string;
  name: string;
  image?: string;
  accountId: string;
}

interface SearchParams {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

interface Avatar {
  userName: string;
  width: number;
  height: number;
  className?: string;
}


interface SavedMessage {
  role: "user" | "system" | "assistant";
  content: string;
}

interface MentorComponentProps {
  mentorId: string;
  subject: string;
  topic: string;
  name: string;
  userName: string;
  userImage: string;
  voice: string;
  style: string;
}

// Session types for voice transcript storage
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

// Relay message types (browser → relay)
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

// Relay event types (relay → browser)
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
