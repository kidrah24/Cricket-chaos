import { ObstacleBar, RoundBumper, ScoringZone, ScoringZoneShape } from './types';

export const ARENA_WIDTH = 600;
export const ARENA_HEIGHT = 880;

// Rounded-rectangle playable boundary inside the grass ground
export const BOUNDARY = {
  left: 26,
  right: 574,
  top: 28,
  bottom: 852,
  cornerRadius: 92,
};

// Central vertical cricket pitch
export const PITCH = {
  x: 244,
  y: 258,
  width: 112,
  height: 378,
  centerX: 300,
  batsmanStumpsY: 264,
  batsmanX: 300,
  batsmanY: 296,
  hitOriginX: 300,
  hitOriginY: 318,
  bowlerStumpsY: 628,
  bowlerX: 300,
  bowlerY: 694,
  deliveryStartX: 300,
  deliveryStartY: 632,
};

export const BALL_RADIUS = 10;

// Visual tufts of grass scattered symmetrically-ish across the turf
export const GRASS_TUFTS: Array<{ x: number; y: number; scale: number }> = [
  { x: 174, y: 102, scale: 1 },
  { x: 382, y: 128, scale: 0.9 },
  { x: 88, y: 248, scale: 1.05 },
  { x: 522, y: 268, scale: 0.95 },
  { x: 204, y: 376, scale: 0.9 },
  { x: 396, y: 366, scale: 1 },
  { x: 158, y: 512, scale: 1.05 },
  { x: 404, y: 504, scale: 0.9 },
  { x: 186, y: 616, scale: 0.95 },
  { x: 416, y: 636, scale: 1 },
  { x: 74, y: 742, scale: 1.1 },
  { x: 488, y: 794, scale: 0.95 },
  { x: 222, y: 752, scale: 0.85 },
  { x: 374, y: 744, scale: 0.9 },
];

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getZoneStyle(runs: 1 | 2 | 3 | 4 | 6): { fillColor: string; glowColor: string } {
  switch (runs) {
    case 6:
      return { fillColor: '#7C3AED', glowColor: '#C4B5FD' };
    case 4:
      return { fillColor: '#2563EB', glowColor: '#93C5FD' };
    case 3:
      return { fillColor: '#F59E0B', glowColor: '#FDE68A' };
    case 2:
      return { fillColor: '#2E8B3C', glowColor: '#86EFAC' };
    case 1:
    default:
      return { fillColor: '#E5482B', glowColor: '#FCA5A5' };
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 0.0001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

function getBarEndpoints(bar: Pick<ObstacleBar, 'x' | 'y' | 'length' | 'angle'>): {
  ax: number;
  ay: number;
  bx: number;
  by: number;
} {
  const half = bar.length * 0.5;
  const dx = Math.cos(bar.angle) * half;
  const dy = Math.sin(bar.angle) * half;
  return {
    ax: bar.x - dx,
    ay: bar.y - dy,
    bx: bar.x + dx,
    by: bar.y + dy,
  };
}

function isPointInsidePitchExclusion(x: number, y: number, pad: number): boolean {
  // Keep central pitch + stumps + batsman + bowler clear
  const minX = PITCH.x - 8 - pad;
  const maxX = PITCH.x + PITCH.width + 8 + pad;
  const minY = PITCH.batsmanStumpsY - 24 - pad;
  const maxY = PITCH.bowlerY + 26 + pad;
  return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

function isPointWellInsideBoundary(x: number, y: number, pad: number): boolean {
  if (
    x < BOUNDARY.left + pad ||
    x > BOUNDARY.right - pad ||
    y < BOUNDARY.top + pad ||
    y > BOUNDARY.bottom - pad
  ) {
    return false;
  }
  const cr = BOUNDARY.cornerRadius;
  const leftCX = BOUNDARY.left + cr;
  const rightCX = BOUNDARY.right - cr;
  const topCY = BOUNDARY.top + cr;
  const bottomCY = BOUNDARY.bottom - cr;

  let cx: number | null = null;
  let cy: number | null = null;
  if (x < leftCX && y < topCY) {
    cx = leftCX;
    cy = topCY;
  } else if (x > rightCX && y < topCY) {
    cx = rightCX;
    cy = topCY;
  } else if (x < leftCX && y > bottomCY) {
    cx = leftCX;
    cy = bottomCY;
  } else if (x > rightCX && y > bottomCY) {
    cx = rightCX;
    cy = bottomCY;
  }
  if (cx !== null && cy !== null) {
    return Math.hypot(x - cx, y - cy) <= cr - pad;
  }
  return true;
}

function isPointNearZone(x: number, y: number, zone: ScoringZone, pad: number): boolean {
  if (zone.shape === 'ellipse') {
    const dx = (x - zone.x) / (zone.rx + pad);
    const dy = (y - zone.y) / (zone.ry + pad);
    return dx * dx + dy * dy <= 1;
  }
  if (zone.shape === 'semicircle') {
    if (y > zone.y + pad) return false;
    const dx = (x - zone.x) / (zone.rx + pad);
    const dy = (y - zone.y) / (zone.ry + pad);
    return dx * dx + dy * dy <= 1;
  }
  const dx = Math.abs(x - zone.x);
  const dy = Math.abs(y - zone.y);
  return dx <= zone.rx + pad && dy <= zone.ry + pad;
}

function isClearOfZones(x: number, y: number, obsRadius: number, zones: ScoringZone[], minGap = 16): boolean {
  const pad = obsRadius + minGap;
  for (const z of zones) {
    if (isPointNearZone(x, y, z, pad)) {
      return false;
    }
  }
  return true;
}

function isBarClear(
  candidate: ObstacleBar,
  bars: ObstacleBar[],
  bumpers: RoundBumper[],
  zones: ScoringZone[]
): boolean {
  const { ax, ay, bx, by } = getBarEndpoints(candidate);
  const halfT = candidate.thickness * 0.5;
  const samples = [
    { x: ax, y: ay },
    { x: (ax + candidate.x) * 0.5, y: (ay + candidate.y) * 0.5 },
    { x: candidate.x, y: candidate.y },
    { x: (bx + candidate.x) * 0.5, y: (by + candidate.y) * 0.5 },
    { x: bx, y: by },
  ];

  for (const pt of samples) {
    if (!isPointWellInsideBoundary(pt.x, pt.y, halfT + 18)) return false;
    if (isPointInsidePitchExclusion(pt.x, pt.y, halfT + 8)) return false;
    if (!isClearOfZones(pt.x, pt.y, halfT, zones, 16)) return false;
  }

  for (const other of bars) {
    const o = getBarEndpoints(other);
    const minDist = Math.min(
      pointToSegmentDist(ax, ay, o.ax, o.ay, o.bx, o.by),
      pointToSegmentDist(bx, by, o.ax, o.ay, o.bx, o.by),
      pointToSegmentDist(candidate.x, candidate.y, o.ax, o.ay, o.bx, o.by),
      pointToSegmentDist(o.ax, o.ay, ax, ay, bx, by),
      pointToSegmentDist(o.bx, o.by, ax, ay, bx, by)
    );
    if (minDist < halfT + other.thickness * 0.5 + 38) {
      return false;
    }
  }

  for (const b of bumpers) {
    const dist = pointToSegmentDist(b.x, b.y, ax, ay, bx, by);
    if (dist < b.radius + halfT + 32) return false;
  }

  return true;
}

function isBumperClear(
  candidate: RoundBumper,
  bars: ObstacleBar[],
  bumpers: RoundBumper[],
  zones: ScoringZone[]
): boolean {
  if (!isPointWellInsideBoundary(candidate.x, candidate.y, candidate.radius + 18)) return false;
  if (isPointInsidePitchExclusion(candidate.x, candidate.y, candidate.radius + 8)) return false;
  if (!isClearOfZones(candidate.x, candidate.y, candidate.radius, zones, 16)) return false;

  for (const bar of bars) {
    const { ax, ay, bx, by } = getBarEndpoints(bar);
    const dist = pointToSegmentDist(candidate.x, candidate.y, ax, ay, bx, by);
    if (dist < candidate.radius + bar.thickness * 0.5 + 32) return false;
  }

  for (const other of bumpers) {
    if (Math.hypot(candidate.x - other.x, candidate.y - other.y) < candidate.radius + other.radius + 38) {
      return false;
    }
  }

  return true;
}

export interface GeneratedArena {
  bars: ObstacleBar[];
  bumpers: RoundBumper[];
  zones: ScoringZone[];
}

export function generateArenaLayout(): GeneratedArena {
  // 1. Randomize scoring zone positions & run assignments across 12 outfield pockets
  const zoneTemplates: Array<{
    id: string;
    x: number;
    y: number;
    jitterX: number;
    jitterY: number;
    rx: number;
    ry: number;
    shape: ScoringZoneShape;
  }> = [
    { id: 'zone-top-c', x: 300, y: 94, jitterX: 28, jitterY: 8, rx: 44, ry: 28, shape: 'ellipse' },
    { id: 'zone-top-l', x: 100, y: 134, jitterX: 16, jitterY: 16, rx: 40, ry: 28, shape: 'ellipse' },
    { id: 'zone-top-r', x: 500, y: 134, jitterX: 16, jitterY: 16, rx: 40, ry: 27, shape: 'rect' },
    { id: 'zone-up-l', x: 76, y: 272, jitterX: 10, jitterY: 28, rx: 34, ry: 25, shape: 'rect' },
    { id: 'zone-up-r', x: 522, y: 272, jitterX: 10, jitterY: 28, rx: 35, ry: 26, shape: 'ellipse' },
    { id: 'zone-mid-l', x: 82, y: 424, jitterX: 12, jitterY: 28, rx: 36, ry: 26, shape: 'ellipse' },
    { id: 'zone-mid-r', x: 518, y: 424, jitterX: 12, jitterY: 28, rx: 36, ry: 26, shape: 'rect' },
    { id: 'zone-low-l', x: 80, y: 572, jitterX: 12, jitterY: 26, rx: 34, ry: 28, shape: 'ellipse' },
    { id: 'zone-low-r', x: 520, y: 572, jitterX: 12, jitterY: 26, rx: 36, ry: 27, shape: 'ellipse' },
    { id: 'zone-bot-l', x: 112, y: 752, jitterX: 18, jitterY: 14, rx: 40, ry: 27, shape: 'rect' },
    { id: 'zone-bot-r', x: 488, y: 748, jitterX: 18, jitterY: 14, rx: 40, ry: 28, shape: 'ellipse' },
  ];

  const runPool: Array<1 | 2 | 3 | 4 | 6> = shuffleArray([6, 6, 4, 4, 3, 3, 2, 2, 2, 1, 1]);

  const zones: ScoringZone[] = zoneTemplates.map((tpl, idx) => {
    const runs = runPool[idx];
    const style = getZoneStyle(runs);
    return {
      id: tpl.id,
      runs,
      shape: tpl.shape,
      x: tpl.x + randRange(-tpl.jitterX, tpl.jitterX),
      y: tpl.y + randRange(-tpl.jitterY, tpl.jitterY),
      rx: tpl.rx,
      ry: tpl.ry,
      cornerRadius: tpl.shape === 'rect' ? 16 : undefined,
      fillColor: style.fillColor,
      glowColor: style.glowColor,
      pulse: 0,
    };
  });

  const botRuns: Array<1 | 2 | 3> = [2, 3, 2, 1];
  const chosenBotRun = botRuns[Math.floor(Math.random() * botRuns.length)];
  const botStyle = getZoneStyle(chosenBotRun);
  zones.push({
    id: 'zone-bot-c',
    runs: chosenBotRun,
    shape: 'semicircle',
    x: 300 + randRange(-20, 20),
    y: 850,
    rx: 64,
    ry: 38,
    fillColor: botStyle.fillColor,
    glowColor: botStyle.glowColor,
    pulse: 0,
  });

  // 2. Place 7 angled purple bars across broad, distinct outfield regions
  const barRegions: Array<{
    id: string;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }> = [
    { id: 'bar-1', minX: 120, maxX: 235, minY: 145, maxY: 255 },
    { id: 'bar-2', minX: 365, maxX: 480, minY: 145, maxY: 255 },
    { id: 'bar-3', minX: 115, maxX: 225, minY: 280, maxY: 430 },
    { id: 'bar-4', minX: 375, maxX: 485, minY: 280, maxY: 430 },
    { id: 'bar-5', minX: 115, maxX: 225, minY: 455, maxY: 615 },
    { id: 'bar-6', minX: 375, maxX: 485, minY: 455, maxY: 615 },
    { id: 'bar-7', minX: 140, maxX: 460, minY: 635, maxY: 790 },
  ];

  const bars: ObstacleBar[] = [];
  const bumpers: RoundBumper[] = [];

  for (const region of shuffleArray(barRegions)) {
    let placed: ObstacleBar | null = null;
    for (let attempt = 0; attempt < 220; attempt++) {
      const length = randRange(70, 98);
      const sign = Math.random() < 0.5 ? -1 : 1;
      const angle = sign * randRange(0.32, 1.05);
      const candidate: ObstacleBar = {
        id: region.id,
        x: randRange(region.minX, region.maxX),
        y: randRange(region.minY, region.maxY),
        length,
        thickness: 22,
        angle,
        restitution: 0.93,
        flash: 0,
      };
      if (isBarClear(candidate, bars, bumpers, zones)) {
        placed = candidate;
        break;
      }
    }

    // Secondary full-arena search if its assigned region was unusually crowded
    if (!placed) {
      for (let attempt = 0; attempt < 240; attempt++) {
        const length = randRange(66, 86);
        const sign = Math.random() < 0.5 ? -1 : 1;
        const candidate: ObstacleBar = {
          id: region.id,
          x: randRange(80, ARENA_WIDTH - 80),
          y: randRange(125, ARENA_HEIGHT - 110),
          length,
          thickness: 22,
          angle: sign * randRange(0.32, 1.05),
          restitution: 0.93,
          flash: 0,
        };
        if (isBarClear(candidate, bars, bumpers, zones)) {
          placed = candidate;
          break;
        }
      }
    }

    if (placed) {
      bars.push(placed);
    }
  }

  // 3. Place 5 orange circular pinball bumpers across varied outfield regions
  const bumperRegions: Array<{
    id: string;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }> = [
    { id: 'bumper-1', minX: 165, maxX: 255, minY: 110, maxY: 205 },
    { id: 'bumper-2', minX: 345, maxX: 435, minY: 110, maxY: 205 },
    { id: 'bumper-3', minX: 115, maxX: 225, minY: 250, maxY: 500 },
    { id: 'bumper-4', minX: 375, maxX: 485, minY: 250, maxY: 500 },
    { id: 'bumper-5', minX: 130, maxX: 470, minY: 540, maxY: 785 },
  ];

  for (const region of shuffleArray(bumperRegions)) {
    let placed: RoundBumper | null = null;
    for (let attempt = 0; attempt < 220; attempt++) {
      const candidate: RoundBumper = {
        id: region.id,
        x: randRange(region.minX, region.maxX),
        y: randRange(region.minY, region.maxY),
        radius: Math.round(randRange(19, 24)),
        kickSpeed: Math.round(randRange(225, 255)),
        flash: 0,
        pulseRadius: 0,
      };
      if (isBumperClear(candidate, bars, bumpers, zones)) {
        placed = candidate;
        break;
      }
    }

    if (!placed) {
      for (let attempt = 0; attempt < 240; attempt++) {
        const candidate: RoundBumper = {
          id: region.id,
          x: randRange(75, ARENA_WIDTH - 75),
          y: randRange(115, ARENA_HEIGHT - 105),
          radius: 20,
          kickSpeed: 235,
          flash: 0,
          pulseRadius: 0,
        };
        if (isBumperClear(candidate, bars, bumpers, zones)) {
          placed = candidate;
          break;
        }
      }
    }

    if (placed) {
      bumpers.push(placed);
    }
  }

  return { bars, bumpers, zones };
}

/**
 * Re-orients obstacle bars and slightly shifts bumpers between balls so players
 * cannot repeat the exact same shot over and over.
 */
export function shiftObstaclesForNextBall(
  bars: ObstacleBar[],
  bumpers: RoundBumper[],
  zones: ScoringZone[]
): void {
  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const otherBars = bars.filter((_, idx) => idx !== i);
    const prevAngle = bar.angle;
    const prevSign = prevAngle >= 0 ? 1 : -1;

    let updated: ObstacleBar | null = null;
    for (let attempt = 0; attempt < 90; attempt++) {
      // Strongly prefer flipping direction or rotating significantly (>= 28 deg)
      const sign = attempt < 45 ? -prevSign : Math.random() < 0.5 ? -1 : 1;
      const newAngle = sign * randRange(0.3, 1.15);
      if (Math.abs(newAngle - prevAngle) < 0.48 && attempt < 70) {
        continue;
      }
      const jitter = attempt < 30 ? 0 : 18;
      const candidate: ObstacleBar = {
        ...bar,
        x: bar.x + randRange(-jitter, jitter),
        y: bar.y + randRange(-jitter, jitter),
        angle: newAngle,
        flash: 0.55,
      };
      if (isBarClear(candidate, otherBars, bumpers, zones)) {
        updated = candidate;
        break;
      }
    }

    if (updated) {
      bars[i] = updated;
    }
  }

  for (let i = 0; i < bumpers.length; i++) {
    const bumper = bumpers[i];
    const otherBumpers = bumpers.filter((_, idx) => idx !== i);
    for (let attempt = 0; attempt < 45; attempt++) {
      const candidate: RoundBumper = {
        ...bumper,
        x: bumper.x + randRange(-26, 26),
        y: bumper.y + randRange(-26, 26),
        kickSpeed: Math.round(randRange(215, 265)),
        flash: 0.45,
      };
      if (isBumperClear(candidate, bars, otherBumpers, zones)) {
        bumpers[i] = candidate;
        break;
      }
    }
  }
}
