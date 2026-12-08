import { HudSnapshot } from './types';

const BASE_WIDTH = 1080;
const BASE_HEIGHT = 1920;

export const REEL_WIDTH = 720;
export const REEL_HEIGHT = 1280;

export interface ReelVerdict {
  totalScore: number;
  targetScore: number;
  didWin: boolean;
}

export interface RecordedReel {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  durationMs: number;
  width: number;
  height: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getRunColor(runs: number): string {
  if (runs === 6) return '#7C3AED';
  if (runs === 4) return '#2563EB';
  if (runs === 3) return '#F59E0B';
  if (runs >= 1) return '#16A34A';
  return '#475569';
}

export function drawReelCompositeFrame(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  hud: HudSnapshot,
  verdict: ReelVerdict | null = null
): void {
  ctx.save();
  ctx.scale(REEL_WIDTH / BASE_WIDTH, REEL_HEIGHT / BASE_HEIGHT);

  // 1. Stadium backdrop
  const bg = ctx.createRadialGradient(
    BASE_WIDTH * 0.5,
    BASE_HEIGHT * 0.46,
    120,
    BASE_WIDTH * 0.5,
    BASE_HEIGHT * 0.46,
    1100
  );
  bg.addColorStop(0, '#2D6620');
  bg.addColorStop(0.58, '#1C4515');
  bg.addColorStop(1, '#112A0D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

  // 2. Top Reel Header (y: 52..230)
  // Left Score / Target Card
  drawRoundedRect(ctx, 64, 68, 250, 146, 28);
  ctx.fillStyle = '#1E242B';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#0F1419';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SCORE / TARGET', 189, 108);

  const beaten = hud.score >= hud.targetScore;
  ctx.fillStyle = beaten ? '#34D399' : '#FBBF24';
  ctx.font = '800 52px "JetBrains Mono", monospace';
  ctx.fillText(`${hud.score} / ${hud.targetScore}`, 189, 166);

  // Center CRICKET CHAOS badge
  drawRoundedRect(ctx, 354, 62, 372, 158, 34);
  ctx.fillStyle = '#1E242B';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#0F1419';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px Outfit, system-ui, sans-serif';
  ctx.fillText('CRICKET', 540, 114);
  ctx.fillStyle = '#FBBF24';
  ctx.font = '900 54px Outfit, system-ui, sans-serif';
  ctx.fillText('CHAOS', 540, 172);

  // Right Balls Left Card
  drawRoundedRect(ctx, 766, 68, 250, 146, 28);
  ctx.fillStyle = '#1E242B';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#0F1419';
  ctx.stroke();

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('BALLS LEFT', 891, 108);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 52px "JetBrains Mono", monospace';
  ctx.fillText(`${hud.ballsLeft} / 6`, 891, 166);

  // 3. Center Game Playfield (exact 600:880 aspect ratio -> 920 x 1349)
  const arenaW = 920;
  const arenaH = 1349;
  const arenaX = (BASE_WIDTH - arenaW) * 0.5;
  const arenaY = 258;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, arenaX, arenaY, arenaW, arenaH, 36);
  ctx.fillStyle = '#1E242B';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, arenaX, arenaY, arenaW, arenaH, 36);
  ctx.clip();
  ctx.drawImage(sourceCanvas, arenaX, arenaY, arenaW, arenaH);
  ctx.restore();

  drawRoundedRect(ctx, arenaX, arenaY, arenaW, arenaH, 36);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0F1419';
  ctx.stroke();

