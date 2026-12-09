import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { HudSnapshot } from './types';

const BASE_WIDTH = 1080;
const BASE_HEIGHT = 1920;

export const REEL_WIDTH = 720;
export const REEL_HEIGHT = 1280;
const TARGET_FPS = 24;
const TARGET_VIDEO_BITRATE = 550_000;

export interface ReelVerdict {
  totalScore: number;
  targetScore: number;
  didWin: boolean;
  isAllOut?: boolean;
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
    ctx.fillText(
      verdict.didWin
        ? 'TARGET BEATEN!'
        : verdict.isAllOut
          ? 'ALL OUT!'
          : 'TARGET MISSED',
      540,
      835
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 84px "JetBrains Mono", monospace';
    ctx.fillText(`${verdict.totalScore} / ${verdict.targetScore}`, 540, 932);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      verdict.didWin
        ? 'OVER WON IN STYLE'
        : verdict.isAllOut
          ? 'HIT STUMPS TWICE'
          : 'BETTER LUCK NEXT OVER',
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

// Probe WebCodecs H.264 encoder support eagerly at module load so start() is synchronous
let cachedWebCodecsConfig: VideoEncoderConfig | null = null;
let webCodecsProbed = false;

async function probeWebCodecsSupport(): Promise<VideoEncoderConfig | null> {
  if (webCodecsProbed) return cachedWebCodecsConfig;
  webCodecsProbed = true;
  if (
    typeof window === 'undefined' ||
    typeof VideoEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined'
  ) {
    return null;
  }

  const codecs = [
    'avc1.42001f',
    'avc1.42E01F',
    'avc1.4d001f',
    'avc1.64001f',
    'avc1.420028',
  ];

  for (const codec of codecs) {
    const candidates: VideoEncoderConfig[] = [
      {
        codec,
        width: REEL_WIDTH,
        height: REEL_HEIGHT,
        bitrate: TARGET_VIDEO_BITRATE,
        framerate: TARGET_FPS,
        latencyMode: 'realtime',
        avc: { format: 'avc' },
      },
      {
        codec,
        width: REEL_WIDTH,
        height: REEL_HEIGHT,
        bitrate: TARGET_VIDEO_BITRATE,
        framerate: TARGET_FPS,
        avc: { format: 'avc' },
      },
    ];

    for (const cfg of candidates) {
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) {
          cachedWebCodecsConfig = res.config ?? cfg;
          return cachedWebCodecsConfig;
        }
      } catch {
        // Try next codec candidate
      }
    }
  }
  return null;
}

if (typeof window !== 'undefined') {
  void probeWebCodecsSupport();
}

interface ReelFormat {
  mimeType: string;
  extension: 'mp4' | 'webm';
}

function pickMediaRecorderMimeType(): ReelFormat | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: ReelFormat[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01F', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.42001F', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return null;
}

export class ReelRecorder {
  private offscreenCanvas: HTMLCanvasElement | null = null;
  private offscreenCtx: CanvasRenderingContext2D | null = null;
  private active = false;
  private paused = false;
  private startedAt = 0;
  private pausedAt = 0;
  private totalPausedMs = 0;
  private lastPushAt = 0;

  // Primary path: WebCodecs VideoEncoder + mp4-muxer (true non-fragmented fast-start MP4)
  private encoder: VideoEncoder | null = null;
  private muxer: Muxer<ArrayBufferTarget> | null = null;
  private muxerTarget: ArrayBufferTarget | null = null;
  private encodedFrames = 0;
  private lastTimestampUs = -1;
  private webCodecsErrored = false;

  // Fallback path: MediaRecorder
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private chosenMime: ReelFormat | null = null;
  private combinedStream: MediaStream | null = null;

