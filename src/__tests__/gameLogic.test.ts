import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateStars, computeBlockHp, ENEMIES, MATERIALS, PROJECTILE_LIST, WORLD_LIST } from '../game/config/constants';
import { evaluateNewAchievements } from '../game/config/achievements';
import { LifetimeStats, LevelProgress } from '../game/types';

describe('PROJECT CHAOS Core Systems & Asset Integrity', () => {
  it('calculates star ratings accurately against thresholds', () => {
    const t: [number, number, number] = [5000, 12000, 20000];
    expect(calculateStars(3000, t)).toBe(1);
    expect(calculateStars(5000, t)).toBe(1);
    expect(calculateStars(12000, t)).toBe(2);
    expect(calculateStars(25000, t)).toBe(3);
  });

  it('scales material durability realistically by size and material type', () => {
    const glassHp = computeBlockHp('glass', 20, 80);
    const woodHp = computeBlockHp('wood', 20, 80);
    const metalHp = computeBlockHp('metal', 20, 80);
    const alloyHp = computeBlockHp('alloy', 20, 80);
    expect(glassHp).toBeLessThan(woodHp);
    expect(woodHp).toBeLessThan(metalHp);
    expect(metalHp).toBeLessThan(alloyHp);
  });

  it('unlocks achievements based on progress and lifetime stats', () => {
    const progress: Record<number, LevelProgress> = {
      1: { completed: true, stars: 3, bestScore: 22000, bestAccuracy: 100, bestDestruction: 85, attempts: 1 },
    };
    const stats: LifetimeStats = {
      totalScore: 22000,
      totalBlocksDestroyed: 260,
      totalEnemiesDefeated: 105,
      totalBossesDefeated: 1,
      totalShotsFired: 12,
      totalAbilitiesUsed: 42,
      maxCombo: 7,
      totalBonusCrystals: 26,
      dailyCompletedDates: ['2026-12-21'],
      dailyStreak: 1,
      projectilesUsedTypes: {
        plasma: 1, nuclear: 1, lightning: 1, magnetic: 1, frost: 1, sonic: 1, drill: 1, blackhole: 1,
      },
      birdProgress: {},
    };
    const newly = evaluateNewAchievements(progress, stats, []);
    expect(newly).toContain('first_strike');
    expect(newly).toContain('demolition_expert');
    expect(newly).toContain('bot_hunter');
    expect(newly).toContain('ability_ace');
    expect(newly).toContain('boss_slayer');
    expect(newly).toContain('chain_reaction');
    expect(newly).toContain('crystal_collector');
    expect(newly).toContain('arsenal_master');
    expect(newly).toContain('daily_striker');
  });

  it('verifies every single declared PNG asset exists in public/assets/', () => {
    const pubRoot = resolve(process.cwd(), 'public');
    for (const p of PROJECTILE_LIST) {
      expect(existsSync(resolve(pubRoot, p.asset.replace(/^\.\//, ''))), `Missing ${p.asset}`).toBe(true);
    }
    for (const e of Object.values(ENEMIES)) {
      expect(existsSync(resolve(pubRoot, e.asset.replace(/^\.\//, ''))), `Missing ${e.asset}`).toBe(true);
    }
    for (const m of Object.values(MATERIALS)) {
      expect(existsSync(resolve(pubRoot, m.asset.replace(/^\.\//, ''))), `Missing ${m.asset}`).toBe(true);
    }
    for (const w of WORLD_LIST) {
      expect(existsSync(resolve(pubRoot, w.bgAsset.replace(/^\.\//, ''))), `Missing ${w.bgAsset}`).toBe(true);
    }
    expect(existsSync(resolve(pubRoot, 'assets/launcher/launcher-base.png'))).toBe(true);
  });
});
