import { BOUNDARY, PITCH } from './arenaLayout';
import {
  BallEntity,
  ObstacleBar,
  RoundBumper,
  ScoringZone,
  Vec2,
} from './types';

export interface CollisionEvents {
  hitBars: ObstacleBar[];
  hitBumpers: RoundBumper[];
  hitWall: boolean;
  hitTopStumps: boolean;
  hitBowlerStumps: boolean;
}

const MAX_BALL_SPEED = 1360;
const TURF_DAMPING = 0.62; // livelier roll across the busy field
const LINEAR_DRAG = 38; // px/s^2 gentle grass resistance
export const SETTLE_SPEED_THRESHOLD = 26;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function isPointInZone(x: number, y: number, zone: ScoringZone, pad = 0): boolean {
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
  // Rounded rectangle
  const dx = Math.abs(x - zone.x);
  const dy = Math.abs(y - zone.y);
  const hx = zone.rx + pad;
  const hy = zone.ry + pad;
  if (dx > hx || dy > hy) return false;
  const r = Math.min(zone.cornerRadius ?? 12, hx, hy);
  const cx = hx - r;
  const cy = hy - r;
  if (dx <= cx || dy <= cy) return true;
  const ex = dx - cx;
  const ey = dy - cy;
  return ex * ex + ey * ey <= r * r;
}

export function findZoneAtPoint(x: number, y: number, zones: ScoringZone[], pad = 0): ScoringZone | null {
  for (const zone of zones) {
    if (isPointInZone(x, y, zone, pad)) {
      return zone;
    }
  }
  return null;
}

function clampSpeed(ball: BallEntity): void {
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > MAX_BALL_SPEED) {
    const s = MAX_BALL_SPEED / sp;
    ball.vx *= s;
    ball.vy *= s;
  }
}

/**
 * Resolves circle vs rounded-rectangle inner boundary.
 */
function collideRoundedBoundary(ball: BallEntity): boolean {
  const r = ball.radius;
  const minX = BOUNDARY.left + r;
  const maxX = BOUNDARY.right - r;
  const minY = BOUNDARY.top + r;
  const maxY = BOUNDARY.bottom - r;
  const cr = BOUNDARY.cornerRadius - r;
  const restitution = 0.84;

  let hit = false;

  // Check if in corner region
  const leftCornerX = BOUNDARY.left + BOUNDARY.cornerRadius;
  const rightCornerX = BOUNDARY.right - BOUNDARY.cornerRadius;
  const topCornerY = BOUNDARY.top + BOUNDARY.cornerRadius;
  const bottomCornerY = BOUNDARY.bottom - BOUNDARY.cornerRadius;

  let cx: number | null = null;
  let cy: number | null = null;

  if (ball.x < leftCornerX && ball.y < topCornerY) {
    cx = leftCornerX;
    cy = topCornerY;
  } else if (ball.x > rightCornerX && ball.y < topCornerY) {
    cx = rightCornerX;
    cy = topCornerY;
  } else if (ball.x < leftCornerX && ball.y > bottomCornerY) {
    cx = leftCornerX;
    cy = bottomCornerY;
  } else if (ball.x > rightCornerX && ball.y > bottomCornerY) {
    cx = rightCornerX;
    cy = bottomCornerY;
  }

  if (cx !== null && cy !== null) {
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > cr && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = cx + nx * cr;
      ball.y = cy + ny * cr;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn > 0) {
        ball.vx -= (1 + restitution) * vn * nx;
        ball.vy -= (1 + restitution) * vn * ny;
        hit = true;
      }
    }
    return hit;
  }

  if (ball.x < minX) {
    ball.x = minX;
    if (ball.vx < 0) {
      ball.vx = -ball.vx * restitution;
      hit = true;
    }
  } else if (ball.x > maxX) {
    ball.x = maxX;
    if (ball.vx > 0) {
      ball.vx = -ball.vx * restitution;
      hit = true;
    }
  }

  if (ball.y < minY) {
    ball.y = minY;
    if (ball.vy < 0) {
      ball.vy = -ball.vy * restitution;
      hit = true;
    }
  } else if (ball.y > maxY) {
    ball.y = maxY;
    if (ball.vy > 0) {
      ball.vy = -ball.vy * restitution;
      hit = true;
    }
  }

  return hit;
}

