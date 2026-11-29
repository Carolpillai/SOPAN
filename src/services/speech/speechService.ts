import * as Speech from 'expo-speech';
import { getLanguageMetadata, SupportedLanguage } from '@/i18n';

export interface SpeakOptions {
  language: SupportedLanguage;
  rate?: number;
  onStart?: () => void;
  onDone?: () => void;
  onError?: (err: Error) => void;
}

export interface SpeechRecognitionResult {
  transcript: string;
  confidence: number;
  isFallback: boolean;
}

class SopanSpeechService {
  private lastSpokenText = '';
  private lastOptions: SpeakOptions | null = null;
  private speaking = false;

  public async speak(text: string, options: SpeakOptions): Promise<void> {
    if (!text.trim()) return;
    this.lastSpokenText = text;
    this.lastOptions = options;

    try {
      await this.stop();
      const meta = getLanguageMetadata(options.language);
      this.speaking = true;
      options.onStart?.();

      Speech.speak(text, {
        language: meta.speechLocale,
        rate: options.rate ?? 0.9,
        pitch: 1.0,
        onDone: () => {
          this.speaking = false;
          options.onDone?.();
        },
        onStopped: () => {
          this.speaking = false;
          options.onDone?.();
        },
        onError: () => {
          this.speaking = false;
          options.onError?.(new Error('Text-to-speech playback failed'));
        },
      });
    } catch (err) {
      this.speaking = false;
      options.onError?.(err instanceof Error ? err : new Error('Speech error'));
    }
  }

  public async repeatLast(): Promise<void> {
    if (!this.lastSpokenText || !this.lastOptions) return;
    await this.speak(this.lastSpokenText, this.lastOptions);
  }

  public async stop(): Promise<void> {
    try {
      const active = await Speech.isSpeakingAsync();
      if (active || this.speaking) {
        await Speech.stop();
      }
    } catch {
      // Ignore stop errors on unsupported platforms
    } finally {
      this.speaking = false;
    }
  }

  public isCurrentlySpeaking(): boolean {
    return this.speaking;
  }
}

export const speechService = new SopanSpeechService();
