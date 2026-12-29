import { describe, it, expect } from 'vitest';
import { BIRD_EVOLVE_XP, BIRD_STAGE_NAMES, birdStageXpNeeded, birdTuning } from '../game/systems/birdEvolution';
import { PROJECTILES } from '../game/config/constants';

describe('PROJECT CHAOS Bird Evolution System', () => {
  it('exposes three named evolution stages', () => {
    expect(BIRD_STAGE_NAMES).toHaveLength(3);
    expect(BIRD_STAGE_NAMES[0]).toBe('INITIAL FORM');
    expect(BIRD_STAGE_NAMES[2]).toBe('OMEGA FORM');
  });

  it('scales power and blast upward and drift downward with every stage', () => {
    const spec = PROJECTILES.plasma;
    const s1 = birdTuning(spec, 1);
    const s2 = birdTuning(spec, 2);
    const s3 = birdTuning(spec, 3);
    // Power must increase stage over stage...
    expect(s2.power).toBeGreaterThan(s1.power);
    expect(s3.power).toBeGreaterThan(s2.power);
    // ...blast radius likewise...
    expect(s2.blast).toBeGreaterThan(s1.blast);
    expect(s3.blast).toBeGreaterThan(s2.blast);
    // ...and wind/field drift must shrink (a control upgrade).
    expect(s2.drift).toBeLessThan(s1.drift);
    expect(s3.drift).toBeLessThan(s2.drift);
  });

  it('only flags omega at the final stage', () => {
    const spec = PROJECTILES.nuclear;
    expect(birdTuning(spec, 1).omega).toBe(false);
    expect(birdTuning(spec, 2).omega).toBe(false);
    expect(birdTuning(spec, 3).omega).toBe(true);
  });

  it('clamps out-of-range stages safely', () => {
    const spec = PROJECTILES.drill;
    expect(birdTuning(spec, 0)).toEqual(birdTuning(spec, 1));
    expect(birdTuning(spec, 9)).toEqual(birdTuning(spec, 3));
  });

  it('keeps distinct birds distinct even within the same stage', () => {
    const heavy = birdTuning(PROJECTILES.nuclear, 1);
    const light = birdTuning(PROJECTILES.frost, 1);
    expect(heavy.power).toBeGreaterThan(light.power);
  });

  it('reports the correct XP requirement per stage', () => {
    expect(birdStageXpNeeded(1)).toBe(BIRD_EVOLVE_XP[0]);
    expect(birdStageXpNeeded(2)).toBe(BIRD_EVOLVE_XP[1]);
    expect(birdStageXpNeeded(3)).toBe(Number.POSITIVE_INFINITY);
  });
});
