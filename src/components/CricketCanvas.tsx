import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BALL_RADIUS,
  generateArenaLayout,
  PITCH,
  shiftObstaclesForNextBall,
} from '../game/arenaLayout';
import {
  clamp,
  computeAimPreview,
  findZoneAtPoint,
  SETTLE_SPEED_THRESHOLD,
  stepBallPhysics,
} from '../game/physics';
import { RecordedReel, ReelRecorder, ReelVerdict } from '../game/reelRecorder';
import { renderArena, RenderState } from '../game/renderer';
import {
  BallEntity,
  BallOutcome,
  BallPhase,
  FloatingCallout,
  GameScreenState,
  HudSnapshot,
  ObstacleBar,
  Particle,
  RoundBumper,
  ScoringZone,
  Vec2,
} from '../game/types';

interface CricketCanvasProps {
  screenState: GameScreenState;
  gameSessionId: number;
  targetScore: number;
  autoRecordReel: boolean;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOverComplete: (
    outcomes: BallOutcome[],
    totalScore: number,
    willFinalizeReel: boolean,
    isAllOut: boolean
  ) => void;
  onReelReady: (reel: RecordedReel | null) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const TOTAL_BALLS = 6;
const MAX_LIVES = 2;
const MIN_LAUNCH_SPEED = 400;
const MAX_LAUNCH_SPEED = 1180;
const PARTICLE_POOL_SIZE = 140;

function createParticlePool(): Particle[] {
  return Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    color: '#FFFFFF',
    alpha: 1,
    life: 0,
    maxLife: 0.5,
    shape: 'circle',
    rotation: 0,
    vRot: 0,
  }));
}

