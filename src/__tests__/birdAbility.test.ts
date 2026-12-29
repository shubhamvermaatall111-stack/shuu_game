import { describe, it, expect } from 'vitest';
import { ABILITY_DEFS, abilityDef, abilityShout, abilityAccent } from '../game/systems/birdAbility';
import { BIRD_STAGE_NAMES, birdTuning, clampBirdStage } from '../game/systems/birdEvolution';
import { PROJECTILES, PROJECTILE_LIST } from '../game/config/constants';

describe('PROJECT CHAOS BirdAbilitySystem', () => {
  it('gives every bird a distinct callout and accent', () => {
    const shouts = new Set<string>();
    for (const spec of PROJECTILE_LIST) {
      const def = abilityDef(spec.id);
      expect(def).toBeDefined();
      expect(def.shout.endsWith('!')).toBe(true);
      expect(def.accent).toMatch(/^#[0-9a-f]{6}$/i);
      shouts.add(def.shout);
    }
    // Each bird's signature must be recognisable — no shared callouts.
    expect(shouts.size).toBe(PROJECTILE_LIST.length);
  });

  it('agrees with the bird roster: every projectile has an ability entry', () => {
    const keys = Object.keys(ABILITY_DEFS).sort();
    expect(keys).toEqual((Object.keys(PROJECTILES) as string[]).sort());
  });

  it('exposes the callout and accent through helpers', () => {
    expect(abilityShout('plasma')).toBe(ABILITY_DEFS.plasma.shout);
    expect(abilityAccent('meteor')).toBe(ABILITY_DEFS.meteor.accent);
  });
});

describe('PROJECT CHAOS BirdEvolutionSystem', () => {
  it('names the three evolution forms in order', () => {
    expect(BIRD_STAGE_NAMES).toEqual(['INITIAL FORM', 'ADVANCED FORM', 'OMEGA FORM']);
  });

  it('measures a real, monotonic upgrade between every stage', () => {
    for (const spec of PROJECTILE_LIST) {
      const s1 = birdTuning(spec, 1);
      const s2 = birdTuning(spec, 2);
      const s3 = birdTuning(spec, 3);
      expect(s2.power).toBeGreaterThan(s1.power);
      expect(s3.power).toBeGreaterThan(s2.power);
      expect(s2.blast).toBeGreaterThan(s1.blast);
      expect(s3.blast).toBeGreaterThan(s2.blast);
      expect(s2.drift).toBeLessThan(s1.drift);
      expect(s3.drift).toBeLessThan(s2.drift);
      expect(s3.omega).toBe(true);
    }
  });

  it('clamps stages to the valid 1..3 range', () => {
    expect(clampBirdStage(0)).toBe(1);
    expect(clampBirdStage(1.4)).toBe(1);
    expect(clampBirdStage(9)).toBe(3);
    expect(birdTuning(PROJECTILES.plasma, 0)).toEqual(birdTuning(PROJECTILES.plasma, 1));
    expect(birdTuning(PROJECTILES.plasma, 9)).toEqual(birdTuning(PROJECTILES.plasma, 3));
  });
});
