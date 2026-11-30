import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { getLanguageMetadata, SupportedLanguage } from '@/i18n';

export interface SpeakOptions {
  language: SupportedLanguage;
  rate?: number;
  onStart?: () => void;
  onDone?: () => void;
  onError?: (err: Error) => void;
}

export interface ListenOptions {
  language: SupportedLanguage;
  onResult: (transcript: string) => void;
  onError: (reason: string) => void;
  onEnd?: () => void;
}

interface WebSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

class SopanSpeechService {
  private lastSpokenText = '';
  private lastOptions: SpeakOptions | null = null;
  private speaking = false;
  private activeRecognition: WebSpeechRecognition | null = null;
  private cachedVoices: Map<string, string> = new Map();

  private async pickFriendlyVoice(locale: string): Promise<string | undefined> {
    if (this.cachedVoices.has(locale)) {
      return this.cachedVoices.get(locale);
    }
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      const langPrefix = locale.split('-')[0]?.toLowerCase() ?? 'en';
      const matching = voices.filter(
        (v) =>
          v.language?.toLowerCase() === locale.toLowerCase() ||
          v.language?.toLowerCase().startsWith(langPrefix)
      );
      // Prefer natural/local/female-friendly neural voices when available
      const preferred =
        matching.find((v) => /natural|neural|google|enhanced/i.test(v.name ?? '')) ??
        matching[0];
      if (preferred?.identifier) {
        this.cachedVoices.set(locale, preferred.identifier);
        return preferred.identifier;
      }
    } catch {
      // Ignore if voice enumeration is unsupported
    }
    return undefined;
  }

  public async speak(text: string, options: SpeakOptions): Promise<void> {
    if (!text.trim()) return;
    this.lastSpokenText = text;
    this.lastOptions = options;

    try {
      await this.stop();
      const meta = getLanguageMetadata(options.language);
      const voiceId = await this.pickFriendlyVoice(meta.speechLocale);
      this.speaking = true;
      options.onStart?.();

      Speech.speak(text, {
        language: meta.speechLocale,
        voice: voiceId,
        rate: options.rate ?? 0.92,
        pitch: 1.04, // Slightly warmer, friendly tone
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

  /**
   * Starts microphone speech recognition.
   * Uses the browser Web Speech API on Web; on native Android/iOS requires a Development Build
   * with a native speech recognizer module.
   */
  public startListening(options: ListenOptions): boolean {
    this.stopListening();

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const w = window as unknown as {
        SpeechRecognition?: new () => WebSpeechRecognition;
        webkitSpeechRecognition?: new () => WebSpeechRecognition;
      };
      const RecognitionCtor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
      if (!RecognitionCtor) {
        options.onError('Browser microphone speech recognition is not supported here. Try Chrome or Edge.');
        return false;
      }

      const meta = getLanguageMetadata(options.language);
      const rec = new RecognitionCtor();
      rec.lang = meta.speechLocale;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
        if (transcript) {
          options.onResult(transcript);
        }
      };
      rec.onerror = (event) => {
        options.onError(event.error ?? 'Could not hear clearly');
      };
      rec.onend = () => {
        this.activeRecognition = null;
        options.onEnd?.();
      };

      this.activeRecognition = rec;
      rec.start();
      return true;
    }

    options.onError('live_native_stt_requires_dev_build');
    return false;
  }

  public stopListening(): void {
    if (this.activeRecognition) {
      try {
        this.activeRecognition.stop();
      } catch {
        // Ignore
      }
      this.activeRecognition = null;
    }
  }
}

export const speechService = new SopanSpeechService();