  // Optional end-of-over verdict stamp on final Reel frames
  if (verdict) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 20, 25, 0.72)';
    drawRoundedRect(ctx, 180, 740, 720, 340, 40);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = verdict.didWin ? '#34D399' : '#FB7185';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = verdict.didWin ? '#34D399' : '#FB7185';
    ctx.font = '900 54px Outfit, system-ui, sans-serif';
    ctx.fillText(verdict.didWin ? 'TARGET BEATEN!' : 'TARGET MISSED', 540, 835);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 84px "JetBrains Mono", monospace';
    ctx.fillText(`${verdict.totalScore} / ${verdict.targetScore}`, 540, 932);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      verdict.didWin ? 'OVER WON IN STYLE' : 'BETTER LUCK NEXT OVER',
      540,
      1015
    );
    ctx.restore();
  }

  // 4. Bottom Bar: 6-Ball Over Tracker + Power Bar (y: 1640..1885)
  const trackerY = 1696;
  const startX = 110;
  const stepX = 82;
  for (let i = 0; i < 6; i++) {
    const out = hud.outcomes[i];
    const cx = startX + i * stepX;
    ctx.beginPath();
    ctx.arc(cx, trackerY, 30, 0, Math.PI * 2);
    ctx.fillStyle = out ? getRunColor(out.runs) : '#1E242B';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = out ? '#FFFFFF' : '#334155';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = out ? '#FFFFFF' : '#64748B';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(out ? String(out.runs) : '·', cx, trackerY + 2);
  }

  // Power Meter on bottom right
  const pBarX = 620;
  const pBarY = 1676;
  const pBarW = 380;
  const pBarH = 44;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FCD34D';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('POWER', pBarX + 8, pBarY - 18);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(`${hud.powerPct}%`, pBarX + pBarW - 8, pBarY - 18);

  drawRoundedRect(ctx, pBarX, pBarY, pBarW, pBarH, 22);
  ctx.fillStyle = '#1E242B';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0F1419';
  ctx.stroke();

  if (hud.powerPct > 0) {
    const fillW = Math.max(24, ((pBarW - 10) * hud.powerPct) / 100);
    ctx.save();
    drawRoundedRect(ctx, pBarX + 5, pBarY + 5, fillW, pBarH - 10, 17);
    const grad = ctx.createLinearGradient(pBarX, 0, pBarX + pBarW, 0);
    grad.addColorStop(0, '#FDE047');
    grad.addColorStop(1, hud.powerPct > 80 ? '#EF4444' : '#F59E0B');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  // Footer caption
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CRICKET CHAOS · 6-BALL ARCADE PINBALL', BASE_WIDTH * 0.5, 1815);

  ctx.restore();
}

interface ReelFormat {
  mimeType: string;
  extension: 'mp4' | 'webm';
  supportsAudio: boolean;
}