/**
 * Resolves circle vs oriented rounded-end bar (OBB).
 */
function collideObstacleBar(ball: BallEntity, bar: ObstacleBar): boolean {
  const cos = Math.cos(-bar.angle);
  const sin = Math.sin(-bar.angle);
  const dx = ball.x - bar.x;
  const dy = ball.y - bar.y;

  // Transform ball center into bar's local space
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const halfL = bar.length * 0.5;
  const halfT = bar.thickness * 0.5;

  const closestX = clamp(lx, -halfL, halfL);
  const closestY = clamp(ly, -halfT, halfT);

  const distX = lx - closestX;
  const distY = ly - closestY;
  const distSq = distX * distX + distY * distY;

  if (distSq >= ball.radius * ball.radius) {
    return false;
  }

  let lnx = 0;
  let lny = 0;
  let penetration = 0;

  if (distSq > 0.00001) {
    const dist = Math.sqrt(distSq);
    lnx = distX / dist;
    lny = distY / dist;
    penetration = ball.radius - dist;
  } else {
    // Center is inside bar box; push out along shallowest axis
    const penX = halfL - Math.abs(lx);
    const penY = halfT - Math.abs(ly);
    if (penX < penY) {
      lnx = lx >= 0 ? 1 : -1;
      lny = 0;
      penetration = penX + ball.radius;
    } else {
      lnx = 0;
      lny = ly >= 0 ? 1 : -1;
      penetration = penY + ball.radius;
    }
  }

  // Rotate local normal back to world space
  const wCos = Math.cos(bar.angle);
  const wSin = Math.sin(bar.angle);
  const nx = lnx * wCos - lny * wSin;
  const ny = lnx * wSin + lny * wCos;

  ball.x += nx * (penetration + 0.5);
  ball.y += ny * (penetration + 0.5);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + bar.restitution) * vn * nx;
    ball.vy -= (1 + bar.restitution) * vn * ny;
    // Slight arcade energy preservation on angled bars
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 280) {
      ball.vx += nx * 45;
      ball.vy += ny * 45;
    }
    clampSpeed(ball);
    return true;
  }
  return false;
}

/**
 * Resolves circle vs round pinball bumper with spring kick impulse.
 */
function collideRoundBumper(ball: BallEntity, bumper: RoundBumper): boolean {
  const dx = ball.x - bumper.x;
  const dy = ball.y - bumper.y;
  const minDist = ball.radius + bumper.radius;
  const distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist) {
    return false;
  }

  const dist = Math.max(Math.sqrt(distSq), 0.001);
  const nx = dx / dist;
  const ny = dy / dist;

  ball.x = bumper.x + nx * (minDist + 0.6);
  ball.y = bumper.y + ny * (minDist + 0.6);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.95 * vn * nx;
    ball.vy -= 1.95 * vn * ny;
  }

  // Add pinball bumper outward kick
  ball.vx += nx * bumper.kickSpeed;
  ball.vy += ny * bumper.kickSpeed;
  clampSpeed(ball);
  return true;
}

/**
 * Small center stumps collision (acts as tiny wicket obstacle).
 */
function collideStumpsAt(ball: BallEntity, sx: number, sy: number): boolean {
  const halfW = 16;
  const halfH = 6;
  const closestX = clamp(ball.x, sx - halfW, sx + halfW);
  const closestY = clamp(ball.y, sy - halfH, sy + halfH);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= ball.radius * ball.radius) return false;

  const dist = Math.max(Math.sqrt(distSq), 0.001);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * (ball.radius - dist + 0.5);
  ball.y += ny * (ball.radius - dist + 0.5);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.65 * vn * nx;
    ball.vy -= 1.65 * vn * ny;
    return true;
  }
  return false;
}

/**
 * Advances the ball physics over dt using substeps to prevent tunneling.
 */
