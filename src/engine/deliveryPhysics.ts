export interface PhysicsBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  omega: number;
  squash: number;
  bounceCount: number;
}

export interface GravityStepOptions {
  gravity: number;
  restitution?: number;
  horizontalFriction?: number;
  squashImpactSpeed?: number;
  squashDecayRate?: number;
  groundY?: number;
  minBounceVy?: number;
  rollOmegaFactor?: number;
}

export function createPhysicsBody(
  initial: Partial<PhysicsBody> = {},
): PhysicsBody {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    angle: 0,
    omega: 0,
    squash: 0,
    bounceCount: 0,
    ...initial,
  };
}

/**
 * Advances a rigid body under gravity with ground bounce (losing height via restitution)
 * and impact squash that elastically recovers.
 * Uses y >= groundY as height above turf.
 */
export function stepGravityBody(
  body: PhysicsBody,
  dt: number,
  options: GravityStepOptions,
): PhysicsBody {
  if (dt <= 0) return body;

  const {
    gravity,
    restitution = 0.56,
    horizontalFriction = 0.88,
    squashImpactSpeed = 320,
    squashDecayRate = 12,
    groundY = 0,
    minBounceVy = 28,
    rollOmegaFactor = 0,
  } = options;

  let nextVy = body.vy - gravity * dt;
  let nextX = body.x + body.vx * dt;
  let nextY = body.y + body.vy * dt - 0.5 * gravity * dt * dt;
  let nextZ = body.z + body.vz * dt;
  let nextVx = body.vx;
  let nextVz = body.vz;
  let nextOmega = body.omega;
  let nextSquash = Math.max(0, body.squash - squashDecayRate * dt);
  let nextBounces = body.bounceCount;

  if (nextY <= groundY) {
    const impactSpeed = Math.abs(nextVy);
    nextY = groundY;

    if (nextVy < -minBounceVy) {
      nextVy = impactSpeed * restitution;
      nextVx *= horizontalFriction;
      nextVz *= horizontalFriction;
      if (rollOmegaFactor !== 0) {
        nextOmega = nextVx * rollOmegaFactor;
      }
      nextSquash = Math.min(1, Math.max(nextSquash, impactSpeed / squashImpactSpeed));
      nextBounces += 1;
    } else if (nextVy < 0) {
      nextVy = 0;
      nextVx *= Math.max(0, 1 - 1.6 * dt);
      if (rollOmegaFactor !== 0) {
        nextOmega = nextVx * rollOmegaFactor;
      }
    }
  }

  return {
    x: nextX,
    y: nextY,
    z: nextZ,
    vx: nextVx,
    vy: nextVy,
    vz: nextVz,
    angle: body.angle + nextOmega * dt,
    omega: nextOmega,
    squash: nextSquash,
    bounceCount: nextBounces,
  };
}

/**
 * Samples the peak heights across bounces over `durationSec` to verify energy loss.
 */
export function simulateBouncePeaks(
  initial: Partial<PhysicsBody>,
  options: GravityStepOptions,
  durationSec = 1.4,
  stepSec = 1 / 120,
): number[] {
  const groundY = options.groundY ?? 0;
  let body = createPhysicsBody(initial);
  let prevVy = body.vy;
  let currentPeak = body.y;
  const peaks: number[] = [];

  const steps = Math.ceil(durationSec / stepSec);
  for (let i = 0; i < steps; i++) {
    body = stepGravityBody(body, stepSec, options);
    if (body.y > currentPeak) currentPeak = body.y;
    if (prevVy > 0 && body.vy <= 0 && currentPeak > groundY + 0.5) {
      peaks.push(currentPeak);
      currentPeak = groundY;
    }
    prevVy = body.vy;
  }
  return peaks;
}
