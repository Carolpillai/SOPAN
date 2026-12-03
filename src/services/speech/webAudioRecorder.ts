export interface WebRecordedAudio {
  base64: string;
  mimeType: string;
}

class WebAudioRecorderController {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private mimeType = 'audio/webm';

  public isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  public async start(): Promise<boolean> {
    if (!this.isSupported()) return false;
    this.cleanup();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.stream = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const supported = preferredTypes.find(
        (type) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type)
      );
      const recorder = supported
        ? new MediaRecorder(stream, { mimeType: supported })
        : new MediaRecorder(stream);

      this.mimeType = (recorder.mimeType || supported || 'audio/webm').split(';')[0] ?? 'audio/webm';
      this.chunks = [];

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      recorder.start();
      this.mediaRecorder = recorder;
      return true;
    } catch {
      this.cleanup();
      return false;
    }
  }

  public async stop(): Promise<WebRecordedAudio | null> {
    const recorder = this.mediaRecorder;
    if (!recorder) {
      this.cleanup();
      return null;
    }

    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mimeType });
        this.cleanup();

        if (blob.size < 120) {
          resolve(null);
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const base64 = result.split(',')[1] ?? '';
          if (!base64) {
            resolve(null);
            return;
          }
          resolve({ base64, mimeType: this.mimeType });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      };

      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          this.cleanup();
          resolve(null);
        }
      } catch {
        this.cleanup();
        resolve(null);
      }
    });
  }

  private cleanup(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      this.stream = null;
    }
    this.mediaRecorder = null;
    this.chunks = [];
  }
}

export const webAudioRecorder = new WebAudioRecorderController();
