export interface WebScreenFrame {
  base64: string;
  mimeType: string;
  dataUrl: string;
  signature: string;
}

class WebScreenShareController {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private thumbCanvas: HTMLCanvasElement | null = null;

  public isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getDisplayMedia) &&
      typeof document !== 'undefined'
    );
  }

  public isActive(): boolean {
    return Boolean(this.stream && this.stream.getVideoTracks().some((t) => t.readyState === 'live'));
  }

  public async start(onEnded?: () => void): Promise<boolean> {
    if (!this.isSupported()) return false;
    this.stop();

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 2, max: 5 } },
        audio: false,
      });
      this.stream = stream;

      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          this.stop();
          onEnded?.();
        };
      }

      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();
      this.video = video;
      return true;
    } catch {
      this.stop();
      return false;
    }
  }

  public captureFrame(): WebScreenFrame | null {
    const video = this.video;
    if (!video || !this.isActive() || video.videoWidth <= 0 || video.videoHeight <= 0) {
      return null;
    }

    const maxWidth = 1024;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
    }
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = this.canvas.toDataURL('image/jpeg', 0.72);
    const base64 = dataUrl.split(',')[1] ?? '';
    if (!base64) return null;

    // Fast 24x14 downsampled signature to avoid re-analyzing static frames
    let signature = '';
    try {
      if (!this.thumbCanvas) {
        this.thumbCanvas = document.createElement('canvas');
      }
      this.thumbCanvas.width = 24;
      this.thumbCanvas.height = 14;
      const tCtx = this.thumbCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(this.canvas, 0, 0, 24, 14);
        const pixels = tCtx.getImageData(0, 0, 24, 14).data;
        const buckets: number[] = [];
        for (let i = 0; i + 2 < pixels.length; i += 16) {
          const r = pixels[i] ?? 0;
          const g = pixels[i + 1] ?? 0;
          const b = pixels[i + 2] ?? 0;
          const lum = Math.round((r + g + b) / 48);
          buckets.push(lum);
        }
        signature = buckets.join('');
      }
    } catch {
      signature = String(base64.length);
    }

    return {
      base64,
      mimeType: 'image/jpeg',
      dataUrl,
      signature: signature || String(base64.length),
    };
  }

  public stop(): void {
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
    if (this.video) {
      try {
        this.video.pause();
        this.video.srcObject = null;
      } catch {
        // Ignore video cleanup errors
      }
      this.video = null;
    }
  }
}

export const webScreenShare = new WebScreenShareController();
