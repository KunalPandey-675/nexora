// Sarvam AI Client - Integrates STT, LLM, and TTS
import WebSocket from 'ws';
import { logger } from './logger';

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
  private sttConnection: WebSocket | null = null;
  private conversationHistory: Array<{ role: string; content: string }> = [];
  private currentAssistantText = '';
  private retryCount = 0;
  private maxRetries = 2;
  private llmTimeout = 15000; // 15 seconds

  constructor(options: SarvamClientOptions) {
    this.options = options;
    this.conversationHistory.push({
      role: 'system',
      content: options.systemPrompt
    });
  }

  async connect(): Promise<void> {
    await this.connectSTT();
  }

  private async connectSTT(): Promise<void> {
    try {
      const url = `wss://api.sarvam.ai/speech-to-text-realtime/ws?language_code=${this.options.language}&model=saaras:v4&stream_type=fast&encoding=linear16&sample_rate=16000`;
      
      this.sttConnection = new WebSocket(url, {
        headers: {
          'api-subscription-key': this.options.apiKey
        }
      });

      this.sttConnection.on('open', () => {
        logger.info('Sarvam STT connected');
        this.options.onStateChange('LISTENING');
        this.retryCount = 0;
      });

      this.sttConnection.on('message', (data: Buffer) => {
        this.handleSTTMessage(data);
      });

      this.sttConnection.on('error', (error) => {
        logger.error('STT connection error', error);
        this.handleSTTError(error);
      });

      this.sttConnection.on('close', (code) => {
        logger.warn('STT connection closed', { code });
        if (this.retryCount < this.maxRetries) {
          this.retryCount++;
          logger.info('Retrying STT connection', { attempt: this.retryCount });
          setTimeout(() => this.connectSTT(), 1000);
        } else {
          this.options.onError('STT connection failed after retries');
        }
      });

    } catch (error) {
      logger.error('Failed to connect STT', error instanceof Error ? error : String(error));
      throw error;
    }
  }

  private handleSTTMessage(data: Buffer): void {
    try {
      const message = JSON.parse(data.toString());

      if (message.type === 'transcript.partial') {
        this.options.onTranscriptPartial(message.transcript || '');
      } else if (message.type === 'transcript.final') {
        const transcript = message.transcript || '';
        this.options.onTranscriptFinal(transcript);
        this.handleFinalTranscript(transcript);
      }
    } catch (error) {
      logger.error('Error parsing STT message', error instanceof Error ? error : String(error));
    }
  }

  private handleSTTError(error: Error): void {
    if (this.retryCount < this.maxRetries) {
      this.retryCount++;
      setTimeout(() => this.connectSTT(), 1000);
    } else {
      this.options.onError('STT error: ' + error.message);
    }
  }

  private async handleFinalTranscript(transcript: string): Promise<void> {
    // Add user message to conversation
    this.conversationHistory.push({
      role: 'user',
      content: transcript
    });

    this.options.onStateChange('THINKING');

    // Generate LLM response
    await this.generateResponse();
  }

  private async generateResponse(): Promise<void> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.llmTimeout);

      const response = await fetch('https://api.sarvam.ai/v2/chat/completions', {
        method: 'POST',
        headers: {
          'api-subscription-key': this.options.apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'sarvam-105b-conversations',
          messages: this.conversationHistory,
          temperature: 0.6,
          stream: true,
          max_tokens: 2048
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`LLM API error: ${response.status}`);
      }

      this.currentAssistantText = '';
      let buffer = '';

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      this.options.onStateChange('SPEAKING');

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;

            try {
              const json = JSON.parse(data);
              const content = json.choices?.[0]?.delta?.content || '';
              
              if (content) {
                this.currentAssistantText += content;
                buffer += content;

                // Buffer by sentence boundaries or 150 chars
                if (this.shouldFlushBuffer(buffer)) {
                  await this.sendToTTS(buffer);
                  buffer = '';
                }
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }

      // Flush remaining buffer
      if (buffer.length > 0) {
        await this.sendToTTS(buffer);
      }

      // Add assistant message to conversation
      this.conversationHistory.push({
        role: 'assistant',
        content: this.currentAssistantText
      });

      this.options.onAssistantComplete(this.currentAssistantText);
      this.options.onStateChange('LISTENING');

    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        logger.error('LLM timeout exceeded');
        this.options.onError('Response timeout. Please repeat your question.');
      } else {
        logger.error('LLM generation error', error instanceof Error ? error : String(error));
        this.options.onError('Failed to generate response');
      }
      this.options.onStateChange('LISTENING');
    }
  }

  private shouldFlushBuffer(buffer: string): boolean {
    // Check for sentence boundaries
    const sentenceEnders = ['.', '?', '!', '।'];
    for (const ender of sentenceEnders) {
      if (buffer.endsWith(ender + ' ') || buffer.endsWith(ender)) {
        return true;
      }
    }
    // Or if buffer exceeds 150 characters
    return buffer.length >= 150;
  }

  private async sendToTTS(text: string): Promise<void> {
    try {
      const response = await fetch('https://api.sarvam.ai/text-to-speech/stream', {
        method: 'POST',
        headers: {
          'api-subscription-key': this.options.apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: text,
          language_code: this.options.language,
          model: 'bulbul:v4-flash',
          speaker: this.options.voice,
          output_audio_codec: 'linear16',
          speech_sample_rate: 16000
        })
      });

      if (!response.ok) {
        throw new Error(`TTS API error: ${response.status}`);
      }

      const reader = response.body?.getReader();
      
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        // Forward audio chunk to browser
        this.options.onAssistantChunk(value.buffer);
      }

    } catch (error) {
      logger.error('TTS error', error instanceof Error ? error : String(error));
      // Don't throw - try to continue with next chunk
    }
  }

  sendAudio(audioData: Buffer | ArrayBuffer): void {
    if (!this.sttConnection || this.sttConnection.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      // Convert to base64 for Sarvam API
      const buffer = Buffer.isBuffer(audioData) ? audioData : Buffer.from(audioData);
      const base64Audio = buffer.toString('base64');

      this.sttConnection.send(JSON.stringify({
        event: 'audio_input',
        audio: base64Audio
      }));
    } catch (error) {
      logger.error('Error sending audio to STT', error instanceof Error ? error : String(error));
    }
  }

  disconnect(): void {
    if (this.sttConnection) {
      this.sttConnection.close();
      this.sttConnection = null;
    }
  }
}
