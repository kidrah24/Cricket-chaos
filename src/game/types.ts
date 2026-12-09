export type GameScreenState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type BallPhase =
  | 'IDLE'
  | 'BOWLING_DELIVERY'
  | 'AIMING'
  | 'IN_FLIGHT'
  | 'SETTLED';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ObstacleBar {
  id: string;
  x: number;
  y: number;
  length: number;
  thickness: number;
  angle: number; // radians
  restitution: number;
  flash: number; // 0..1 visual hit flash
}

export interface RoundBumper {
  id: string;
  x: number;
  y: number;
  radius: number;
  kickSpeed: number;
  flash: number; // 0..1 visual hit flash
  pulseRadius: number;
}

export type ScoringZoneShape = 'ellipse' | 'rect' | 'semicircle';

export interface ScoringZone {
  id: string;
  runs: 1 | 2 | 3 | 4 | 6;
  shape: ScoringZoneShape;
  x: number;
  y: number;
  rx: number; // half-width (or radius x)
  ry: number; // half-height (or radius y)
  cornerRadius?: number;
  fillColor: string;
  glowColor: string;
  pulse: number; // 0..1 celebration pulse
}

export interface BallEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spinAngle: number;
  trail: Vec2[];
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'spark' | 'confetti';
  rotation: number;
  vRot: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface BallOutcome {
  ballNumber: number; // 1..6
  runs: number;
  obstacleBounces: number;
  wallBounces: number;
  zoneLabel: string;
}

export interface HudSnapshot {
  score: number;
  targetScore: number;
  ballsLeft: number; // 6 down to 0
  livesLeft: number; // 2 down to 0
  isAllOut: boolean;
  currentBallIndex: number; // 1..6
  phase: BallPhase;
  powerPct: number; // 0..100
  isAiming: boolean;
  obstacleBounces: number;
  zonesUnlocked: boolean;
  outcomes: BallOutcome[];
  lastCallout: string | null;
}
