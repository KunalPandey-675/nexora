// Relay types

export type RelayMessageType = 'start' | 'stop' | 'audio';

export interface RelayStartMessage {
  type: 'start';
  mentorId: string;
}

export interface RelayStopMessage {
  type: 'stop';
}

export interface RelayAudioMessage {
  type: 'audio';
  data: ArrayBuffer;
}

export type RelayMessage = RelayStartMessage | RelayStopMessage | RelayAudioMessage;

// Relay event types (relay → browser)
export interface RelayStateEvent {
  type: 'state';
  state: 'CONNECTING' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'ENDED';
}

export interface RelayTranscriptEvent {
  type: 'transcript.partial' | 'transcript.final';
  role: 'user' | 'assistant';
  content: string;
}

export interface RelayAudioEvent {
  type: 'audio';
  data: ArrayBuffer;
}

export interface RelayAudioClearEvent {
  type: 'audio.clear';
}

export interface RelayAssistantMessageEvent {
  type: 'assistant.message';
  content: string;
}

export interface RelaySessionEndedEvent {
  type: 'session.ended';
  reason: 'client_stop' | 'duration_limit' | 'idle_timeout' | 'error';
}

export interface RelayErrorEvent {
  type: 'error';
  message: string;
}

export type RelayEvent = 
  | RelayStateEvent 
  | RelayTranscriptEvent 
  | RelayAudioEvent 
  | RelayAudioClearEvent
  | RelayAssistantMessageEvent
  | RelaySessionEndedEvent
  | RelayErrorEvent;

export type SessionStatus = 'active' | 'completed' | 'failed' | 'abandoned';