function pickSupportedMimeType(hasAudio: boolean): ReelFormat | null {
  if (typeof MediaRecorder === 'undefined') return null;

  const mp4WithAudio: ReelFormat[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', extension: 'mp4', supportsAudio: true },
    { mimeType: 'video/mp4;codecs=avc1.42001F,mp4a.40.2', extension: 'mp4', supportsAudio: true },
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', supportsAudio: true },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4', supportsAudio: true },
    { mimeType: 'video/mp4', extension: 'mp4', supportsAudio: true },
  ];

  const mp4VideoOnly: ReelFormat[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01F', extension: 'mp4', supportsAudio: false },
    { mimeType: 'video/mp4;codecs=avc1.42001F', extension: 'mp4', supportsAudio: false },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4', supportsAudio: false },
    { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4', supportsAudio: false },
    { mimeType: 'video/mp4', extension: 'mp4', supportsAudio: false },
  ];

  const webmFallback: ReelFormat[] = hasAudio
    ? [
        { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', supportsAudio: true },
        { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', supportsAudio: true },
        { mimeType: 'video/webm', extension: 'webm', supportsAudio: false },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp8', extension: 'webm', supportsAudio: false },
        { mimeType: 'video/webm;codecs=vp9', extension: 'webm', supportsAudio: false },
        { mimeType: 'video/webm', extension: 'webm', supportsAudio: false },
      ];

  // Always prefer MP4 (with audio if available, otherwise video-only MP4) over WebM
  const ordered = hasAudio
    ? [...mp4WithAudio, ...mp4VideoOnly, ...webmFallback]
    : [...mp4VideoOnly, ...webmFallback];

  for (const c of ordered) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return null;
}

export class ReelRecorder {
  private offscreenCanvas: HTMLCanvasElement | null = null;
  private offscreenCtx: CanvasRenderingContext2D | null = null;
  private videoTrack: MediaStreamTrack | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private active = false;
  private startedAt = 0;
  private lastPushAt = 0;
  private chosenMime: { mimeType: string; extension: 'mp4' | 'webm' } | null = null;
  private combinedStream: MediaStream | null = null;

  public static isSupported(): boolean {
    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return false;
    const testCanvas = document.createElement('canvas');
    return (
      typeof testCanvas.captureStream === 'function' &&
      (pickSupportedMimeType(false) !== null || pickSupportedMimeType(true) !== null)
    );
  }

  public isRecording(): boolean {
    return this.active;
  }

  public start(_audioStream?: MediaStream | null): boolean {
    this.abort();

    const canvas = document.createElement('canvas');
    canvas.width = REEL_WIDTH;
    canvas.height = REEL_HEIGHT;
    // Keep the recording canvas mounted offscreen in the DOM so mobile Safari/Chrome
    // compositors actively sample frames instead of throttling an unattached canvas.
    canvas.style.position = 'fixed';
    canvas.style.left = '-9999px';
    canvas.style.top = '0';
    canvas.style.width = '1px';
    canvas.style.height = '1px';
    canvas.style.opacity = '0.001';
    canvas.style.pointerEvents = 'none';
    canvas.setAttribute('aria-hidden', 'true');
    if (typeof document !== 'undefined' && document.body) {
      document.body.appendChild(canvas);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return false;
    }

    // Record clean video-only MP4 so mobile MediaRecorder never stalls audio/video PTS at 0.01s
    const format = pickSupportedMimeType(false);
    if (!format) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return false;
    }

    this.offscreenCanvas = canvas;
    this.offscreenCtx = ctx;
    this.chosenMime = format;
    this.chunks = [];

    // Paint initial backdrop so captureStream has an immediate valid frame
    ctx.fillStyle = '#163414';
    ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

    const videoStream = canvas.captureStream(24);
    const videoTracks = videoStream.getVideoTracks();
    this.videoTrack = videoTracks[0] ?? null;
    this.combinedStream = new MediaStream(videoTracks);

    const tryStartRecorder = (stream: MediaStream, fmt: ReelFormat): boolean => {
      try {
        const rec = new MediaRecorder(stream, {
          mimeType: fmt.mimeType,
          videoBitsPerSecond: 550_000,
        });
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            this.chunks.push(ev.data);
          }
        };
        rec.onerror = () => {
          this.active = false;
        };
        // Start WITHOUT a timeslice so MP4 writes a complete non-fragmented moov duration header on stop()
        rec.start();
        this.recorder = rec;
        this.chosenMime = fmt;
        this.active = true;
        this.startedAt = performance.now();
        this.lastPushAt = 0;
        return true;
      } catch {
        return false;
      }
    };

    if (tryStartRecorder(this.combinedStream, format)) {
      return true;
    }

    this.abort();
    return false;
  }

  public pushFrame(
    sourceCanvas: HTMLCanvasElement,
    hud: HudSnapshot,
    verdict: ReelVerdict | null = null,
    force = false
  ): void {
    if (!this.active || !this.offscreenCtx) return;
    const now = performance.now();
    // Cap composite redraws at ~24fps to match compact MP4 capture and stay smooth on mobile
    if (!force && now - this.lastPushAt < 40) return;
    this.lastPushAt = now;
    drawReelCompositeFrame(this.offscreenCtx, sourceCanvas, hud, verdict);
    const track = this.videoTrack as (MediaStreamTrack & { requestFrame?: () => void }) | null;
    if (track && typeof track.requestFrame === 'function') {
      try {
        track.requestFrame();
      } catch {
        // Ignore on browsers where requestFrame is unsupported on timed streams
      }
    }
  }

  public pause(): void {
    if (this.recorder && this.recorder.state === 'recording') {
      try {
        this.recorder.pause();
      } catch {
        // Ignore browsers without pause support
      }
    }
  }

  public resume(): void {
    if (this.recorder && this.recorder.state === 'paused') {
      try {
        this.recorder.resume();
      } catch {
        // Ignore
      }
    }
  }

  public stop(): Promise<RecordedReel | null> {
    const rec = this.recorder;
    const format = this.chosenMime;
    if (!rec || !format || !this.active) {
      return Promise.resolve(null);
    }

    this.active = false;
    const durationMs = Math.max(0, Math.round(performance.now() - this.startedAt));

    return new Promise((resolve) => {
      let settled = false;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const finalize = () => {
        if (settled) return;
        settled = true;
        if (timeoutId) clearTimeout(timeoutId);
        const blob = new Blob(this.chunks, { type: format.mimeType });
        this.cleanupTracks();
        this.recorder = null;
        if (blob.size === 0) {
          resolve(null);
          return;
        }
        const url = URL.createObjectURL(blob);
        resolve({
          blob,
          url,
          mimeType: format.mimeType,
          extension: format.extension,
          durationMs,
          width: REEL_WIDTH,
          height: REEL_HEIGHT,
        });
      };

      if (rec.state === 'inactive') {
        finalize();
        return;
      }

      // Guard against browsers where MediaRecorder.onstop stalls while allowing mobile MP4 moov flush
      timeoutId = setTimeout(finalize, 5000);
      rec.onstop = finalize;
      rec.onerror = finalize;
      try {
        rec.stop();
      } catch {
        finalize();
      }
    });
  }

  public abort(): void {
    this.active = false;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    this.cleanupTracks();
    this.recorder = null;
    this.chunks = [];
  }

  private cleanupTracks(): void {
    if (this.combinedStream) {
      for (const track of this.combinedStream.getTracks()) {
        if (track.kind === 'video') {
          track.stop();
        }
      }
      this.combinedStream = null;
    }
    this.videoTrack = null;
    if (this.offscreenCanvas) {
      if (this.offscreenCanvas.parentNode) {
        this.offscreenCanvas.parentNode.removeChild(this.offscreenCanvas);
      }
      this.offscreenCanvas = null;
    }
    this.offscreenCtx = null;
  }
}