export function stepBallPhysics(
  ball: BallEntity,
  dt: number,
  bars: ObstacleBar[],
  bumpers: RoundBumper[],
  zones: ScoringZone[],
  zonesUnlocked: boolean
): CollisionEvents {
  const substeps = 4;
  const subDt = dt / substeps;
  const events: CollisionEvents = {
    hitBars: [],
    hitBumpers: [],
    hitWall: false,
    hitTopStumps: false,
    hitBowlerStumps: false,
  };

  for (let i = 0; i < substeps; i++) {
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    // Spin visual
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.spinAngle += (speed * subDt) / Math.max(ball.radius, 1);

    // Collisions
    for (const bar of bars) {
      if (collideObstacleBar(ball, bar)) {
        if (!events.hitBars.includes(bar)) events.hitBars.push(bar);
      }
    }

    for (const bumper of bumpers) {
      if (collideRoundBumper(ball, bumper)) {
        if (!events.hitBumpers.includes(bumper)) events.hitBumpers.push(bumper);
      }
    }

    if (collideStumpsAt(ball, PITCH.centerX, PITCH.batsmanStumpsY)) {
      events.hitTopStumps = true;
    }

    if (collideStumpsAt(ball, PITCH.centerX, PITCH.bowlerStumpsY)) {
      events.hitBowlerStumps = true;
    }

    if (collideRoundedBoundary(ball)) {
      events.hitWall = true;
    }

    // When scoring zones are unlocked (1+ obstacle bounces), gently settle slowing balls into the zone
    if (zonesUnlocked) {
      const z = findZoneAtPoint(ball.x, ball.y, zones, 8);
      if (z) {
        const targetY = z.shape === 'semicircle' ? z.y - z.ry * 0.48 : z.y;
        const dx = z.x - ball.x;
        const dy = targetY - ball.y;
        const sp = Math.hypot(ball.vx, ball.vy);
        if (sp < 410) {
          ball.vx += dx * 7.8 * subDt;
          ball.vy += dy * 7.8 * subDt;
          // Smooth pocket braking so it drops cleanly into the scoring zone
          ball.vx *= Math.exp(-3.4 * subDt);
          ball.vy *= Math.exp(-3.4 * subDt);
        }
      }
    }

    // Turf damping + linear rolling drag
    const decay = Math.exp(-TURF_DAMPING * subDt);
    ball.vx *= decay;
    ball.vy *= decay;

    const spAfter = Math.hypot(ball.vx, ball.vy);
    if (spAfter > 0.001) {
      const drop = LINEAR_DRAG * subDt;
      const newSp = Math.max(0, spAfter - drop);
      const scale = newSp / spAfter;
      ball.vx *= scale;
      ball.vy *= scale;
    }
  }

  return events;
}

/**
 * Simulates a short deterministic preview path for the aim indicator (up to first bounce + short reflection).
 */
export function computeAimPreview(
  origin: Vec2,
  vx: number,
  vy: number,
  bars: ObstacleBar[],
  bumpers: RoundBumper[],
  radius: number
): Vec2[] {
  const points: Vec2[] = [{ x: origin.x, y: origin.y }];
  const simBall: BallEntity = {
    x: origin.x,
    y: origin.y,
    vx,
    vy,
    radius,
    spinAngle: 0,
    trail: [],
  };

  let bounces = 0;
  const maxSteps = 34;
  const stepDt = 0.014;

  for (let i = 0; i < maxSteps; i++) {
    simBall.x += simBall.vx * stepDt;
    simBall.y += simBall.vy * stepDt;

    let bounced = false;
    for (const bar of bars) {
      if (collideObstacleBar(simBall, bar)) bounced = true;
    }
    for (const bumper of bumpers) {
      if (collideRoundBumper(simBall, bumper)) bounced = true;
    }
    if (collideRoundedBoundary(simBall)) bounced = true;

    if (i % 2 === 0 || bounced) {
      points.push({ x: simBall.x, y: simBall.y });
    }

    if (bounced) {
      bounces++;
      if (bounces >= 1) {
        // Draw a short reflection tail after the first bounce
        for (let k = 0; k < 6; k++) {
          simBall.x += simBall.vx * stepDt;
          simBall.y += simBall.vy * stepDt;
          if (k % 2 === 1) points.push({ x: simBall.x, y: simBall.y });
        }
        break;
      }
    }
  }

  return points;
}
