import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BOUNDARY,
  GRASS_TUFTS,
  PITCH,
} from './arenaLayout';
import {
  BallEntity,
  BallPhase,
  FloatingCallout,
  ObstacleBar,
  Particle,
  RoundBumper,
  ScoringZone,
  Vec2,
} from './types';

export interface RenderState {
  ball: BallEntity;
  bars: ObstacleBar[];
  bumpers: RoundBumper[];
  zones: ScoringZone[];
  particles: Particle[];
  callouts: FloatingCallout[];
  phase: BallPhase;
  zonesUnlocked: boolean;
  isAiming: boolean;
  aimAngle: number;
  aimPower: number; // 0..1
  aimPreviewPoints: Vec2[];
  dragOrigin: Vec2 | null;
  dragCurrent: Vec2 | null;
  batSwingTimer: number; // 0..1 animation after strike
  bowlerThrowTimer: number; // 0..1 animation during delivery
  stumpsScattered: number; // 0..1 visual scatter when hit
  bowlerStumpsScattered: number; // 0..1 visual scatter for bowler-end stumps
  time: number;
  shakeX: number;
  shakeY: number;
  deliveryProgress: number; // 0..1 during BOWLING_DELIVERY
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawOuterStadiumDecor(ctx: CanvasRenderingContext2D, time: number): void {
  // Deep outer stadium grass
  ctx.fillStyle = '#3B7A22';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Subtle cartoon foliage clusters outside the boundary rope
  const bushes: Array<{ x: number; y: number; r: number }> = [
    { x: 18, y: 150, r: 22 },
    { x: 10, y: 310, r: 19 },
    { x: 14, y: 540, r: 21 },
    { x: 24, y: 842, r: 24 },
    { x: 582, y: 165, r: 21 },
    { x: 590, y: 390, r: 18 },
    { x: 586, y: 615, r: 22 },
    { x: 556, y: 850, r: 25 },
  ];

  for (const b of bushes) {
    ctx.fillStyle = '#255215';
    ctx.strokeStyle = '#18360D';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.arc(b.x - b.r * 0.55, b.y + 5, b.r * 0.7, 0, Math.PI * 2);
    ctx.arc(b.x + b.r * 0.55, b.y + 6, b.r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2E661A';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 3, b.r * 0.58, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two stadium floodlights in top-left & top-right corners
  const drawFloodlight = (x: number, y: number, tilt: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // Pole
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 44);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 44);
    ctx.stroke();

    // Lamp head
    drawRoundedRectPath(ctx, -18, -14, 36, 22, 5);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111827';
    ctx.stroke();

    // 4 bulbs
    const pulse = 0.88 + Math.sin(time * 2.2) * 0.12;
    ctx.fillStyle = `rgba(255, 252, 232, ${pulse})`;
    const offsets = [
      [-9, -7],
      [4, -7],
      [-9, 1],
      [4, 1],
    ];
    for (const [bx, by] of offsets) {
      ctx.beginPath();
      ctx.arc(bx + 2.5, by + 2.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  drawFloodlight(32, 34, 0.36);
  drawFloodlight(ARENA_WIDTH - 32, 34, -0.36);
}

function drawTurfField(ctx: CanvasRenderingContext2D): void {
  const bx = BOUNDARY.left;
  const by = BOUNDARY.top;
  const bw = BOUNDARY.right - BOUNDARY.left;
  const bh = BOUNDARY.bottom - BOUNDARY.top;

  ctx.save();
  drawRoundedRectPath(ctx, bx, by, bw, bh, BOUNDARY.cornerRadius);
  ctx.clip();

  // Mown vertical stripes
  const stripeCount = 9;
  const stripeW = bw / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#6EC239' : '#5EB02E';
    ctx.fillRect(bx + i * stripeW, by, stripeW + 1, bh);
  }

  // Subtle inner field vignette glow
  const grad = ctx.createRadialGradient(
    ARENA_WIDTH * 0.5,
    ARENA_HEIGHT * 0.48,
    60,
    ARENA_WIDTH * 0.5,
    ARENA_HEIGHT * 0.48,
    480
  );
  grad.addColorStop(0, 'rgba(255, 255, 220, 0.08)');
  grad.addColorStop(1, 'rgba(18, 52, 12, 0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, bh);

  // Cute cartoon grass tufts
  ctx.strokeStyle = '#3D7B1E';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const t of GRASS_TUFTS) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(t.scale, t.scale);
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-9, -7);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -9);
    ctx.moveTo(6, 0);
    ctx.lineTo(9, -6);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Thick cream-white boundary rope with ink border
  drawRoundedRectPath(ctx, bx, by, bw, bh, BOUNDARY.cornerRadius);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#182B12';
  ctx.stroke();

  drawRoundedRectPath(ctx, bx, by, bw, bh, BOUNDARY.cornerRadius);
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#FFFDF5';
  ctx.stroke();
}

function drawWicketStumps(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scattered: number
): void {
  const offsets = [-11, 0, 11];
  for (let i = 0; i < offsets.length; i++) {
    const ox = offsets[i];
    const tilt = scattered > 0 ? (i - 1) * scattered * 0.45 : 0;
    ctx.save();
    ctx.translate(sx + ox, sy);
    ctx.rotate(tilt);

    ctx.fillStyle = '#D99B43';
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, -3, -24, 6, 24, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Bails on top of stumps (or flying off if scattered)
  ctx.save();
  ctx.translate(sx, sy - 25 - scattered * 12);
  ctx.rotate(scattered * 0.6);
  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = '#1C1917';
  ctx.lineWidth = 1.6;
  drawRoundedRectPath(ctx, -13, -2.5, 12, 4, 1.5);
  ctx.fill();
  ctx.stroke();
  drawRoundedRectPath(ctx, 1, -2.5, 12, 4, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCentralPitch(
  ctx: CanvasRenderingContext2D,
  stumpsScattered: number,
  bowlerStumpsScattered: number
): void {
  // Subtle drop shadow under pitch strip
  ctx.fillStyle = 'rgba(25, 60, 14, 0.16)';
  ctx.fillRect(PITCH.x - 2, PITCH.y + 3, PITCH.width + 4, PITCH.height);

  // Sandy pitch rectangle
  ctx.fillStyle = '#F2D28B';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);

  // Subtle worn footmarks at both ends
  ctx.fillStyle = 'rgba(214, 173, 98, 0.45)';
  ctx.beginPath();
  ctx.ellipse(PITCH.centerX, PITCH.y + 36, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(PITCH.centerX, PITCH.y + PITCH.height - 34, 20, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white crease lines (top batting crease & bottom bowling crease)
  ctx.strokeStyle = 'rgba(255, 253, 245, 0.9)';
  ctx.lineWidth = 3;

  // Top crease box
  const topPopY = PITCH.y + 42;
  const topBowlY = PITCH.y + 8;
  ctx.beginPath();
  // Popping crease
  ctx.moveTo(PITCH.x + 4, topPopY);
  ctx.lineTo(PITCH.x + PITCH.width - 4, topPopY);
  // Bowling crease
  ctx.moveTo(PITCH.x + 12, topBowlY);
  ctx.lineTo(PITCH.x + PITCH.width - 12, topBowlY);
  // Return creases
  ctx.moveTo(PITCH.x + 18, topBowlY);
  ctx.lineTo(PITCH.x + 18, topPopY + 10);
  ctx.moveTo(PITCH.x + PITCH.width - 18, topBowlY);
  ctx.lineTo(PITCH.x + PITCH.width - 18, topPopY + 10);
  ctx.stroke();

  // Bottom crease box
  const botPopY = PITCH.y + PITCH.height - 40;
  const botBowlY = PITCH.y + PITCH.height - 8;
  ctx.beginPath();
  ctx.moveTo(PITCH.x + 4, botPopY);
  ctx.lineTo(PITCH.x + PITCH.width - 4, botPopY);
  ctx.moveTo(PITCH.x + 12, botBowlY);
  ctx.lineTo(PITCH.x + PITCH.width - 12, botBowlY);
  ctx.moveTo(PITCH.x + 18, botPopY - 10);
  ctx.lineTo(PITCH.x + 18, botBowlY);
  ctx.moveTo(PITCH.x + PITCH.width - 18, botPopY - 10);
  ctx.lineTo(PITCH.x + PITCH.width - 18, botBowlY);
  ctx.stroke();

  // Top wooden stumps (behind batsman)
  drawWicketStumps(ctx, PITCH.centerX, PITCH.batsmanStumpsY, stumpsScattered);

  // Bottom wooden stumps (at bowler's bowling crease)
  drawWicketStumps(ctx, PITCH.centerX, PITCH.bowlerStumpsY, bowlerStumpsScattered);
}

function drawScoringZone(
  ctx: CanvasRenderingContext2D,
  zone: ScoringZone,
  zonesUnlocked: boolean,
  inFlight: boolean,
  time: number
): void {
  ctx.save();

  // Celebration pulse scale
  const scale = 1 + zone.pulse * 0.14;
  ctx.translate(zone.x, zone.y);
  ctx.scale(scale, scale);

  // Subtle drop shadow
  ctx.fillStyle = 'rgba(20, 48, 12, 0.22)';
  if (zone.shape === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(0, 4, zone.rx + 2, zone.ry + 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.shape === 'rect') {
    drawRoundedRectPath(
      ctx,
      -zone.rx - 2,
      -zone.ry + 2,
      (zone.rx + 2) * 2,
      (zone.ry + 2) * 2,
      zone.cornerRadius ?? 18
    );
    ctx.fill();
  }

  // Outer glow for Zone 6 or pulsed zone or newly unlocked zones
  if (zone.runs === 6 || zone.pulse > 0.05 || (inFlight && zonesUnlocked)) {
    const glowAlpha =
      zone.pulse > 0.05
        ? 0.55 * zone.pulse
        : zone.runs === 6
          ? 0.25 + Math.sin(time * 3.5) * 0.1
          : 0.22;
    ctx.strokeStyle = zone.glowColor;
    ctx.globalAlpha = glowAlpha;
    ctx.lineWidth = zone.pulse > 0.05 ? 10 : 6;
    if (zone.shape === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, zone.rx + 5, zone.ry + 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (zone.shape === 'rect') {
      drawRoundedRectPath(
        ctx,
        -zone.rx - 5,
        -zone.ry - 5,
        (zone.rx + 5) * 2,
        (zone.ry + 5) * 2,
        (zone.cornerRadius ?? 18) + 4
      );
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, zone.rx + 5, zone.ry + 5, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Fill shape
  ctx.fillStyle = zone.fillColor;
  ctx.strokeStyle = '#FFFDF5';
  ctx.lineWidth = 4;

  // Dim slightly with dashed inner ring if ball is in flight and hasn't bounced off an obstacle yet
  if (inFlight && !zonesUnlocked) {
    ctx.globalAlpha = 0.62;
  }

  if (zone.shape === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(0, 0, zone.rx, zone.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (zone.shape === 'rect') {
    drawRoundedRectPath(
      ctx,
      -zone.rx,
      -zone.ry,
      zone.rx * 2,
      zone.ry * 2,
      zone.cornerRadius ?? 18
    );
    ctx.fill();
    ctx.stroke();
  } else {
    // Semicircle tucked at bottom boundary
    ctx.beginPath();
    ctx.ellipse(0, 0, zone.rx, zone.ry, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Locked dashed inner ring when ball is flying before obstacle bounce
  if (inFlight && !zonesUnlocked) {
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    if (zone.shape === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, zone.rx - 7, zone.ry - 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (zone.shape === 'rect') {
      drawRoundedRectPath(
        ctx,
        -zone.rx + 7,
        -zone.ry + 6,
        (zone.rx - 7) * 2,
        (zone.ry - 6) * 2,
        Math.max(6, (zone.cornerRadius ?? 18) - 6)
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // Celebration sparks around Zone 6 like in sketch
  if (zone.runs === 6) {
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    const rayAngles = [-2.35, -1.9, -1.57, -1.24, -0.8];
    for (const a of rayAngles) {
      const r1 = 36;
      const r2 = 44;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r1 + 14), Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * (r2 + 16), Math.sin(a) * r2);
      ctx.stroke();
    }
  }

  // Bold number text
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 2;
  const textY = zone.shape === 'semicircle' ? -zone.ry * 0.44 : 1;
  ctx.fillText(String(zone.runs), 0, textY);

  ctx.restore();
}

function drawObstacleBar(ctx: CanvasRenderingContext2D, bar: ObstacleBar): void {
  const halfL = bar.length * 0.5;
  const halfT = bar.thickness * 0.5;

  // 3D Extruded shadow/underside in world space (offset down +7px)
  ctx.save();
  ctx.translate(bar.x, bar.y + 7);
  ctx.rotate(bar.angle);
  drawRoundedRectPath(ctx, -halfL, -halfT, bar.length, bar.thickness, 7);
  ctx.fillStyle = 'rgba(18, 42, 10, 0.34)';
  ctx.fill();
  ctx.restore();

  // Extruded purple side block (+5px Y)
  ctx.save();
  ctx.translate(bar.x, bar.y + 5);
  ctx.rotate(bar.angle);
  drawRoundedRectPath(ctx, -halfL, -halfT, bar.length, bar.thickness, 7);
  ctx.fillStyle = '#5B21B6';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#18181B';
  ctx.stroke();
  ctx.restore();

  // Main top face
  ctx.save();
  ctx.translate(bar.x, bar.y);
  ctx.rotate(bar.angle);
  drawRoundedRectPath(ctx, -halfL, -halfT, bar.length, bar.thickness, 7);
  ctx.fillStyle = bar.flash > 0.1 ? '#DDD6FE' : '#9333EA';
  ctx.fill();

  // Top bevel highlight
  ctx.fillStyle = bar.flash > 0.1 ? '#FFFFFF' : 'rgba(233, 213, 255, 0.36)';
  drawRoundedRectPath(ctx, -halfL + 4, -halfT + 3, bar.length - 8, 6, 3);
  ctx.fill();

  // Dark cartoon outline
  drawRoundedRectPath(ctx, -halfL, -halfT, bar.length, bar.thickness, 7);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#18181B';
  ctx.stroke();
  ctx.restore();
}

function drawRoundBumper(ctx: CanvasRenderingContext2D, bumper: RoundBumper): void {
  const scale = 1 + bumper.flash * 0.16;

  // Expanding shockwave ring on hit
  if (bumper.pulseRadius > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = Math.max(0, 1 - bumper.pulseRadius / 44);
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, bumper.radius + bumper.pulseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(bumper.x, bumper.y);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(18, 42, 10, 0.32)';
  ctx.beginPath();
  ctx.arc(0, 9, bumper.radius + 1, 0, Math.PI * 2);
  ctx.fill();

  // 3D puck cylinder base (+6px down)
  ctx.fillStyle = '#C2410C';
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 6, bumper.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Top cap
  ctx.fillStyle = bumper.flash > 0.1 ? '#FEF08A' : '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 0, bumper.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner bumper ring
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, bumper.radius * 0.64, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawBatsman(
  ctx: CanvasRenderingContext2D,
  aimAngle: number,
  isAiming: boolean,
  aimPower: number,
  batSwingTimer: number
): void {
  const bx = PITCH.batsmanX;
  const by = PITCH.batsmanY;

  ctx.save();
  ctx.translate(bx, by);

  // Shadow
  ctx.fillStyle = 'rgba(120, 92, 42, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (stick athletic crouch)
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-2, 4);
  ctx.lineTo(-10, 12);
  ctx.lineTo(-12, 22);
  ctx.moveTo(2, 4);
  ctx.lineTo(10, 12);
  ctx.lineTo(12, 22);
  ctx.stroke();

  // Torso
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 5);
  ctx.stroke();

  // Bat angle calculation: wind up during aiming, snap through on swing!
  let batRot = 0.55;
  if (isAiming) {
    // Wind up opposite to aim direction slightly
    batRot = aimAngle - Math.PI * 0.55 - aimPower * 0.55;
  } else if (batSwingTimer > 0) {
    // Rapid follow-through swing
    const swing = 1 - batSwingTimer;
    batRot = aimAngle - Math.PI * 0.55 + swing * Math.PI * 1.15;
  }

  // Arms holding bat
  const handX = Math.cos(batRot) * 11;
  const handY = Math.sin(batRot) * 11 - 3;
  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.lineTo(handX, handY);
  ctx.moveTo(4, -6);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Wooden cricket bat
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(batRot);
  // Handle
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  // Blade
  drawRoundedRectPath(ctx, 7, -4.5, 22, 9, 3);
  ctx.fillStyle = '#EAB308';
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(9, -2.5, 17, 3);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#18181B';
  ctx.stroke();
  ctx.restore();

  // Swing motion blur arc
  if (batSwingTimer > 0.15) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${batSwingTimer * 0.7})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 32, aimAngle - 0.9, aimAngle + 0.65);
    ctx.stroke();
    ctx.restore();
  }

  // Cartoon white stick head
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -18, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawBowler(
  ctx: CanvasRenderingContext2D,
  bowlerThrowTimer: number,
  deliveryProgress: number
): void {
  const bx = PITCH.bowlerX;
  const by = PITCH.bowlerY;

  ctx.save();
  ctx.translate(bx, by);

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 48, 12, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Legs (stride when bowling)
  const stride = bowlerThrowTimer > 0 ? Math.sin(bowlerThrowTimer * Math.PI) * 5 : 0;
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.lineTo(-10, 20 + stride);
  ctx.moveTo(0, 3);
  ctx.lineTo(10, 20 - stride);
  // Torso
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 3);
  ctx.stroke();

  // Bowling arm raised up (animated during delivery)
  const armWave = deliveryProgress > 0 && deliveryProgress < 0.35 ? -0.4 : 0;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(-12, 2);
  ctx.moveTo(0, -10);
  ctx.lineTo(9 + armWave * 10, -28);
  ctx.stroke();

  // Cartoon white head
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -22, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawDeliveryArc(ctx: CanvasRenderingContext2D, phase: BallPhase): void {
  if (phase !== 'BOWLING_DELIVERY' && phase !== 'AIMING') return;
  ctx.save();
  ctx.setLineDash([7, 8]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PITCH.deliveryStartX, PITCH.deliveryStartY);
  ctx.quadraticCurveTo(
    PITCH.centerX + 22,
    (PITCH.deliveryStartY + PITCH.hitOriginY) * 0.5,
    PITCH.hitOriginX,
    PITCH.hitOriginY
  );
  ctx.stroke();
  ctx.restore();
}

function drawAimGuide(ctx: CanvasRenderingContext2D, state: RenderState): void {
  if (state.phase !== 'AIMING' || !state.isAiming || state.aimPower < 0.05) return;

  const pts = state.aimPreviewPoints;
  if (pts.length >= 2) {
    ctx.save();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([8, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();

    // Arrowhead at end of preview
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    ctx.save();
    ctx.translate(last.x, last.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Subtle pull-back slingshot ring around drag origin (if mouse/touch dragging)
  if (state.dragOrigin && state.dragCurrent) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(state.dragOrigin.x, state.dragOrigin.y, 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(state.dragOrigin.x, state.dragOrigin.y);
    ctx.lineTo(state.dragCurrent.x, state.dragCurrent.y);
    ctx.stroke();

    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(state.dragCurrent.x, state.dragCurrent.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCricketBall(ctx: CanvasRenderingContext2D, ball: BallEntity, phase: BallPhase): void {
  // Motion trail
  if (ball.trail.length > 1 && phase === 'IN_FLIGHT') {
    for (let i = 0; i < ball.trail.length; i++) {
      const pt = ball.trail[i];
      const frac = (i + 1) / ball.trail.length;
      ctx.fillStyle = `rgba(248, 113, 113, ${frac * 0.34})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ball.radius * frac * 0.82, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ball ground shadow
  ctx.fillStyle = 'rgba(18, 42, 10, 0.3)';
  ctx.beginPath();
  ctx.arc(ball.x + 2, ball.y + 4, ball.radius, 0, Math.PI * 2);
  ctx.fill();

  // Main red leather ball
  ctx.save();
  ctx.translate(ball.x, ball.y);

  const grad = ctx.createRadialGradient(-3, -3, 1, 0, 0, ball.radius);
  grad.addColorStop(0, '#F87171');
  grad.addColorStop(0.45, '#DC2626');
  grad.addColorStop(1, '#991B1B');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning white cricket seam
  ctx.rotate(ball.spinAngle);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([2.5, 2]);
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius * 0.68, -0.9, 0.9);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    if (!p.active) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'confetti') {
      ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
    } else if (p.shape === 'spark') {
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(0, -p.size * 0.35);
      ctx.lineTo(p.size, 0);
      ctx.lineTo(0, p.size * 0.35);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingCallout[]): void {
  for (const c of callouts) {
    const progress = 1 - c.life / c.maxLife;
    const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
    const popScale = progress < 0.18 ? 0.7 + (progress / 0.18) * 0.38 : 1.08 - progress * 0.08;

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(popScale * c.scale, popScale * c.scale);
    ctx.globalAlpha = Math.max(0, alpha);

    ctx.font = '900 26px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#18181B';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);

    if (c.subtext) {
      ctx.font = '700 13px Plus Jakarta Sans, system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(c.subtext, 0, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(c.subtext, 0, 22);
    }

    ctx.restore();
  }
}

export function renderArena(ctx: CanvasRenderingContext2D, state: RenderState): void {
  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  drawOuterStadiumDecor(ctx, state.time);
  drawTurfField(ctx);

  const inFlight = state.phase === 'IN_FLIGHT';
  for (const zone of state.zones) {
    drawScoringZone(ctx, zone, state.zonesUnlocked, inFlight, state.time);
  }

  drawCentralPitch(ctx, state.stumpsScattered, state.bowlerStumpsScattered);
  drawDeliveryArc(ctx, state.phase);

  for (const bar of state.bars) {
    drawObstacleBar(ctx, bar);
  }

  for (const bumper of state.bumpers) {
    drawRoundBumper(ctx, bumper);
  }

  drawBowler(ctx, state.bowlerThrowTimer, state.deliveryProgress);
  drawBatsman(
    ctx,
    state.aimAngle,
    state.isAiming,
    state.aimPower,
    state.batSwingTimer
  );

  drawAimGuide(ctx, state);
  drawCricketBall(ctx, state.ball, state.phase);
  drawParticles(ctx, state.particles);
  drawCallouts(ctx, state.callouts);

  ctx.restore();
}
