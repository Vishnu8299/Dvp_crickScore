import { describe, expect, it } from 'vitest';
import {
  createPhysicsBody,
  simulateBouncePeaks,
  stepGravityBody,
} from './deliveryPhysics';

describe('deliveryPhysics', () => {
  it('simulates gravity arc and bounce that strictly loses height on each bounce', () => {
    const peaks = simulateBouncePeaks(
      { x: 0, y: 80, vx: 120, vy: 40, omega: 10 },
      { gravity: 720, restitution: 0.56, horizontalFriction: 0.9 },
      1.4,
    );

    expect(peaks.length).toBeGreaterThanOrEqual(2);
    expect(peaks[0]).toBeGreaterThan(peaks[1]);
    if (peaks.length >= 3) {
      expect(peaks[1]).toBeGreaterThan(peaks[2]);
    }
  });

  it('produces impact squash when hitting the pitch and elastically recovers afterwards', () => {
    let body = createPhysicsBody({ x: 0, y: 4, vy: -260 });
    let impactSquash = 0;

    for (let i = 0; i < 6; i++) {
      body = stepGravityBody(body, 0.01, {
        gravity: 720,
        restitution: 0.56,
        squashImpactSpeed: 260,
        squashDecayRate: 10,
      });
      if (body.bounceCount === 1 && impactSquash === 0) {
        impactSquash = body.squash;
      }
    }

    expect(impactSquash).toBeGreaterThan(0.5);
    expect(body.vy).toBeGreaterThan(0);

    // Advance further in air -> squash decays toward zero
    for (let i = 0; i < 12; i++) {
      body = stepGravityBody(body, 0.01, {
        gravity: 720,
        restitution: 0.56,
        squashDecayRate: 10,
      });
    }
    expect(body.squash).toBeLessThan(impactSquash);
  });
});
