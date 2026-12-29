import { describe, it, expect } from 'vitest';
import { ALL_LEVELS, MAIN_CAMPAIGN_LEVELS, SECRET_LEVELS, getDailyChallengeLevel, getLevelsByWorld } from '../game/levels';
import { validateAllLevels } from '../game/validation/validateLevels';
import { WorldId } from '../game/types';

describe('PROJECT CHAOS Campaign & Level Validation', () => {
  it('provides at least 100 main campaign levels plus 5 secret bonus levels', () => {
    expect(MAIN_CAMPAIGN_LEVELS.length).toBe(100);
    expect(SECRET_LEVELS.length).toBe(5);
    expect(ALL_LEVELS.length).toBe(105);
  });

  it('organizes exactly 10 unique levels per world across 10 worlds', () => {
    for (let w = 1; w <= 10; w++) {
      const worldLevels = getLevelsByWorld(w as WorldId);
      expect(worldLevels.length).toBe(10);
      expect(worldLevels.every((l) => l.worldId === w)).toBe(true);
    }
  });

  it('includes at least 5 major campaign boss battles', () => {
    const campaignBosses = MAIN_CAMPAIGN_LEVELS.filter((l) => l.isBossLevel);
    expect(campaignBosses.length).toBeGreaterThanOrEqual(5);
    for (const bossLvl of campaignBosses) {
      expect(bossLvl.enemies.some((e) => e.type === 'boss')).toBe(true);
    }
  });

  it('passes full structural, bounds, asset-reference, and uniqueness validation for all 105 levels', () => {
    const result = validateAllLevels(ALL_LEVELS);
    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('uses all 8 unique projectile types and all 10 enemy types across the campaign', () => {
    const seenProjectiles = new Set<string>();
    const seenEnemies = new Set<string>();
    for (const lvl of ALL_LEVELS) {
      lvl.projectiles.forEach((p) => seenProjectiles.add(p));
      lvl.enemies.forEach((e) => seenEnemies.add(e.type));
    }
    expect(seenProjectiles.size).toBe(8);
    expect(seenEnemies.size).toBe(10);
  });

  it('generates valid deterministic daily challenge levels by date', () => {
    const d1 = getDailyChallengeLevel(new Date('2026-12-21'));
    const d2 = getDailyChallengeLevel(new Date('2026-12-21'));
    const d3 = getDailyChallengeLevel(new Date('2026-12-22'));
    expect(d1.isDaily).toBe(true);
    expect(d1.name).toBe(d2.name);
    expect(d1.blocks).toEqual(d2.blocks);
    expect(d1.name).not.toBe(d3.name);
  });
});
