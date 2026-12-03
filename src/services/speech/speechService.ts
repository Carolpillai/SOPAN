import * as Speech from 'expo-speech';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { getLanguageMetadata, SupportedLanguage } from '@/i18n';

export interface SpeakOptions {
  language: SupportedLanguage;
  rate?: number;
  /** If false (default for passive/screen guidance), waits for current speech to finish instead of cutting off mid-sentence. */
  interrupt?: boolean;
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

interface QueuedUtterance {
  text: string;
  options: SpeakOptions;
}

interface NativeExpoSpeech {
  speak(
    id: string,
    text: string,
    options: { language?: string; pitch?: number; rate?: number; voice?: string; volume?: number }
  ): Promise<void>;
  stop(): Promise<void>;
  isSpeaking(): Promise<boolean>;
  addListener?(eventName: string, cb: (payload: { id: string }) => void): { remove: () => void };
}

class SopanSpeechService {
  private lastSpokenText = '';
  private lastOptions: SpeakOptions | null = null;
  private speaking = false;
  private queue: QueuedUtterance[] = [];
  private activeRecognition: WebSpeechRecognition | null = null;
  private cachedVoices: Map<string, string> = new Map();
  private androidUtteranceId = 1;
  private androidCallbacks = new Map<string, SpeakOptions>();
  private androidListenersAttached = false;
  private speakToken = 0;

  private ensureAndroidListeners(nativeSpeech: NativeExpoSpeech): void {
    if (this.androidListenersAttached || !nativeSpeech.addListener) return;
    this.androidListenersAttached = true;

    const finish = (id: string, isError = false) => {
      const cb = this.androidCallbacks.get(id);
      this.androidCallbacks.delete(id);
      this.speaking = false;
      if (isError) {
        cb?.onError?.(new Error('Text-to-speech playback failed'));
      } else {
        cb?.onDone?.();
      }
    };

    nativeSpeech.addListener('Exponent.speakingDone', ({ id }) => finish(id, false));
    nativeSpeech.addListener('Exponent.speakingStopped', ({ id }) => finish(id, false));
    nativeSpeech.addListener('Exponent.speakingError', ({ id }) => finish(id, true));
  }

  private async pickFriendlyVoice(locale: string): Promise<string | undefined> {
    if (Platform.OS === 'android') {
      return undefined;
    }
    if (this.cachedVoices.has(locale)) {
      return this.cachedVoices.get(locale);
    }
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      if (!Array.isArray(voices)) return undefined;
      const langPrefix = locale.split('-')[0]?.toLowerCase() ?? 'en';
      const matching = voices.filter(
        (v) =>
          v.language?.toLowerCase() === locale.toLowerCase() ||
          v.language?.toLowerCase().startsWith(langPrefix)
      );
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
    const token = ++this.speakToken;

    if (options.interrupt) {
      this.queue = [];
      await this.stopInternal(false);
    } else if (this.speaking) {
      // Do not interrupt herself mid-sentence; queue at most 1 upcoming thought
      this.queue = [{ text, options }];
      return;
    }

    await this.playUtterance(text, options, token);
  }

  private async playUtterance(text: string, options: SpeakOptions, token: number): Promise<void> {
    try {
      if (token !== this.speakToken) return;
      const meta = getLanguageMetadata(options.language);

      // Call native ExpoSpeech directly on Android so promise rejections are caught
      // (expo-speech's JS wrapper fires ExponentSpeech.speak without .catch()).
      if (Platform.OS === 'android') {
        const nativeSpeech =
          typeof requireOptionalNativeModule === 'function'
            ? requireOptionalNativeModule<NativeExpoSpeech>('ExpoSpeech')
            : null;
        if (nativeSpeech) {
          this.ensureAndroidListeners(nativeSpeech);
          if (token !== this.speakToken) return;
          const id = String(this.androidUtteranceId++);
          this.androidCallbacks.set(id, options);
          this.speaking = true;
          options.onStart?.();
          await nativeSpeech
            .speak(id, text, {
              language: options.language,
              rate: options.rate ?? 0.92,
              pitch: 1.04,
            })
            .catch((err: unknown) => {
              this.androidCallbacks.delete(id);
              this.speaking = false;
              options.onError?.(err instanceof Error ? err : new Error(String(err)));
            });
          return;
        }
      }

      const voiceId = await this.pickFriendlyVoice(meta.speechLocale);
      if (token !== this.speakToken) return;
      this.speaking = true;
      options.onStart?.();

      // Calm, unhurried pace (0.84 default) and soft natural pitch (1.0)
      const calmRate = Math.min(0.95, Math.max(0.72, options.rate ?? 0.84));

      const speakOptions: Speech.SpeechOptions = {
        language: meta.speechLocale,
        rate: calmRate,
        pitch: 1.0,
        onDone: () => {
          this.speaking = false;
          options.onDone?.();
          this.flushQueue();
        },
        onStopped: () => {
          this.speaking = false;
          options.onDone?.();
        },
        onError: () => {
          this.speaking = false;
          options.onError?.(new Error('Text-to-speech playback failed'));
          this.flushQueue();
        },
      };

      if (voiceId) {
        speakOptions.voice = voiceId;
      }

      Speech.speak(text, speakOptions);
    } catch (err) {
      this.speaking = false;
      options.onError?.(err instanceof Error ? err : new Error('Speech error'));
    }
  }

  private flushQueue(): void {
    const next = this.queue.shift();
    if (next) {
      // Slight gentle pause before continuing
      setTimeout(() => {
        void this.playUtterance(next.text, next.options, ++this.speakToken);
      }, 350);
    }
  }

  public async repeatLast(): Promise<void> {
    if (!this.lastSpokenText || !this.lastOptions) return;
    await this.speak(this.lastSpokenText, { ...this.lastOptions, interrupt: true });
  }

  public async stop(): Promise<void> {
    this.queue = [];
    await this.stopInternal(true);
  }

  private async stopInternal(bumpToken: boolean): Promise<void> {
    if (bumpToken) {
      this.speakToken++;
    }
    try {
      if (Platform.OS === 'android') {
        const nativeSpeech =
          typeof requireOptionalNativeModule === 'function'
            ? requireOptionalNativeModule<NativeExpoSpeech>('ExpoSpeech')
            : null;
        if (nativeSpeech) {
          await nativeSpeech.stop().catch(() => {});
          return;
        }
      }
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