export function getReelFilename(reel: Pick<RecordedReel, 'width' | 'height' | 'extension'>): string {
  return `cricket-chaos-reel-${reel.width}x${reel.height}.${reel.extension}`;
}

function triggerUrlDownload(url: string, filename: string, revokeAfterMs = 0): void {
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    if (revokeAfterMs > 0) {
      URL.revokeObjectURL(url);
    }
  }, Math.max(200, revokeAfterMs));
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length !== 2) return null;
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export function exportReelPosterPng(
  sourceCanvas: HTMLCanvasElement,
  hud: HudSnapshot,
  verdict: ReelVerdict | null
): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = REEL_WIDTH;
  canvas.height = REEL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  drawReelCompositeFrame(ctx, sourceCanvas, hud, verdict);
  const filename = `cricket-chaos-reel-${REEL_WIDTH}x${REEL_HEIGHT}.png`;

  // Synchronous conversion keeps user gesture activation intact for Safari/mobile downloads
  const dataUrl = canvas.toDataURL('image/png');
  const blob = dataUrlToBlob(dataUrl);
  if (blob) {
    const url = URL.createObjectURL(blob);
    triggerUrlDownload(url, filename, 15_000);
    return true;
  }
  triggerUrlDownload(dataUrl, filename);
  return true;
}

export function downloadReelFile(reel: RecordedReel): 'downloaded' {
  const filename = getReelFilename(reel);
  const url = reel.url || URL.createObjectURL(reel.blob);
  const shouldRevoke = !reel.url;
  triggerUrlDownload(url, filename, shouldRevoke ? 15_000 : 0);
  return 'downloaded';
}

export function canShareReelFile(reel: RecordedReel | null): boolean {
  if (!reel || typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  if (!isTouchDevice) return false;
  try {
    const file = new File([reel.blob], getReelFilename(reel), { type: reel.mimeType });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareReelFile(reel: RecordedReel): Promise<'shared' | 'downloaded'> {
  const filename = getReelFilename(reel);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([reel.blob], filename, { type: reel.mimeType });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Cricket Chaos Over Reel',
          text: 'Check out my Cricket Chaos over!',
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }
  return downloadReelFile(reel);
}
