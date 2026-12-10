// SessionRunner - Orchestrates a complete voice session
import { WebSocket } from 'ws';
import { createSupabaseServiceClient } from './supabase';
import { SarvamClient } from './sarvam';
import { logger } from './logger';

// Import voice mapping from browser code pattern
const SARVAM_VOICES = {
  'en-IN': {
    male: { casual: 'dev_en_conversational', formal: 'shubh_en_narration' },
    female: { casual: 'simran_en_customer', formal: 'ishita_en_customer' }
  },
  'hi-IN': {
    male: { casual: 'mani_hi_conversational', formal: 'shubh_hi_customer' },
    female: { casual: 'ritu_hi_conversation', formal: 'ishita_hi_banking' }
  }
};

function getSarvamVoice(language: string, voice: string, style: string): string {
  return (SARVAM_VOICES as any)[language]?.[voice]?.[style] || 'simran_en_customer';
}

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
          this.sarvam.sendAudio(data as Buffer);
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
      logger.error('Error handling message', error instanceof Error ? error : String(error), { userId: this.userId });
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
      logger.info('Mentor fetched', { mentorId, language: mentor.language });

      // Create session in DB
      const { data: session, error: sessionError } = await supabase
        .from('sessions')
        .insert({
          mentor_id: mentorId,
          user_id: this.userId,
          language: mentor.language || 'en-IN',
          provider: 'sarvam',
          status: 'active'
        })
        .select()
        .single();

      if (sessionError) {
        logger.error('Failed to create session', sessionError);
      } else {
        this.sessionId = session?.id;
        logger.info('Session created', { sessionId: this.sessionId });
      }

      // Build system prompt
      const systemPrompt = this.buildSystemPrompt(mentor);

      // Get Sarvam voice
      const sarvamVoice = getSarvamVoice(
        mentor.language || 'en-IN',
        mentor.voice || 'female',
        mentor.style || 'casual'
      );

      logger.info('Initializing Sarvam client', { voice: sarvamVoice, language: mentor.language });

      // Initialize Sarvam client
      this.sarvam = new SarvamClient({
        apiKey: process.env.SARVAM_API_KEY!,
        language: (mentor.language || 'en-IN') as 'en-IN' | 'hi-IN',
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
      const maxDuration = (mentor.duration || 15) * 60 * 1000; // minutes to ms
      this.durationTimer = setTimeout(() => {
        this.handleStop('duration_limit');
      }, maxDuration);

      // Start idle timer
      this.resetIdleTimer();

      logger.info('Session started successfully', { sessionId: this.sessionId, maxDuration });

    } catch (error) {
      logger.error('Failed to start session', error instanceof Error ? error : String(error), { mentorId });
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
- Keep your style of conversation ${mentor.style || 'casual'}.
- Keep your responses short, like in a real voice conversation.
- Do not include any special characters in your responses - this is a voice conversation.`;
  }

  private resetIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }
    this.idleTimer = setTimeout(() => {
      logger.info('Idle timeout triggered', { sessionId: this.sessionId });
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
    logger.error('Sarvam error', error, { userId: this.userId, sessionId: this.sessionId });
    this.sendError(error);
  }

  private async saveTranscript(): Promise<void> {
    if (!this.sessionId) return;

    try {
      const supabase = createSupabaseServiceClient();
      await supabase
        .from('sessions')
        .update({ transcript: this.transcript })
        .eq('id', this.sessionId);
      
      logger.info('Transcript saved', { sessionId: this.sessionId, messageCount: this.transcript.length });
    } catch (error) {
      logger.error('Failed to save transcript', error instanceof Error ? error : String(error));
    }
  }

  async handleStop(reason: string): Promise<void> {
    if (!this.isActive) return;
    
    this.isActive = false;

    logger.info('Stopping session', { sessionId: this.sessionId, reason });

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

      try {
        const supabase = createSupabaseServiceClient();
        await supabase
          .from('sessions')
          .update({
            ended_at: new Date().toISOString(),
            duration_seconds: duration,
            status
          })
          .eq('id', this.sessionId);
        
        logger.info('Session updated', { sessionId: this.sessionId, status, duration });
      } catch (error) {
        logger.error('Failed to update session', error instanceof Error ? error : String(error));
      }
    }

    // Send end event
    this.ws.send(JSON.stringify({
      type: 'session.ended',
      reason
    }));
  }

  handleClose(): void {
    if (this.isActive) {
      logger.info('WebSocket closed, stopping session', { sessionId: this.sessionId });
      this.handleStop('abandoned');
    }
  }

  private sendState(state: string): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'state', state }));
    }
  }

  private sendError(message: string): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'error', message }));
    }
  }
}
