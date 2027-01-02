import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  createPhysicsBody,
  stepGravityBody,
  type PhysicsBody,
} from '../engine/deliveryPhysics';
import {
  getRealisticSceneDurationMs,
  type DeliveryAnimationEvent,
  type RealisticSceneKind,
} from '../engine/flashEvent';

interface DeliverySceneStripProps {
  event: DeliveryAnimationEvent | null;
  sceneKind: RealisticSceneKind | null;
  onSkip: () => void;
}

interface TrailPoint {
  x: number;
  y: number;
  r: number;
  angle: number;
  alpha: number;
}

interface DustPuff {
  x: number;
  y: number;
  r: number;
  alpha: number;
  vx: number;
  vy: number;
}

const STRIP_HEIGHT = 122;
const GRAVITY = 720;

function drawCricketBall(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    radius: number;
    angle: number;
    squash: number;
    shadowX: number;
    shadowY: number;
    heightAboveGround: number;
    trail: TrailPoint[];
  },
) {
  const {
    x,
    y,
    radius,
    angle,
    squash,
    shadowX,
    shadowY,
    heightAboveGround,
    trail,
  } = opts;

  // 1. Dynamic ground shadow (shrinks & softens as ball rises under gravity)
  const heightNorm = Math.max(0, Math.min(1, heightAboveGround / 130));
  const shadowRx = Math.max(3, radius * (1.12 - heightNorm * 0.55));
  const shadowRy = Math.max(1.4, radius * (0.34 - heightNorm * 0.16));
  const shadowAlpha = Math.max(0.1, 0.52 - heightNorm * 0.38);

  ctx.save();
  ctx.fillStyle = `rgba(3, 8, 18, ${shadowAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Smooth tapered motion-blur comet trail along trajectory
  if (trail.length >= 2) {
    for (let i = 1; i < trail.length; i++) {
      const prev = trail[i - 1];
      const curr = trail[i];
      const tFrac = i / trail.length;
      const tAlpha = curr.alpha * tFrac * 0.24;
      if (tAlpha <= 0.01) continue;
      ctx.save();
      ctx.strokeStyle = `rgba(229, 51, 42, ${tAlpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(2, curr.r * (0.45 + tFrac * 0.95));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const tFrac = (i + 1) / (trail.length + 1);
      const tAlpha = pt.alpha * tFrac * 0.24;
      if (tAlpha <= 0.01) continue;
      ctx.save();
      ctx.fillStyle = `rgba(229, 51, 42, ${tAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(2, pt.r * (0.6 + tFrac * 0.3)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 3. 3D shaded red leather cricket ball + squash on impact + 3D foreshortened seam
  const sx = 1 + squash * 0.28;
  const sy = Math.max(0.66, 1 - squash * 0.24);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);

  // Subtle floodlit rim glow
  ctx.shadowColor = 'rgba(255, 194, 51, 0.3)';
  ctx.shadowBlur = Math.max(4, radius * 0.4);

  const grad = ctx.createRadialGradient(
    -radius * 0.34,
    -radius * 0.36,
    radius * 0.06,
    0,
    0,
    radius,
  );
  grad.addColorStop(0, '#FFE2DC');
  grad.addColorStop(0.2, '#F14C42');
  grad.addColorStop(0.58, '#BA1913');
  grad.addColorStop(0.86, '#5E0806');
  grad.addColorStop(1, '#2D0302');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim highlight from stadium floodlight
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.24)';
  ctx.lineWidth = Math.max(0.7, radius * 0.06);
  ctx.stroke();

  // Clipped rotating 3D stitched leather seam
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  ctx.rotate(angle * 0.65);

  // Dynamic 3D foreshortening as the ball tumbles
  const seamWidth = Math.max(0.14, Math.abs(Math.cos(angle * 0.38))) * 0.56;

  // Recessed leather seam shadow
  ctx.strokeStyle = 'rgba(34, 3, 2, 0.48)';
  ctx.lineWidth = Math.max(1.0, radius * 0.095);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * seamWidth, radius * 1.04, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp subtle off-white double-thread seam
  ctx.strokeStyle = 'rgba(248, 250, 255, 0.86)';
  ctx.lineWidth = Math.max(0.65, radius * 0.042);
  ctx.setLineDash([
    Math.max(1.1, radius * 0.105),
    Math.max(1.0, radius * 0.088),
  ]);
  const stitchOffset = radius * 0.032;
  ctx.beginPath();
  ctx.ellipse(
    -stitchOffset,
    0,
    radius * seamWidth,
    radius * 1.03,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(
    stitchOffset,
    0,
    radius * seamWidth,
    radius * 1.03,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.setLineDash([]);

  // Glossy specular catchlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  ctx.ellipse(
    -radius * 0.35,
    -radius * 0.35,
    radius * 0.18,
    radius * 0.1,
    -0.55,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.restore();
}

function drawBatterLoftShot(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  swingProgress: number,
  style: 'loft' | 'drive' = 'loft',
) {
  // Athletic cricketer silhouette with proper willow bat follow-through
  const s = 0.92;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(s, s);

  // Subtle crease shadow under batsman
  ctx.fillStyle = 'rgba(3, 8, 18, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 1, 13, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Miniature stumps right behind batsman
  ctx.fillStyle = '#CFA04B';
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(-14 + i * 2.6, -21, 1.8, 21);
  }
  ctx.fillStyle = '#FFE4A3';
  ctx.fillRect(-16.5, -22, 7.6, 1.4);

  // Back & front legs / batting pads
  ctx.strokeStyle = '#DCE6F7';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -16);
  ctx.lineTo(-5, -1);
  ctx.moveTo(2, -16);
  ctx.lineTo(style === 'drive' ? 9 : 7, -1);
  ctx.stroke();

  // Torso (team jersey silhouette leaning slightly into the shot)
  ctx.fillStyle = '#1E3A6E';
  ctx.beginPath();
  ctx.ellipse(1, -24, 5.2, 9.5, style === 'drive' ? 0.28 : 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Helmet + peak facing bowler/shot
  ctx.fillStyle = '#0F2246';
  ctx.beginPath();
  ctx.arc(3.5, -36, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFC233';
  ctx.fillRect(4.5, -36.5, 3.8, 1.4);

  // Bat arc: loft (+0.85 -> -2.10 high finish) vs ground cover drive (+0.65 -> -1.10 extension)
  const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, swingProgress)), 2.2);
  const batAngle =
    style === 'drive' ? 0.65 - eased * 1.75 : 0.85 - eased * 2.95;

  ctx.save();
  ctx.translate(4, -27);
  ctx.rotate(batAngle);
  // Bat grip handle
  ctx.fillStyle = '#0B1B3A';
  ctx.fillRect(-1.2, 0, 2.4, 8);
  // Willow blade with spine bevel
  ctx.fillStyle = '#E8C587';
  ctx.beginPath();
  ctx.roundRect(-2.4, 7, 4.8, 18, 1.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(130, 92, 42, 0.35)';
  ctx.fillRect(0.2, 8, 1.8, 16);
  ctx.restore();

  ctx.restore();
}

function drawRipplingBoundaryRope(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  impactU: number,
  dtSinceHit: number | null,
) {
  const segments = 28;
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const bx = x0 + (x1 - x0) * u;
    const by = y0 + (y1 - y0) * u;

    let pushX = 0;
    let pushY = 0;
    if (dtSinceHit !== null && dtSinceHit >= 0) {
      const dist = Math.abs(u - impactU);
      const waveRadius = Math.max(0.08, dtSinceHit * 3.4);
      const envelope = Math.max(0, 1 - dist / waveRadius);
      const spatialDecay = Math.exp(-dist * 3.6);
      const timeDecay = Math.exp(-dtSinceHit * 3.1);
      // Initial bow outward + oscillating traveling transverse ripple along the rope
      const impulseBow = 7.5 * Math.exp(-dtSinceHit * 5.2) * Math.exp(-dist * 5.0);
      const wave =
        9.5 * Math.cos(dist * 24 - dtSinceHit * 26) * envelope * spatialDecay * timeDecay;
      const disp = impulseBow + wave;
      // Endpoints stay anchored to the turf pegs while interior flexes cleanly
      const anchor = Math.sin(u * Math.PI);
      pushX = disp * anchor;
      pushY = -disp * 0.14 * anchor;
    }

    pts.push({ x: bx + pushX, y: by + pushY });
  }

  // Rope ground shadow on grass
  ctx.save();
  ctx.strokeStyle = 'rgba(3, 8, 18, 0.44)';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x + 2.5, p.y + 2);
    else ctx.lineTo(p.x + 2.5, p.y + 2);
  });
  ctx.stroke();

  // Primary Boundary Gold braided rope
  ctx.strokeStyle = '#FFC233';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  // White spiral rope twist markings
  ctx.strokeStyle = '#F7F9FF';
  ctx.lineWidth = 2.0;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function buildStaticStadiumBackdrop(
  width: number,
  height: number,
  sceneKind: RealisticSceneKind,
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const horizonY = sceneKind === 'six' ? height * 0.44 : height * 0.4;

  // 1. Night stadium sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#040B1A');
  sky.addColorStop(0.58, '#0B1B3A');
  sky.addColorStop(1, '#122B56');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY + 2);

  // 2. Floodlight towers + volumetric light cones
  const towers =
    sceneKind === 'six'
      ? [
          { x: width * 0.58, y: 12, targetX: width * 0.44 },
          { x: width * 0.87, y: 10, targetX: width * 0.68 },
        ]
      : sceneKind === 'four'
        ? [
            { x: width * 0.22, y: 10, targetX: width * 0.46 },
            { x: width * 0.84, y: 10, targetX: width * 0.66 },
          ]
        : [
            { x: width * 0.18, y: 10, targetX: width * 0.44 },
            { x: width * 0.86, y: 10, targetX: width * 0.72 },
          ];

  for (const t of towers) {
    // Pole & light bank
    ctx.fillStyle = '#1E3A6E';
    ctx.fillRect(t.x - 1.5, t.y, 3, horizonY - t.y);
    ctx.fillStyle = '#0F2246';
    ctx.fillRect(t.x - 12, t.y - 3, 24, 8);

    // Glowing lamps
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        ctx.fillStyle = '#FFF7DB';
        ctx.beginPath();
        ctx.arc(t.x + col * 4.2, t.y + row * 3, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft light cone
    const cone = ctx.createLinearGradient(t.x, t.y, t.targetX, height);
    cone.addColorStop(0, 'rgba(255, 245, 210, 0.16)');
    cone.addColorStop(0.55, 'rgba(247, 249, 255, 0.04)');
    cone.addColorStop(1, 'rgba(11, 27, 58, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(t.x - 10, t.y + 3);
    ctx.lineTo(t.x + 10, t.y + 3);
    ctx.lineTo(t.targetX + 86, height);
    ctx.lineTo(t.targetX - 86, height);
    ctx.closePath();
    ctx.fill();
  }

  // Crowd tier silhouette
  ctx.fillStyle = '#08132A';
  ctx.fillRect(0, horizonY - 10, width, 12);
  ctx.fillStyle = 'rgba(255, 194, 51, 0.18)';
  for (let px = 6; px < width; px += 14) {
    if ((px * 7) % 5 === 0) {
      ctx.fillRect(px, horizonY - 6, 2, 2);
    }
  }

  // 3. Mowed outfield turf
  const turf = ctx.createLinearGradient(0, horizonY, 0, height);
  turf.addColorStop(0, '#0D442C');
  turf.addColorStop(0.45, '#135A3B');
  turf.addColorStop(1, '#0B3B26');
  ctx.fillStyle = turf;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Subtle mowed grass horizontal bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let y = horizonY + 8; y < height; y += 14) {
    ctx.fillRect(0, y, width, 7);
  }

  if (sceneKind === 'six') {
    // Pitch carpet stretching forward from left batsman crease toward center infield
    const pitch = ctx.createLinearGradient(0, horizonY, 0, height);
    pitch.addColorStop(0, 'rgba(156, 132, 92, 0.48)');
    pitch.addColorStop(1, 'rgba(182, 152, 106, 0.7)');
    ctx.fillStyle = pitch;
    ctx.beginPath();
    ctx.moveTo(width * 0.12, horizonY + 8);
    ctx.lineTo(width * 0.38, horizonY + 8);
    ctx.lineTo(width * 0.52, height);
    ctx.lineTo(width * 0.04, height);
    ctx.closePath();
    ctx.fill();

    // Sweeping boundary rope + LED perimeter cushions along midground right-arc
    const ropeY = height * 0.64;
    ctx.strokeStyle = 'rgba(255, 194, 51, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, ropeY + 12);
    ctx.quadraticCurveTo(width * 0.52, ropeY - 14, width, ropeY + 10);
    ctx.stroke();

    ctx.strokeStyle = '#F7F9FF';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(0, ropeY + 12);
    ctx.quadraticCurveTo(width * 0.52, ropeY - 14, width, ropeY + 10);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (sceneKind === 'four') {
    // Left crease pitch edge + subtle LED ad skirt beyond right boundary rope
    const pitch = ctx.createLinearGradient(0, horizonY, 0, height);
    pitch.addColorStop(0, 'rgba(156, 132, 92, 0.42)');
    pitch.addColorStop(1, 'rgba(176, 148, 102, 0.62)');
    ctx.fillStyle = pitch;
    ctx.beginPath();
    ctx.moveTo(width * 0.08, horizonY + 8);
    ctx.lineTo(width * 0.25, horizonY + 8);
    ctx.lineTo(width * 0.34, height);
    ctx.lineTo(width * 0.02, height);
    ctx.closePath();
    ctx.fill();

    // Subtle dark-navy stadium boundary skirt beyond the right rope
    ctx.fillStyle = 'rgba(11, 27, 58, 0.55)';
    ctx.beginPath();
    ctx.moveTo(width * 0.81, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.lineTo(width, height);
    ctx.lineTo(width * 0.91, height);
    ctx.closePath();
    ctx.fill();
  } else {
    // Crease side-view pitch strip + white popping/bowling crease lines
    const pitchTop = height * 0.72;
    const pitchGrad = ctx.createLinearGradient(0, pitchTop, 0, height);
    pitchGrad.addColorStop(0, '#8A7350');
    pitchGrad.addColorStop(0.55, '#A98E63');
    pitchGrad.addColorStop(1, '#786242');
    ctx.fillStyle = pitchGrad;
    ctx.fillRect(0, pitchTop, width, height - pitchTop);

    // Popping crease & stump crease lines
    ctx.strokeStyle = 'rgba(247, 249, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width * 0.61, pitchTop + 2);
    ctx.lineTo(width * 0.57, height);
    ctx.moveTo(width * 0.73, pitchTop + 2);
    ctx.lineTo(width * 0.71, height);
    ctx.stroke();
  }

  return off;
}

function drawWoodenStump(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  height: number,
  width: number,
  highlight = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const grad = ctx.createLinearGradient(-width * 0.5, -height, width * 0.5, 0);
  grad.addColorStop(0, highlight ? '#FFE29A' : '#F3CF82');
  grad.addColorStop(0.55, highlight ? '#E6B24C' : '#CFA04B');
  grad.addColorStop(1, '#8C6220');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height, width, height, 1.8);
  ctx.fill();

  // Sponsor ring band on stump middle
  ctx.fillStyle = '#E5332A';
  ctx.fillRect(-width / 2, -height * 0.56, width, 3.2);

  ctx.strokeStyle = 'rgba(20, 12, 4, 0.4)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-width / 2, -height, width, height);
  ctx.restore();
}

function drawWoodenBail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length = 11,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#FFE4A3';
  ctx.strokeStyle = '#8C6220';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(-length / 2, -1.6, length, 3.2, 1.4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFloodlightFlare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  intensity: number,
  width: number,
) {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft wide stadium volumetric bloom (no harsh geometric lines)
  const bloom = ctx.createRadialGradient(cx, cy, 4, cx, cy, 118);
  bloom.addColorStop(0, `rgba(255, 253, 240, ${(0.88 * intensity).toFixed(3)})`);
  bloom.addColorStop(0.18, `rgba(255, 224, 140, ${(0.52 * intensity).toFixed(3)})`);
  bloom.addColorStop(0.48, `rgba(255, 180, 72, ${(0.18 * intensity).toFixed(3)})`);
  bloom.addColorStop(1, 'rgba(11, 27, 58, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Feathered anamorphic horizontal camera glare
  const hBar = ctx.createRadialGradient(cx, cy, 2, cx, cy, width * 0.42);
  hBar.addColorStop(0, `rgba(255, 248, 225, ${(0.62 * intensity).toFixed(3)})`);
  hBar.addColorStop(0.45, `rgba(255, 212, 120, ${(0.22 * intensity).toFixed(3)})`);
  hBar.addColorStop(1, 'rgba(255, 212, 120, 0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.075);
  ctx.fillStyle = hBar;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft translucent lens iris rings along camera optical axis
  const ghosts = [
    { dx: -48, dy: 24, r: 9, a: 0.22 },
    { dx: -86, dy: 44, r: 15, a: 0.14 },
    { dx: -128, dy: 64, r: 7, a: 0.18 },
  ];
  for (const g of ghosts) {
    ctx.fillStyle = `rgba(255, 216, 128, ${(g.a * intensity).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx + g.dx, cy + g.dy, g.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export default function DeliverySceneStrip({
  event,
  sceneKind,
  onSkip,
}: DeliverySceneStripProps) {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const dimsRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !event || !sceneKind) return;

    const parent = canvas.parentElement;
    const width = Math.max(280, Math.round(parent?.clientWidth ?? 336));
    const height = STRIP_HEIGHT;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    if (
      !backdropRef.current ||
      dimsRef.current.w !== width ||
      dimsRef.current.h !== height
    ) {
      backdropRef.current = buildStaticStadiumBackdrop(width, height, sceneKind);
      dimsRef.current = { w: width, h: height };
    } else {
      backdropRef.current = buildStaticStadiumBackdrop(width, height, sceneKind);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFrameAtProgress = (
      elapsedSec: number,
      state: {
        sixHitTriggered: boolean;
        sixBall: PhysicsBody;
        fourHitTriggered: boolean;
        fourRopeHitTime: number | null;
        fourBall: PhysicsBody;
        bowledBall: PhysicsBody;
        offStump: PhysicsBody;
        bailLeft: PhysicsBody;
        bailRight: PhysicsBody;
        stumpHitDone: boolean;
        trail: TrailPoint[];
        dust: DustPuff[];
      },
      dt: number,
    ) => {
      ctx.save();
      ctx.scale(dpr, dpr);

      // Micro camera jolt on bowled impact (<2px, transform-like canvas shake)
      let shakeX = 0;
      let shakeY = 0;
      if (sceneKind === 'wicket-bowled' && state.stumpHitDone && elapsedSec < 0.56) {
        const joltDecay = Math.max(0, 1 - (elapsedSec - 0.4) / 0.16);
        shakeX = Math.sin(elapsedSec * 95) * 2.2 * joltDecay;
        shakeY = Math.cos(elapsedSec * 120) * 1.4 * joltDecay;
      }

      ctx.translate(shakeX, shakeY);
      if (backdropRef.current) {
        ctx.drawImage(backdropRef.current, 0, 0, width, height);
      }

      if (sceneKind === 'four') {
        const batterX = width * 0.15;
        const groundPlaneY = height * 0.77;
        const ropeX0 = width * 0.7;
        const ropeY0 = height * 0.4 + 4;
        const ropeX1 = width * 0.82;
        const ropeY1 = height - 2;
        const impactU = (groundPlaneY - ropeY0) / (ropeY1 - ropeY0);
        const ropeHitX = ropeX0 + (ropeX1 - ropeX0) * impactU;

        if (!state.fourHitTriggered && elapsedSec >= 0.12) {
          state.fourHitTriggered = true;
          state.trail = [];
          state.fourBall = createPhysicsBody({
            x: width * 0.17,
            y: 10,
            vx: width * 0.94,
            vy: 30,
            angle: state.fourBall.angle,
            omega: 28,
            squash: 0.58,
            bounceCount: state.fourBall.bounceCount,
          });
        }

        const prevBounces = state.fourBall.bounceCount;
        state.fourBall = stepGravityBody(state.fourBall, dt, {
          gravity: GRAVITY,
          restitution: state.fourRopeHitTime !== null ? 0.36 : 0.46,
          horizontalFriction: 0.95,
          squashImpactSpeed: 220,
          squashDecayRate: 10,
          groundY: 0,
          rollOmegaFactor: 0.14,
        });

        // Kick up dew/grass spray particles when ball skids/bounces on turf
        if (state.fourHitTriggered && state.fourBall.bounceCount > prevBounces && dt > 0) {
          for (let p = 0; p < 5; p++) {
            state.dust.push({
              x: state.fourBall.x - 2 + (p - 2) * 2.5,
              y: groundPlaneY - 1,
              r: 1.8 + (p % 2),
              alpha: 0.65,
              vx: -24 - p * 12,
              vy: -14 - (p % 3) * 10,
            });
          }
        }

        // Check collision with the boundary rope
        if (
          state.fourHitTriggered &&
          state.fourRopeHitTime === null &&
          state.fourBall.x >= ropeHitX - 5
        ) {
          state.fourRopeHitTime = elapsedSec;
          state.fourBall = {
            ...state.fourBall,
            x: ropeHitX - 5,
            vx: -width * 0.12,
            vy: 48,
            omega: -9,
            squash: 0.78,
          };
          for (let p = 0; p < 6; p++) {
            state.dust.push({
              x: ropeHitX,
              y: groundPlaneY - 3,
              r: 2.2,
              alpha: 0.75,
              vx: -18 - p * 8,
              vy: -24 + p * 8,
            });
          }
        }

        // Update turf/dew spray particles
        for (let i = state.dust.length - 1; i >= 0; i--) {
          const d = state.dust[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.r += 3.2 * dt;
          d.alpha -= 1.8 * dt;
          if (d.alpha <= 0) state.dust.splice(i, 1);
        }

        // Batsman cover-drive follow-through at left crease
        const swingProgress = Math.max(0, Math.min(1, (elapsedSec - 0.03) / 0.22));
        drawBatterLoftShot(ctx, batterX, groundPlaneY + 3, swingProgress, 'drive');

        // Crisp bat-ball contact ring
        if (elapsedSec >= 0.11 && elapsedSec <= 0.29) {
          const ringFrac = (elapsedSec - 0.11) / 0.18;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 194, 51, ${(0.88 * (1 - ringFrac)).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(width * 0.18, groundPlaneY - 9, 3 + ringFrac * 15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Rippling braided boundary rope
        const dtSinceHit =
          state.fourRopeHitTime !== null ? elapsedSec - state.fourRopeHitTime : null;
        drawRipplingBoundaryRope(
          ctx,
          ropeX0,
          ropeY0,
          ropeX1,
          ropeY1,
          impactU,
          dtSinceHit,
        );

        // Golden rope-impact pulse ring
        if (dtSinceHit !== null && dtSinceHit <= 0.36) {
          const hitFrac = dtSinceHit / 0.36;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 194, 51, ${(0.92 * (1 - hitFrac)).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(ropeHitX, groundPlaneY - 3, 4 + hitFrac * 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Dew/grass spray particles
        for (const d of state.dust) {
          ctx.fillStyle = `rgba(174, 232, 165, ${d.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }

        const ballScreenY = groundPlaneY - 6.8 - state.fourBall.y;
        if (dt > 0) {
          state.trail.push({
            x: state.fourBall.x,
            y: ballScreenY,
            r: 7.2,
            angle: state.fourBall.angle,
            alpha: 0.9,
          });
          if (state.trail.length > 7) state.trail.shift();
        }

        drawCricketBall(ctx, {
          x: state.fourBall.x,
          y: ballScreenY,
          radius: 7.2,
          angle: state.fourBall.angle,
          squash: state.fourBall.squash,
          shadowX: state.fourBall.x,
          shadowY: groundPlaneY + 2,
          heightAboveGround: state.fourBall.y,
          trail: state.trail,
        });
      } else if (sceneKind === 'six') {
        const batterX = width * 0.19;
        const groundFarY = height * 0.66;
        const groundNearY = height * 0.96;

        // Trigger wide, sweeping high gravity arc across the rope toward the foreground camera
        if (!state.sixHitTriggered && elapsedSec >= 0.14) {
          state.sixHitTriggered = true;
          state.trail = [];
          state.sixBall = createPhysicsBody({
            x: width * 0.21,
            y: 16,
            z: 0.96,
            vx: width * 0.62,
            vy: 350,
            vz: -0.84,
            angle: state.sixBall.angle,
            omega: 14,
            squash: 0.65,
            bounceCount: state.sixBall.bounceCount,
          });
        }

        const activeGravity = state.sixHitTriggered ? 535 : GRAVITY;
        state.sixBall = stepGravityBody(state.sixBall, dt, {
          gravity: activeGravity,
          restitution: 0.62,
          horizontalFriction: 0.94,
          squashImpactSpeed: 220,
          squashDecayRate: 8.5,
          groundY: 0,
        });

        // Athletic batsman lofted follow-through at left crease
        const swingProgress = Math.max(0, Math.min(1, (elapsedSec - 0.04) / 0.24));
        drawBatterLoftShot(ctx, batterX, groundFarY + 4, swingProgress);

        // Clean sweet-spot contact shockwave right at strike moment
        if (elapsedSec >= 0.13 && elapsedSec <= 0.31) {
          const ringFrac = (elapsedSec - 0.13) / 0.18;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 210, 88, ${(0.9 * (1 - ringFrac)).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(width * 0.22, groundFarY - 14, 3 + ringFrac * 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Perspective projection: ball sweeps left -> high over rope -> right foreground lens (5px -> 26px)
        const z = Math.max(0.04, Math.min(1, state.sixBall.z));
        const depthT = 1 - z;
        const groundY = groundFarY + (groundNearY - groundFarY) * depthT;
        const ballRadius = Math.min(26, Math.max(4.8, 4.8 + depthT * 21.5));
        const screenY = groundY - state.sixBall.y * (0.45 + depthT * 0.18);

        if (dt > 0) {
          state.trail.push({
            x: state.sixBall.x,
            y: screenY,
            r: ballRadius,
            angle: state.sixBall.angle,
            alpha: 0.92,
          });
          if (state.trail.length > 8) state.trail.shift();
        }

        // Floodlight flare peaks as soaring ball crosses center-right stadium floodlights
        const flareIntensity =
          elapsedSec < 0.28
            ? 0.22
            : elapsedSec < 0.78
              ? 0.22 + ((elapsedSec - 0.28) / 0.5) * 0.78
              : Math.max(0.18, 1 - (elapsedSec - 0.78) / 0.52);
        drawFloodlightFlare(
          ctx,
          width * 0.59,
          14,
          flareIntensity,
          width,
        );

        drawCricketBall(ctx, {
          x: state.sixBall.x,
          y: screenY,
          radius: ballRadius,
          angle: state.sixBall.angle,
          squash: state.sixBall.squash,
          shadowX: state.sixBall.x,
          shadowY: groundY,
          heightAboveGround: Math.max(0, state.sixBall.y * 0.62),
          trail: state.trail,
        });
      } else {
        // BOWLED WICKET SCENE
        const stumpGroundY = height * 0.84;
        const stumpBaseX = width * 0.72;
        const stumpHeight = 36;
        const stumpWidth = 3.8;
        const stumpGap = 6.2;

        // Detect pitch bounce dust puff around t ≈ 0.23s
        const prevBounces = state.bowledBall.bounceCount;

        // Advance ball under gravity; check collision with off stump
        state.bowledBall = stepGravityBody(state.bowledBall, dt, {
          gravity: GRAVITY,
          restitution: 0.56,
          horizontalFriction: 0.92,
          squashImpactSpeed: 260,
          squashDecayRate: 9.5,
          groundY: 0,
          rollOmegaFactor: 0.08,
        });

        if (state.bowledBall.bounceCount > prevBounces && dt > 0) {
          for (let p = 0; p < 5; p++) {
            state.dust.push({
              x: state.bowledBall.x + (p - 2) * 3,
              y: stumpGroundY - 2,
              r: 2 + (p % 2),
              alpha: 0.55,
              vx: (p - 2) * 18,
              vy: -14 - (p % 3) * 10,
            });
          }
        }

        const offStumpX = stumpBaseX + stumpGap;

        if (!state.stumpHitDone && state.bowledBall.x >= offStumpX - 4) {
          state.stumpHitDone = true;
          // Deflect ball behind stumps with reduced momentum
          state.bowledBall = {
            ...state.bowledBall,
            vx: width * 0.24,
            vy: 95,
            omega: 10,
            squash: 0.72,
          };

          // Uproot OFF stump with dramatic cartwheel angular velocity
          state.offStump = createPhysicsBody({
            x: offStumpX,
            y: 4,
            vx: width * 0.17,
            vy: 165,
            angle: 0.18,
            omega: 14.5,
          });

          // Both bails pop off, fly under gravity, and spin rapidly
          state.bailLeft = createPhysicsBody({
            x: stumpBaseX - stumpGap * 0.5,
            y: stumpHeight + 2,
            vx: -28,
            vy: 205,
            angle: -0.25,
            omega: -22,
          });
          state.bailRight = createPhysicsBody({
            x: stumpBaseX + stumpGap * 0.55,
            y: stumpHeight + 2,
            vx: width * 0.14,
            vy: 245,
            angle: 0.2,
            omega: 27,
          });

          for (let p = 0; p < 6; p++) {
            state.dust.push({
              x: offStumpX,
              y: stumpGroundY - stumpHeight * 0.65,
              r: 2.5,
              alpha: 0.75,
              vx: 28 + p * 14,
              vy: -40 + p * 18,
            });
          }
        }

        if (state.stumpHitDone) {
          state.offStump = stepGravityBody(state.offStump, dt, {
            gravity: GRAVITY * 0.92,
            restitution: 0.44,
            horizontalFriction: 0.76,
            groundY: 0,
            minBounceVy: 22,
            squashDecayRate: 8,
          });
          state.bailLeft = stepGravityBody(state.bailLeft, dt, {
            gravity: GRAVITY * 0.85,
            restitution: 0.48,
            horizontalFriction: 0.72,
            groundY: 0,
            minBounceVy: 18,
          });
          state.bailRight = stepGravityBody(state.bailRight, dt, {
            gravity: GRAVITY * 0.85,
            restitution: 0.48,
            horizontalFriction: 0.72,
            groundY: 0,
            minBounceVy: 18,
          });
        }

        // Update turf/wood dust particles
        for (let i = state.dust.length - 1; i >= 0; i--) {
          const d = state.dust[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.r += 4 * dt;
          d.alpha -= 1.5 * dt;
          if (d.alpha <= 0) state.dust.splice(i, 1);
        }

        const ballScreenY = stumpGroundY - 6.5 - state.bowledBall.y;
        if (dt > 0) {
          state.trail.push({
            x: state.bowledBall.x,
            y: ballScreenY,
            r: 7,
            angle: state.bowledBall.angle,
            alpha: 0.85,
          });
          if (state.trail.length > 6) state.trail.shift();
        }

        // Stump ground shadow
        ctx.fillStyle = 'rgba(3, 8, 18, 0.36)';
        ctx.beginPath();
        ctx.ellipse(stumpBaseX + 4, stumpGroundY + 1, 16, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Leg & Middle stumps (tremble slightly on hit, remain standing)
        const tremble =
          state.stumpHitDone && elapsedSec < 0.65
            ? Math.sin(elapsedSec * 70) * 0.045
            : 0;
        drawWoodenStump(
          ctx,
          stumpBaseX - stumpGap,
          stumpGroundY - 1.5,
          tremble - 0.015,
          stumpHeight,
          stumpWidth,
        );
        drawWoodenStump(
          ctx,
          stumpBaseX,
          stumpGroundY,
          -tremble * 1.2,
          stumpHeight,
          stumpWidth,
        );

        // Off stump: upright before collision, cartwheeling under gravity after collision!
        if (!state.stumpHitDone) {
          drawWoodenStump(
            ctx,
            offStumpX,
            stumpGroundY + 1.5,
            0,
            stumpHeight,
            stumpWidth,
            true,
          );
          drawWoodenBail(
            ctx,
            stumpBaseX - stumpGap * 0.5,
            stumpGroundY - stumpHeight - 0.5,
            0,
            8.2,
          );
          drawWoodenBail(
            ctx,
            stumpBaseX + stumpGap * 0.5,
            stumpGroundY - stumpHeight + 0.5,
            0,
            8.2,
          );
        } else {
          // Shadow under cartwheeling off stump
          const offY = stumpGroundY - state.offStump.y;
          ctx.fillStyle = 'rgba(3, 8, 18, 0.3)';
          ctx.beginPath();
          ctx.ellipse(state.offStump.x, stumpGroundY + 1, 11, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rotate off-stump around its center of mass so cartwheel looks physical
          ctx.save();
          ctx.translate(state.offStump.x, offY - stumpHeight * 0.45);
          ctx.rotate(state.offStump.angle);
          drawWoodenStump(ctx, 0, stumpHeight * 0.5, 0, stumpHeight, stumpWidth, true);
          ctx.restore();

          // Both flying spinning bails
          drawWoodenBail(
            ctx,
            state.bailLeft.x,
            stumpGroundY - state.bailLeft.y,
            state.bailLeft.angle,
            9,
          );
          drawWoodenBail(
            ctx,
            state.bailRight.x,
            stumpGroundY - state.bailRight.y,
            state.bailRight.angle,
            9,
          );
        }

        // Impact ring at off stump collision point
        if (state.stumpHitDone && elapsedSec <= 0.62) {
          const hitFrac = Math.min(1, (elapsedSec - 0.4) / 0.22);
          ctx.save();
          ctx.strokeStyle = `rgba(255, 194, 51, ${(0.85 * (1 - hitFrac)).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(
            offStumpX,
            stumpGroundY - stumpHeight * 0.72,
            4 + hitFrac * 18,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.restore();
        }

        // Turf dust particles
        for (const d of state.dust) {
          ctx.fillStyle = `rgba(214, 190, 148, ${d.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }

        drawCricketBall(ctx, {
          x: state.bowledBall.x,
          y: ballScreenY,
          radius: 7,
          angle: state.bowledBall.angle,
          squash: state.bowledBall.squash,
          shadowX: state.bowledBall.x,
          shadowY: stumpGroundY + 2,
          heightAboveGround: state.bowledBall.y,
          trail: state.trail,
        });
      }

      ctx.restore();
    };

    const simState = {
      sixHitTriggered: false,
      sixBall: createPhysicsBody({
        x: width * 0.34,
        y: 24,
        z: 0.96,
        vx: -width * 0.92,
        vy: -190,
        vz: 0,
        angle: 0,
        omega: -10,
      }),
      fourHitTriggered: false,
      fourRopeHitTime: null as number | null,
      fourBall: createPhysicsBody({
        x: width * 0.3,
        y: 18,
        vx: -width * 0.95,
        vy: -155,
        angle: 0,
        omega: -10,
      }),
      bowledBall: createPhysicsBody({
        x: width * 0.08,
        y: 44,
        vx: width * 1.54,
        vy: -95,
        angle: 0,
        omega: 18,
      }),
      offStump: createPhysicsBody(),
      bailLeft: createPhysicsBody(),
      bailRight: createPhysicsBody(),
      stumpHitDone: false,
      trail: [] as TrailPoint[],
      dust: [] as DustPuff[],
    };

    if (prefersReducedMotion) {
      // Advance deterministically to iconic keyframe without multi-frame motion
      const targetSec =
        sceneKind === 'six' ? 0.72 : sceneKind === 'four' ? 0.82 : 0.68;
      const step = 1 / 60;
      for (let t = 0; t < targetSec; t += step) {
        drawFrameAtProgress(t, simState, step);
      }
      return;
    }

    let rafId = 0;
    let startTs = 0;
    let lastTs = 0;
    const durationSec = getRealisticSceneDurationMs(sceneKind) / 1000;
    const simTargetSec = 1.42;
    const timeScale = simTargetSec / durationSec;

    const tick = (now: number) => {
      if (!startTs) {
        startTs = now;
        lastTs = now;
      }
      const realElapsedSec = (now - startTs) / 1000;
      const rawDt = Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      drawFrameAtProgress(realElapsedSec * timeScale, simState, rawDt * timeScale);

      if (realElapsedSec < durationSec + 0.08) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [event?.id, prefersReducedMotion, sceneKind]);

  const isSix = sceneKind === 'six';
  const isFour = sceneKind === 'four';
  const isBoundary = isSix || isFour;
  const badgeLabel = isSix ? 'SIX!' : isFour ? 'FOUR!' : 'BOWLED!';
  const ariaLabel = isSix
    ? 'Six hit animation. Tap to skip.'
    : isFour
      ? 'Four boundary animation. Tap to skip.'
      : 'Bowled wicket animation. Tap to skip.';

  return (
    <AnimatePresence>
      {event && sceneKind && (
        <motion.div
          key={event.id}
          data-testid="delivery-scene-strip"
          data-scene-kind={sceneKind}
          role="button"
          tabIndex={0}
          aria-label={ariaLabel}
          onClick={onSkip}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSkip();
            }
          }}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: -10, scale: 0.985 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: -8, scale: 0.985 }
          }
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.16, ease: 'easeOut' }}
          className={`pointer-events-auto relative mt-1.5 w-full cursor-pointer select-none overflow-hidden rounded-2xl border bg-[#060F22] shadow-[0_14px_30px_rgba(0,0,0,0.65)] focus:outline-none focus-visible:ring-2 focus-visible:ring-boundary-gold ${
            isBoundary ? 'border-boundary-gold/70' : 'border-ball-red/75'
          }`}
        >
          <canvas ref={canvasRef} className="block w-full" />

          {/* Crisp Broadcast Callout Badge (inside the strip, never covering score header) */}
          <div className="pointer-events-none absolute left-2.5 top-2 flex items-center gap-2">
            <span
              className={`rounded-lg px-2.5 py-0.5 font-display text-sm font-extrabold uppercase tracking-[0.14em] shadow-md ${
                isBoundary
                  ? 'bg-[#FFC233] text-[#0B1B3A] ring-1 ring-white/50'
                  : 'bg-[#E5332A] text-[#F7F9FF] ring-1 ring-[#FFC233]/75'
              }`}
            >
              {badgeLabel}
            </span>
            {event.batterName && (
              <span className="max-w-[140px] truncate rounded-md bg-[#0B1B3A]/80 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-flood-white/90 backdrop-blur-sm">
                {event.batterName}
              </span>
            )}
          </div>

          {/* Tap to skip hint */}
          <span className="pointer-events-none absolute bottom-1.5 right-2.5 rounded-md bg-[#0B1B3A]/80 px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-flood-white/75 backdrop-blur-sm">
            Tap to skip
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
