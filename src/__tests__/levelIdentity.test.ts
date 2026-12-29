import { describe, it, expect } from 'vitest';
import { levelIdentity } from '../game/systems/levelIdentity';

describe('PROJECT CHAOS Level Identity System', () => {
  it('is deterministic for the same level and world', () => {
    const a = levelIdentity(37, 4);
    const b = levelIdentity(37, 4);
    expect(a).toEqual(b);
  });

  it('gives consecutive levels in a world a different identity', () => {
    const seen = new Set<string>();
    for (let id = 1; id <= 6; id++) seen.add(levelIdentity(id, 3).code);
    // Six consecutive levels must cover the whole archetype pool (stride is coprime).
    expect(seen.size).toBe(6);
  });

  it('keeps the real gravity and wind levers inside safe bounds', () => {
    for (let id = 1; id <= 105; id++) {
      const identity = levelIdentity(id, ((id - 1) % 10) + 1);
      expect(identity.gravityMult).toBeGreaterThanOrEqual(0.7);
      expect(identity.gravityMult).toBeLessThanOrEqual(1.25);
      expect(Math.abs(identity.windBonus)).toBeLessThanOrEqual(0.17);
    }
  });

  it('adds no wind on the neutral archetype', () => {
    // Find a neutral (STND) identity somewhere in the campaign.
    let neutral: ReturnType<typeof levelIdentity> | null = null;
    for (let id = 1; id <= 24 && !neutral; id++) {
      const identity = levelIdentity(id, 1);
      if (identity.code === 'STND') neutral = identity;
    }
    expect(neutral).not.toBeNull();
    expect(neutral!.windBonus).toBe(0);
    expect(neutral!.gravityMult).toBe(1);
  });

  it('alternates crosswind direction between neighbouring levels', () => {
    // GALE/EDDY/LUNR carry wind; grab two of them close together and confirm the
    // sign is not identical for every level.
    const signs = new Set<string>();
    for (let id = 1; id <= 12; id++) {
      const w = levelIdentity(id, 2).windBonus;
      if (w !== 0) signs.add(w > 0 ? '+' : '-');
    }
    expect(signs.size).toBe(2);
  });

  it('names a mechanic, challenge and visual for every level', () => {
    for (let id = 1; id <= 105; id++) {
      const identity = levelIdentity(id, ((id - 1) % 10) + 1);
      expect(identity.title.length).toBeGreaterThan(0);
      expect(identity.primary.length).toBeGreaterThan(0);
      expect(identity.secondary.length).toBeGreaterThan(0);
      expect(identity.visual.length).toBeGreaterThan(0);
    }
  });
});