  public static isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const hasWebCodecs =
      typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
    if (hasWebCodecs) return true;
    const testCanvas = document.createElement('canvas');
    return (
      typeof MediaRecorder !== 'undefined' &&
      typeof testCanvas.captureStream === 'function' &&
      pickMediaRecorderMimeType() !== null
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    this.offscreenCanvas = canvas;
    this.offscreenCtx = ctx;
    this.startedAt = performance.now();
    this.pausedAt = 0;
    this.totalPausedMs = 0;
    this.lastPushAt = 0;
    this.paused = false;

    // Paint initial frame
    ctx.fillStyle = '#163414';
    ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

    // 1. Try WebCodecs + mp4-muxer (produces standard non-fragmented MP4 with exact duration)
    if (
      cachedWebCodecsConfig &&
      typeof VideoEncoder !== 'undefined' &&
      typeof VideoFrame !== 'undefined'
    ) {
      try {
        const target = new ArrayBufferTarget();
        const muxer = new Muxer({
          target,
          video: {
            codec: 'avc',
            width: REEL_WIDTH,
            height: REEL_HEIGHT,
          },
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset',
        });
        const encoder = new VideoEncoder({
          output: (chunk, meta) => {
            muxer.addVideoChunk(chunk, meta);
          },
          error: () => {
            this.webCodecsErrored = true;
          },
        });
        encoder.configure(cachedWebCodecsConfig);

        this.muxerTarget = target;
        this.muxer = muxer;
        this.encoder = encoder;
        this.encodedFrames = 0;
        this.lastTimestampUs = -1;
        this.webCodecsErrored = false;
        this.active = true;
        return true;
      } catch {
        this.cleanupWebCodecs();
      }
    }

    // 2. Fallback to MediaRecorder if WebCodecs H.264 is unavailable
    if (typeof canvas.captureStream !== 'function') {
      this.cleanupAll();
      return false;
    }

    const format = pickMediaRecorderMimeType();
    if (!format) {
      this.cleanupAll();
      return false;
    }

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

    const videoStream = canvas.captureStream(TARGET_FPS);
    const stream = new MediaStream(videoStream.getVideoTracks());
    this.combinedStream = stream;
    this.chunks = [];

    try {
      const rec = new MediaRecorder(stream, {
        mimeType: format.mimeType,
        videoBitsPerSecond: TARGET_VIDEO_BITRATE,
      });
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };
      rec.onerror = () => {
        this.active = false;
      };
      rec.start();
      this.recorder = rec;
      this.chosenMime = format;
      this.active = true;
      return true;
    } catch {
      this.abort();
      return false;
    }
  }

  public pushFrame(
    sourceCanvas: HTMLCanvasElement,
    hud: HudSnapshot,
    verdict: ReelVerdict | null = null,
    force = false
  ): void {
    if (!this.active || this.paused || !this.offscreenCtx || !this.offscreenCanvas) return;
    const now = performance.now();
    // Cap composite redraws at ~24fps to match compact MP4 capture and stay smooth on mobile
    if (!force && now - this.lastPushAt < 40) return;
    this.lastPushAt = now;

    drawReelCompositeFrame(this.offscreenCtx, sourceCanvas, hud, verdict);

    if (this.encoder && !this.webCodecsErrored && this.encoder.state === 'configured') {
      // Backpressure guard so slower mobile GPUs don't queue stale frames
      if (!force && this.encoder.encodeQueueSize > 4) return;
      const elapsedMs = Math.max(0, now - this.startedAt - this.totalPausedMs);
      const rawUs = Math.round(elapsedMs * 1000);
      const timestampUs =
        this.lastTimestampUs < 0 ? 0 : Math.max(this.lastTimestampUs + 16_000, rawUs);

      let frame: VideoFrame | null = null;
      try {
        frame = new VideoFrame(this.offscreenCanvas, {
          timestamp: timestampUs,
          duration: Math.round(1_000_000 / TARGET_FPS),
        });
        const isKeyFrame = this.encodedFrames % (TARGET_FPS * 2) === 0;
        this.encoder.encode(frame, { keyFrame: isKeyFrame });
        this.lastTimestampUs = timestampUs;
        this.encodedFrames++;
      } catch {
        this.webCodecsErrored = true;
      } finally {
        if (frame) frame.close();
      }
    }
  }

  public pause(): void {
    if (!this.active || this.paused) return;
    this.paused = true;
    this.pausedAt = performance.now();
    if (this.recorder && this.recorder.state === 'recording') {
      try {
        this.recorder.pause();
      } catch {
        // Ignore browsers without pause support
      }
    }
  }

  public resume(): void {
    if (!this.active || !this.paused) return;
    this.paused = false;
    if (this.pausedAt > 0) {
      this.totalPausedMs += Math.max(0, performance.now() - this.pausedAt);
      this.pausedAt = 0;
    }
    if (this.recorder && this.recorder.state === 'paused') {
      try {
        this.recorder.resume();
      } catch {
        // Ignore
      }
    }
  }

  public async stop(): Promise<RecordedReel | null> {
    if (!this.active) return null;
    this.active = false;
    if (this.paused && this.pausedAt > 0) {
      this.totalPausedMs += Math.max(0, performance.now() - this.pausedAt);
      this.pausedAt = 0;
      this.paused = false;
    }

    const durationMs = Math.max(
      0,
      Math.round(performance.now() - this.startedAt - this.totalPausedMs)
    );

    // 1. Finalize WebCodecs + mp4-muxer recording
    if (this.encoder && this.muxer && this.muxerTarget) {
      const encoder = this.encoder;
      const muxer = this.muxer;
      const target = this.muxerTarget;
      try {
        if (!this.webCodecsErrored && encoder.state === 'configured' && this.encodedFrames > 0) {
          await encoder.flush();
          muxer.finalize();
          const buffer = target.buffer;
          this.cleanupAll();
          if (buffer.byteLength === 0) return null;
          const mimeType = 'video/mp4';
          const blob = new Blob([buffer], { type: mimeType });
          const url = URL.createObjectURL(blob);
          return {
            blob,
            url,
            mimeType,
            extension: 'mp4',
            durationMs,
            width: REEL_WIDTH,
            height: REEL_HEIGHT,
          };
        }
      } catch {
        // Fall through to cleanup
      }
      this.cleanupAll();
      return null;
    }

    // 2. Finalize MediaRecorder fallback
    const rec = this.recorder;
    const format = this.chosenMime;
    if (!rec || !format) {
      this.cleanupAll();
      return null;
    }

    return new Promise((resolve) => {
      let settled = false;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const finalize = () => {
        if (settled) return;
        settled = true;
        if (timeoutId) clearTimeout(timeoutId);
        const blob = new Blob(this.chunks, { type: format.mimeType });
        this.cleanupAll();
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
    this.paused = false;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    this.cleanupAll();
  }

  private cleanupWebCodecs(): void {
    if (this.encoder) {
      try {
        if (this.encoder.state !== 'closed') {
          this.encoder.close();
        }
      } catch {
        // Ignore
      }
      this.encoder = null;
    }
    this.muxer = null;
    this.muxerTarget = null;
    this.encodedFrames = 0;
    this.lastTimestampUs = -1;
    this.webCodecsErrored = false;
  }

  private cleanupAll(): void {
    this.cleanupWebCodecs();
    if (this.combinedStream) {
      for (const track of this.combinedStream.getTracks()) {
        if (track.kind === 'video') {
          track.stop();
        }
      }
      this.combinedStream = null;
    }
    this.recorder = null;
    this.chunks = [];
    this.chosenMime = null;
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