export const CricketCanvas: React.FC<CricketCanvasProps> = ({
  screenState,
  gameSessionId,
  targetScore,
  autoRecordReel,
  onHudUpdate,
  onOverComplete,
  onReelReady,
  onCanvasReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenStateRef = useRef<GameScreenState>(screenState);
  screenStateRef.current = screenState;

  const targetScoreRef = useRef<number>(targetScore);
  targetScoreRef.current = targetScore;

  const autoRecordReelRef = useRef<boolean>(autoRecordReel);
  autoRecordReelRef.current = autoRecordReel;

  const reelRecorderRef = useRef<ReelRecorder>(new ReelRecorder());

  const callbacksRef = useRef({ onHudUpdate, onOverComplete, onReelReady, onCanvasReady });
  callbacksRef.current = { onHudUpdate, onOverComplete, onReelReady, onCanvasReady };

  const initialLayoutRef = useRef<ReturnType<typeof generateArenaLayout> | null>(null);
  if (!initialLayoutRef.current) {
    initialLayoutRef.current = generateArenaLayout();
  }

  // Mutable simulation state held entirely in ref so React never re-renders at 60fps
  const simRef = useRef({
    score: 0,
    ballsLeft: TOTAL_BALLS,
    wicketsLost: 0,
    hitTopStumpsThisBall: false,
    currentBallIndex: 1,
    phase: 'IDLE' as BallPhase,
    phaseTimer: 0,
    flightTime: 0,
    deliveryProgress: 0,
    ball: {
      x: PITCH.deliveryStartX,
      y: PITCH.deliveryStartY,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      spinAngle: 0,
      trail: [],
    } as BallEntity,
    bars: initialLayoutRef.current.bars as ObstacleBar[],
    bumpers: initialLayoutRef.current.bumpers as RoundBumper[],
    zones: initialLayoutRef.current.zones as ScoringZone[],
    particles: createParticlePool(),
    callouts: [] as FloatingCallout[],
    nextCalloutId: 1,
    outcomes: [] as BallOutcome[],
    obstacleBounces: 0,
    wallBounces: 0,
    zonesUnlocked: false,
    // Aiming state
    isAiming: false,
    dragOrigin: null as Vec2 | null,
    dragCurrent: null as Vec2 | null,
    aimAngle: -Math.PI * 0.65,
    aimPower: 0.65,
    aimPreviewPoints: [] as Vec2[],
    usingKeyboardAim: false,
    // Juice timers
    hitstop: 0,
    shakeTime: 0,
    shakeMag: 0,
    batSwingTimer: 0,
    bowlerThrowTimer: 0,
    stumpsScattered: 0,
    bowlerStumpsScattered: 0,
    time: 0,
    targetBeatenThisOver: false,
    lastCalloutText: null as string | null,
    lastHudSig: '',
  });

  // Reset entire over with fresh randomized obstacle & zone layout on every new gameSessionId
  useEffect(() => {
    const s = simRef.current;
    const layout = generateArenaLayout();
    s.score = 0;
    s.ballsLeft = TOTAL_BALLS;
    s.wicketsLost = 0;
    s.hitTopStumpsThisBall = false;
    s.currentBallIndex = 1;
    s.outcomes = [];
    s.bars = layout.bars;
    s.bumpers = layout.bumpers;
    s.zones = layout.zones;
    s.callouts = [];
    for (const p of s.particles) p.active = false;
    s.lastCalloutText = null;
    s.targetBeatenThisOver = false;
    s.stumpsScattered = 0;
    s.bowlerStumpsScattered = 0;
    s.batSwingTimer = 0;
    s.hitstop = 0;
    s.shakeTime = 0;
    s.isAiming = false;
    s.dragOrigin = null;
    s.dragCurrent = null;
    s.usingKeyboardAim = false;
    s.aimAngle = -Math.PI * 0.68;
    s.aimPower = 0.65;

    if (screenStateRef.current === 'PLAYING') {
      startNextDelivery();
      reelRecorderRef.current.abort();
      if (autoRecordReelRef.current && ReelRecorder.isSupported() && canvasRef.current) {
        if (reelRecorderRef.current.start(null)) {
          reelRecorderRef.current.pushFrame(canvasRef.current, buildHudSnapshot(), null, true);
        }
      }
    } else {
      s.phase = 'IDLE';
      s.ball.x = PITCH.deliveryStartX;
      s.ball.y = PITCH.deliveryStartY;
      s.ball.vx = 0;
      s.ball.vy = 0;
      s.ball.trail = [];
    }
    emitHud(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameSessionId]);

  // Manage screen transitions (start recording on play, pause/resume recording)
  useEffect(() => {
    const s = simRef.current;
    if (screenState === 'PLAYING') {
      if (s.phase === 'IDLE') {
        startNextDelivery();
        emitHud(true);
        reelRecorderRef.current.abort();
        if (autoRecordReelRef.current && ReelRecorder.isSupported() && canvasRef.current) {
          if (reelRecorderRef.current.start(null)) {
            reelRecorderRef.current.pushFrame(canvasRef.current, buildHudSnapshot(), null, true);
          }
        }
      } else {
        reelRecorderRef.current.resume();
      }
    } else if (screenState === 'PAUSED') {
      reelRecorderRef.current.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenState]);

  // Sync manual Reel recording toggle during gameplay
  useEffect(() => {
    if (screenStateRef.current !== 'PLAYING') return;
    if (autoRecordReel) {
      if (!reelRecorderRef.current.isRecording() && ReelRecorder.isSupported() && canvasRef.current) {
        if (reelRecorderRef.current.start(null)) {
          reelRecorderRef.current.pushFrame(canvasRef.current, buildHudSnapshot(), null, true);
        }
      }
    } else if (reelRecorderRef.current.isRecording()) {
      reelRecorderRef.current.stop().then((reel) => {
        callbacksRef.current.onReelReady(reel);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRecordReel]);

  // Only register canvas element and abort recorder on true unmount
  useEffect(() => {
    callbacksRef.current.onCanvasReady?.(canvasRef.current);
    return () => {
      callbacksRef.current.onCanvasReady?.(null);
      reelRecorderRef.current.abort();
    };
  }, []);

  function startNextDelivery(): void {
    const s = simRef.current;
    s.phase = 'BOWLING_DELIVERY';
    s.phaseTimer = 0;
    s.flightTime = 0;
    s.deliveryProgress = 0;
    s.bowlerThrowTimer = 1;
    s.obstacleBounces = 0;
    s.wallBounces = 0;
    s.zonesUnlocked = false;
    s.hitTopStumpsThisBall = false;
    s.stumpsScattered = 0;
    s.bowlerStumpsScattered = 0;
    s.isAiming = false;
    s.dragOrigin = null;
    s.dragCurrent = null;
    s.ball.x = PITCH.deliveryStartX;
    s.ball.y = PITCH.deliveryStartY;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.trail = [];
    soundEngine.playBowl();
  }

  function spawnParticles(
    x: number,
    y: number,
    count: number,
    colors: string[],
    speedMin: number,
    speedMax: number,
    shape: Particle['shape'] = 'circle',
    maxLife = 0.55
  ): void {
    const pool = simRef.current.particles;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      const p = pool[i];
      if (!p.active) {
        const ang = Math.random() * Math.PI * 2;
        const sp = speedMin + Math.random() * (speedMax - speedMin);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(ang) * sp;
        p.vy = Math.sin(ang) * sp;
        p.size = shape === 'confetti' ? 5 + Math.random() * 4 : 2.8 + Math.random() * 3.5;
        p.color = colors[spawned % colors.length];
        p.alpha = 1;
        p.life = maxLife * (0.7 + Math.random() * 0.45);
        p.maxLife = p.life;
        p.shape = shape;
        p.rotation = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 14;
        spawned++;
      }
    }
  }

  function addCallout(x: number, y: number, text: string, color: string, subtext?: string, scale = 1): void {
    const s = simRef.current;
    s.callouts.push({
      id: s.nextCalloutId++,
      x: clamp(x, 110, ARENA_WIDTH - 110),
      y: clamp(y, 90, ARENA_HEIGHT - 90),
      text,
      subtext,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale,
    });
    s.lastCalloutText = text;
  }

  function refreshAimPreview(): void {
    const s = simRef.current;
    if (!s.isAiming || s.aimPower < 0.05) {
      s.aimPreviewPoints = [];
      return;
    }
    const speed = MIN_LAUNCH_SPEED + s.aimPower * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);
    const vx = Math.cos(s.aimAngle) * speed;
    const vy = Math.sin(s.aimAngle) * speed;
    s.aimPreviewPoints = computeAimPreview(
      { x: PITCH.hitOriginX, y: PITCH.hitOriginY },
      vx,
      vy,
      s.bars,
      s.bumpers,
      BALL_RADIUS
    );
  }

  function launchShot(): void {
    const s = simRef.current;
    if (s.phase !== 'AIMING') return;
    const power = clamp(s.aimPower, 0.08, 1);
    const speed = MIN_LAUNCH_SPEED + power * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);

    s.ball.x = PITCH.hitOriginX;
    s.ball.y = PITCH.hitOriginY;
    s.ball.vx = Math.cos(s.aimAngle) * speed;
    s.ball.vy = Math.sin(s.aimAngle) * speed;
    s.ball.trail = [];

    s.phase = 'IN_FLIGHT';
    s.phaseTimer = 0;
    s.flightTime = 0;
    s.isAiming = false;
    s.usingKeyboardAim = false;
    s.dragOrigin = null;
    s.dragCurrent = null;
    s.aimPreviewPoints = [];

    // Bat swing & juice
    s.batSwingTimer = 1;
    s.hitstop = 0.036;
    s.shakeTime = 0.16;
    s.shakeMag = 3 + power * 4.5;

    soundEngine.playBatHit(power);
    spawnParticles(
      PITCH.hitOriginX,
      PITCH.hitOriginY,
      14,
      ['#FEF08A', '#FFFFFF', '#FBBF24'],
      90,
      260,
      'spark',
      0.38
    );

    if (power > 0.84) {
      addCallout(PITCH.hitOriginX, PITCH.hitOriginY - 36, 'SMASH!', '#FBBF24', undefined, 0.92);
    }

    emitHud(true);
  }

  function buildHudSnapshot(): HudSnapshot {
    const s = simRef.current;
    const powerPct = s.isAiming ? Math.round(s.aimPower * 100) : 0;
    const livesLeft = Math.max(0, MAX_LIVES - s.wicketsLost);
    return {
      score: s.score,
      targetScore: targetScoreRef.current,
      ballsLeft: s.ballsLeft,
      livesLeft,
      isAllOut: s.wicketsLost >= MAX_LIVES,
      currentBallIndex: s.currentBallIndex,
      phase: s.phase,
      powerPct,
      isAiming: s.isAiming,
      obstacleBounces: s.obstacleBounces,
      zonesUnlocked: s.zonesUnlocked,
      outcomes: [...s.outcomes],
      lastCallout: s.lastCalloutText,
    };
  }

  function emitHud(force = false): void {
    const s = simRef.current;
    const powerPct = s.isAiming ? Math.round(s.aimPower * 100) : 0;
    const target = targetScoreRef.current;
    const sig = `${s.score}|${target}|${s.ballsLeft}|${s.wicketsLost}|${s.currentBallIndex}|${s.phase}|${powerPct}|${s.isAiming}|${s.obstacleBounces}|${s.zonesUnlocked}|${s.outcomes.length}`;
    if (!force && sig === s.lastHudSig) return;
    s.lastHudSig = sig;
    callbacksRef.current.onHudUpdate(buildHudSnapshot());
  }

  // Main 60fps simulation & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const heldKeys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (screenStateRef.current !== 'PLAYING') return;
      const key = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'a', 'd', 'w', 's'].includes(key)) {
        if (key === ' ') e.preventDefault();
        heldKeys.add(key);
        soundEngine.unlock();
      }
      if ((key === ' ' || key === 'enter') && !e.repeat) {
        const s = simRef.current;
        if (s.phase === 'AIMING') {
          if (!s.isAiming) {
            s.isAiming = true;
            s.usingKeyboardAim = true;
            refreshAimPreview();
          }
          launchShot();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      heldKeys.clear();
      const s = simRef.current;
      if (s.dragOrigin) {
        s.dragOrigin = null;
        s.dragCurrent = null;
        s.isAiming = false;
        s.aimPreviewPoints = [];
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(rawDt, 0.05);

      const s = simRef.current;
      s.time += dt;

      // Sync crisp HiDPI backing resolution if needed
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(ARENA_WIDTH * dpr);
      const targetH = Math.round(ARENA_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      if (screenStateRef.current === 'PLAYING') {
        // Decay visual juice
        if (s.batSwingTimer > 0) s.batSwingTimer = Math.max(0, s.batSwingTimer - dt * 5.2);
        if (s.bowlerThrowTimer > 0) s.bowlerThrowTimer = Math.max(0, s.bowlerThrowTimer - dt * 2.5);
        for (const bar of s.bars) {
          if (bar.flash > 0) bar.flash = Math.max(0, bar.flash - dt * 5);
        }
        for (const bumper of s.bumpers) {
          if (bumper.flash > 0) bumper.flash = Math.max(0, bumper.flash - dt * 4.5);
          if (bumper.pulseRadius > 0) {
            bumper.pulseRadius += dt * 165;
            if (bumper.pulseRadius > 44) bumper.pulseRadius = 0;
          }
        }
        for (const zone of s.zones) {
          if (zone.pulse > 0) zone.pulse = Math.max(0, zone.pulse - dt * 2.4);
        }

        // Update particles
        for (const p of s.particles) {
          if (!p.active) continue;
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.exp(-3.2 * dt);
          p.vy *= Math.exp(-3.2 * dt);
          p.rotation += p.vRot * dt;
          p.alpha = p.life / p.maxLife;
        }

        // Update callouts
        for (let i = s.callouts.length - 1; i >= 0; i--) {
          const c = s.callouts[i];
          c.life -= dt;
          c.y -= dt * 24;
          if (c.life <= 0) s.callouts.splice(i, 1);
        }

        // Camera shake decay
        if (s.shakeTime > 0) {
          s.shakeTime = Math.max(0, s.shakeTime - dt);
        }

        // Hitstop freeze
        if (s.hitstop > 0) {
          s.hitstop = Math.max(0, s.hitstop - dt);
        } else {
          // Phase logic
          if (s.phase === 'BOWLING_DELIVERY') {
            s.phaseTimer += dt;
            const dur = 0.46;
            const t = clamp(s.phaseTimer / dur, 0, 1);
            s.deliveryProgress = t;
            // Smooth quadratic arc up the pitch
            const inv = 1 - t;
            const midX = PITCH.centerX + 22;
            const midY = (PITCH.deliveryStartY + PITCH.hitOriginY) * 0.5;
            s.ball.x =
              inv * inv * PITCH.deliveryStartX +
              2 * inv * t * midX +
              t * t * PITCH.hitOriginX;
            s.ball.y =
              inv * inv * PITCH.deliveryStartY +
              2 * inv * t * midY +
              t * t * PITCH.hitOriginY;
            s.ball.spinAngle += dt * 18;

            if (t >= 1) {
              s.phase = 'AIMING';
              s.phaseTimer = 0;
              s.ball.x = PITCH.hitOriginX;
              s.ball.y = PITCH.hitOriginY;
              if (s.dragOrigin && s.dragCurrent) {
                s.isAiming = true;
                refreshAimPreview();
              }
            }
          } else if (s.phase === 'AIMING') {
            // Keyboard aiming support
            let kbChanged = false;
            if (heldKeys.has('arrowleft') || heldKeys.has('a')) {
              s.aimAngle -= dt * 2.5;
              kbChanged = true;
            }
            if (heldKeys.has('arrowright') || heldKeys.has('d')) {
              s.aimAngle += dt * 2.5;
              kbChanged = true;
            }
            if (heldKeys.has('arrowup') || heldKeys.has('w')) {
              s.aimPower = clamp(s.aimPower + dt * 0.85, 0.15, 1);
              kbChanged = true;
            }
            if (heldKeys.has('arrowdown') || heldKeys.has('s')) {
              s.aimPower = clamp(s.aimPower - dt * 0.85, 0.15, 1);
              kbChanged = true;
            }
            if (kbChanged) {
              s.isAiming = true;
              s.usingKeyboardAim = true;
              refreshAimPreview();
            }
          } else if (s.phase === 'IN_FLIGHT') {
            s.flightTime += dt;

            // Extra gentle damping after 5.5s so chaotic rebounds always resolve smoothly
            if (s.flightTime > 5.5) {
              s.ball.vx *= Math.exp(-1.5 * dt);
              s.ball.vy *= Math.exp(-1.5 * dt);
            }

            const events = stepBallPhysics(
              s.ball,
              dt,
              s.bars,
              s.bumpers,
              s.zones,
              s.zonesUnlocked
            );

            // Record trail point
            s.ball.trail.push({ x: s.ball.x, y: s.ball.y });
            if (s.ball.trail.length > 14) s.ball.trail.shift();

            // Handle obstacle hits
            if (events.hitBars.length > 0) {
              for (const bar of events.hitBars) {
                bar.flash = 1;
                s.obstacleBounces++;
              }
              if (!s.zonesUnlocked) {
                s.zonesUnlocked = true;
                addCallout(s.ball.x, s.ball.y - 24, 'ZONES ARMED!', '#A78BFA', 'Land in a zone to score', 0.88);
              } else if (s.obstacleBounces >= 2) {
                addCallout(s.ball.x, s.ball.y - 22, `BOUNCE x${s.obstacleBounces}`, '#E9D5FF', undefined, 0.82);
              }
              soundEngine.playBarBounce(s.obstacleBounces);
              spawnParticles(s.ball.x, s.ball.y, 10, ['#C084FC', '#FFFFFF', '#A855F7'], 70, 210, 'spark', 0.36);
              s.shakeTime = 0.1;
              s.shakeMag = 3.2;
            }

            if (events.hitBumpers.length > 0) {
              for (const bumper of events.hitBumpers) {
                bumper.flash = 1;
                bumper.pulseRadius = 2;
                s.obstacleBounces++;
              }
              if (!s.zonesUnlocked) {
                s.zonesUnlocked = true;
                addCallout(s.ball.x, s.ball.y - 24, 'ZONES ARMED!', '#FDE047', 'Land in a zone to score', 0.88);
              } else {
                addCallout(s.ball.x, s.ball.y - 24, `PINBALL x${s.obstacleBounces}!`, '#FDE047', undefined, 0.9);
              }
              soundEngine.playPinballBumper(s.obstacleBounces);
              spawnParticles(s.ball.x, s.ball.y, 14, ['#FBBF24', '#FEF08A', '#FFFFFF'], 90, 260, 'spark', 0.44);
              s.hitstop = 0.03;
              s.shakeTime = 0.14;
              s.shakeMag = 4.5;
            }

            if (events.hitTopStumps) {
              s.stumpsScattered = 1;
              soundEngine.playStumpsClatter();
              spawnParticles(PITCH.centerX, PITCH.batsmanStumpsY, 10, ['#FDE68A', '#D99B43', '#FB7185'], 65, 165, 'circle', 0.45);
              if (!s.hitTopStumpsThisBall) {
                s.hitTopStumpsThisBall = true;
                s.wicketsLost++;
                s.shakeTime = 0.2;
                s.shakeMag = 5;
                if (s.wicketsLost >= MAX_LIVES) {
                  // Second wicket ends the game immediately after a brief settle pause
                  s.ball.vx = 0;
                  s.ball.vy = 0;
                  s.phase = 'SETTLED';
                  s.phaseTimer = 0;
                  addCallout(
                    PITCH.centerX,
                    PITCH.batsmanStumpsY - 28,
                    'ALL OUT!',
                    '#FB7185',
                    'Hit stumps twice',
                    1.08
                  );
                  soundEngine.playScore(0);
                  s.outcomes.push({
                    ballNumber: s.currentBallIndex,
                    runs: 0,
                    obstacleBounces: s.obstacleBounces,
                    wallBounces: s.wallBounces,
                    zoneLabel: 'ALL OUT',
                  });
                  s.ballsLeft = Math.max(0, TOTAL_BALLS - s.outcomes.length);
                  emitHud(true);
                } else {
                  addCallout(
                    PITCH.centerX,
                    PITCH.batsmanStumpsY - 28,
                    'HIT WICKET!',
                    '#FB7185',
                    '1 life left',
                    0.96
                  );
                  emitHud(true);
                }
              }
            }

            if (events.hitBowlerStumps && s.phase === 'IN_FLIGHT') {
              s.bowlerStumpsScattered = 1;
              s.obstacleBounces++;
              if (!s.zonesUnlocked) s.zonesUnlocked = true;
              soundEngine.playStumpsClatter();
              addCallout(PITCH.centerX, PITCH.bowlerStumpsY - 26, 'STUMPS!', '#FCD34D', undefined, 0.82);
              spawnParticles(PITCH.centerX, PITCH.bowlerStumpsY, 8, ['#FDE68A', '#D99B43'], 60, 150, 'circle', 0.4);
            }

            if (events.hitWall && s.phase === 'IN_FLIGHT') {
              s.wallBounces++;
              soundEngine.playWallBounce();
              spawnParticles(s.ball.x, s.ball.y, 5, ['#FFFDF5', '#86EFAC'], 40, 110, 'circle', 0.25);
            }

            // Check if ball has come to rest
            const speed = Math.hypot(s.ball.vx, s.ball.vy);
            if (
              s.phase === 'IN_FLIGHT' &&
              ((speed <= SETTLE_SPEED_THRESHOLD && s.flightTime > 0.28) || s.flightTime > 9.5)
            ) {
              s.ball.vx = 0;
              s.ball.vy = 0;
              s.phase = 'SETTLED';
              s.phaseTimer = 0;

              const landedZone = s.zonesUnlocked
                ? findZoneAtPoint(s.ball.x, s.ball.y, s.zones, 4)
                : null;

              const runs = landedZone ? landedZone.runs : 0;
              const zoneLabel = landedZone
                ? runs === 6
                  ? 'MAXIMUM 6'
                  : runs === 4
                    ? 'FOUR!'
                    : `${runs} RUN${runs > 1 ? 'S' : ''}`
                : 'DOT BALL';

              if (landedZone) {
                landedZone.pulse = 1;
                s.score += runs;
                const calloutColor =
                  runs === 6
                    ? '#DDD6FE'
                    : runs === 4
                      ? '#93C5FD'
                      : runs === 3
                        ? '#FDE047'
                        : '#86EFAC';
                const label =
                  runs === 6
                    ? '+6 SIX!'
                    : runs === 4
                      ? '+4 FOUR!'
                      : `+${runs} RUN${runs > 1 ? 'S' : ''}`;
                addCallout(
                  landedZone.x,
                  landedZone.shape === 'semicircle' ? landedZone.y - 36 : landedZone.y - 10,
                  label,
                  calloutColor,
                  `${s.obstacleBounces} obstacle bounce${s.obstacleBounces === 1 ? '' : 's'}`,
                  runs >= 4 ? 1.15 : 1.0
                );

                if (!s.targetBeatenThisOver && s.score >= targetScoreRef.current) {
                  s.targetBeatenThisOver = true;
                  addCallout(
                    ARENA_WIDTH * 0.5,
                    200,
                    'TARGET BEATEN!',
                    '#34D399',
                    `Scored ${s.score} vs ${targetScoreRef.current}`,
                    1.1
                  );
                  spawnParticles(
                    ARENA_WIDTH * 0.5,
                    220,
                    28,
                    ['#34D399', '#FBBF24', '#FFFFFF', '#60A5FA'],
                    100,
                    280,
                    'confetti',
                    0.85
                  );
                }

                if (runs >= 4) {
                  spawnParticles(
                    landedZone.x,
                    landedZone.y,
                    runs === 6 ? 34 : 22,
                    ['#FBBF24', '#A78BFA', '#60A5FA', '#34D399', '#F87171'],
                    110,
                    320,
                    'confetti',
                    0.85
                  );
                  s.shakeTime = 0.22;
                  s.shakeMag = runs === 6 ? 7 : 4.5;
                } else {
                  spawnParticles(landedZone.x, landedZone.y, 12, ['#FFFFFF', '#86EFAC'], 70, 180, 'spark', 0.5);
                }
              } else {
                addCallout(
                  s.ball.x,
                  s.ball.y - 24,
                  'DOT BALL',
                  '#E2E8F0',
                  s.zonesUnlocked ? 'Stopped outside scoring zones' : 'No obstacle bounce',
                  0.9
                );
              }

              soundEngine.playScore(runs);

              s.outcomes.push({
                ballNumber: s.currentBallIndex,
                runs,
                obstacleBounces: s.obstacleBounces,
                wallBounces: s.wallBounces,
                zoneLabel,
              });
              s.ballsLeft = Math.max(0, TOTAL_BALLS - s.outcomes.length);
            }
          } else if (s.phase === 'SETTLED') {
            s.phaseTimer += dt;
            if (s.phaseTimer >= 1.2) {
              const isAllOut = s.wicketsLost >= MAX_LIVES;
              const didWin = !isAllOut && s.score >= targetScoreRef.current;
              if (s.ballsLeft <= 0 || didWin || isAllOut) {
                s.phase = 'IDLE';
                if (didWin) {
                  soundEngine.playOverComplete();
                } else {
                  soundEngine.playOverLost();
                }
                const willFinalizeReel = reelRecorderRef.current.isRecording();
                if (willFinalizeReel) {
                  const snap = buildHudSnapshot();
                  const finalVerdict: ReelVerdict = {
                    totalScore: s.score,
                    targetScore: targetScoreRef.current,
                    didWin,
                    isAllOut,
                  };
                  reelRecorderRef.current.pushFrame(canvas, snap, finalVerdict, true);
                  reelRecorderRef.current.stop().then((reel) => {
                    callbacksRef.current.onReelReady(reel);
                  });
                } else {
                  callbacksRef.current.onReelReady(null);
                }
                emitHud(true);
                callbacksRef.current.onOverComplete(
                  [...s.outcomes],
                  s.score,
                  willFinalizeReel,
                  isAllOut
                );
              } else {
                s.currentBallIndex++;
                shiftObstaclesForNextBall(s.bars, s.bumpers, s.zones);
                startNextDelivery();
              }
            }
          }
        }
      }

      emitHud(false);

      // Render frame
      ctx.save();
      ctx.scale(dpr, dpr);

      let shakeX = 0;
      let shakeY = 0;
      if (s.shakeTime > 0 && screenStateRef.current === 'PLAYING') {
        const mag = s.shakeMag * (s.shakeTime / 0.2);
        shakeX = (Math.random() - 0.5) * 2 * mag;
        shakeY = (Math.random() - 0.5) * 2 * mag;
      }

      const renderState: RenderState = {
        ball: s.ball,
        bars: s.bars,
        bumpers: s.bumpers,
        zones: s.zones,
        particles: s.particles,
        callouts: s.callouts,
        phase: s.phase,
        zonesUnlocked: s.zonesUnlocked,
        isAiming: s.isAiming,
        aimAngle: s.aimAngle,
        aimPower: s.aimPower,
        aimPreviewPoints: s.aimPreviewPoints,
        dragOrigin: s.dragOrigin,
        dragCurrent: s.dragCurrent,
        batSwingTimer: s.batSwingTimer,
        bowlerThrowTimer: s.bowlerThrowTimer,
        stumpsScattered: s.stumpsScattered,
        bowlerStumpsScattered: s.bowlerStumpsScattered,
        time: s.time,
        shakeX,
        shakeY,
        deliveryProgress: s.deliveryProgress,
      };

      renderArena(ctx, renderState);
      ctx.restore();

      // Push 9:16 Reel composite frame when actively recording
      if (reelRecorderRef.current.isRecording() && screenStateRef.current === 'PLAYING') {
        const snap = buildHudSnapshot();
        const isAllOut = s.wicketsLost >= MAX_LIVES;
        const didWin = !isAllOut && s.score >= targetScoreRef.current;
        const showVerdict =
          s.phase === 'SETTLED' &&
          (s.ballsLeft <= 0 || didWin || isAllOut) &&
          s.phaseTimer >= 0.25
            ? {
                totalScore: s.score,
                targetScore: targetScoreRef.current,
                didWin,
                isAllOut,
              }
            : null;
        reelRecorderRef.current.pushFrame(canvas, snap, showVerdict);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const toArenaCoords = (clientX: number, clientY: number): Vec2 => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: PITCH.hitOriginX, y: PITCH.hitOriginY };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * ARENA_WIDTH,
      y: ((clientY - rect.top) / rect.height) * ARENA_HEIGHT,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenStateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (s.phase !== 'AIMING' && s.phase !== 'BOWLING_DELIVERY') return;

    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toArenaCoords(e.clientX, e.clientY);
    s.dragOrigin = pt;
    s.dragCurrent = pt;
    s.usingKeyboardAim = false;
    s.isAiming = true;
    s.aimPower = 0;
    s.aimPreviewPoints = [];
    emitHud(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.dragOrigin || screenStateRef.current !== 'PLAYING') return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    s.dragCurrent = pt;

    const dx = s.dragOrigin.x - pt.x;
    const dy = s.dragOrigin.y - pt.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 8) {
      s.aimAngle = Math.atan2(dy, dx);
      s.aimPower = clamp((dist - 8) / 145, 0, 1);
      s.isAiming = true;
      if (s.phase === 'AIMING') {
        refreshAimPreview();
      }
    } else {
      s.aimPower = 0;
      s.aimPreviewPoints = [];
    }
    emitHud(false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.dragOrigin) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors on detached pointers
    }

    if (s.phase === 'AIMING' && s.aimPower >= 0.08 && screenStateRef.current === 'PLAYING') {
      launchShot();
    } else {
      s.isAiming = false;
      s.dragOrigin = null;
      s.dragCurrent = null;
      s.aimPower = 0;
      s.aimPreviewPoints = [];
      emitHud(true);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="block w-full h-full touch-none cursor-crosshair rounded-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.55)]"
      aria-label="Cricket Chaos playable arena"
    />
  );
};
