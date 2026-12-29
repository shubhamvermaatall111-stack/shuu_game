import { describe, it, expect } from 'vitest';
import { crossedHoopOpening, inHoopOpening } from '../game/systems/hoopSwish';
import { ALL_LEVELS } from '../game/levels';

/**
 * PROJECT CHAOS — MANDATORY BASKET GATE: "can the basket be passed?"
 *
 * A level only clears if a shot swishes the hoop, so if the swish rule cannot be
 * satisfied under a level's gravity the level is impossible. These tests prove
 * the rule fires in the direction gravity actually pulls — downward normally,
 * upward on REV-G levels such as 2-2 GRAVITY FLIP.
 */

const HOOP_Y = 347;
const HOOP_X = 785;
const RADIUS = 52;

describe('PROJECT CHAOS — basket passability', () => {
  it('scores a clean downward pass under normal gravity', () => {
    // shot one tick above the rim, now just below it, falling
    expect(crossedHoopOpening(HOOP_Y - 6, HOOP_Y + 5, 9, HOOP_Y, false)).toBe(true);
  });

  it('does NOT score a rising shot under normal gravity', () => {
    expect(crossedHoopOpening(HOOP_Y + 6, HOOP_Y - 5, -9, HOOP_Y, false)).toBe(false);
  });

  it('scores a clean upward pass under reversed gravity (REV-G)', () => {
    // shot one tick below the rim, now just above it, rising — the 2-2 GRAVITY FLIP case
    expect(crossedHoopOpening(HOOP_Y + 6, HOOP_Y - 5, -9, HOOP_Y, true)).toBe(true);
  });

  it('does NOT score a falling shot under reversed gravity', () => {
    expect(crossedHoopOpening(HOOP_Y - 6, HOOP_Y + 5, 9, HOOP_Y, true)).toBe(false);
  });

  it('ignores shots that never cross the rim plane', () => {
    // travelling well above the rim, never reaching it
    expect(crossedHoopOpening(HOOP_Y - 40, HOOP_Y - 30, 8, HOOP_Y, false)).toBe(false);
    expect(crossedHoopOpening(HOOP_Y - 40, HOOP_Y - 30, -8, HOOP_Y, true)).toBe(false);
  });

  it('requires the shot to be inside the horizontal opening', () => {
    expect(inHoopOpening(HOOP_X, HOOP_X, RADIUS)).toBe(true);
    expect(inHoopOpening(HOOP_X + RADIUS - 12, HOOP_X, RADIUS)).toBe(true);
    expect(inHoopOpening(HOOP_X + RADIUS + 30, HOOP_X, RADIUS)).toBe(false);
    expect(inHoopOpening(HOOP_X - RADIUS - 30, HOOP_X, RADIUS)).toBe(false);
  });

  it('guarantees a REV-G level can actually clear its basket gate', () => {
    // Level 2-2 GRAVITY FLIP runs reversed gravity; without the gravity-aware
    // rule this swish could never register and the level would be impossible.
    const gravityFlip = ALL_LEVELS.find((l) => l.name === 'GRAVITY FLIP');
    expect(gravityFlip).toBeDefined();
    const gravityUp = (gravityFlip!.gravityScale ?? 0) < 0;
    expect(gravityUp).toBe(true);
    // A shot rising through the opening must swish on this level...
    expect(crossedHoopOpening(HOOP_Y + 6, HOOP_Y - 5, -9, HOOP_Y, gravityUp)).toBe(true);
    // ...and with the old downward-only rule it would have failed:
    expect(crossedHoopOpening(HOOP_Y + 6, HOOP_Y - 5, -9, HOOP_Y, false)).toBe(false);
  });
});
