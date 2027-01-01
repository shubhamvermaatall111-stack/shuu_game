import { describe, it, expect } from 'vitest';
import { PROJECTILE_LIST, PROJECTILES } from '../game/config/constants';
import { birdMaxEnergy } from '../game/systems/birdEvolution';
import { ALL_LEVELS } from '../game/levels';
import { directDifficulty } from '../game/systems/difficultyDirector';

describe('Per-bird energy levels & fair boss scaling', () => {
  it('gives birds distinct energy pools instead of a single shared value', () => {
    const energies = PROJECTILE_LIST.map((p) => p.energy);
    for (const p of PROJECTILE_LIST) {
      expect(p.energy).toBeGreaterThanOrEqual(80);
      expect(p.energy).toBeLessThanOrEqual(250);
    }
    // Must have real variety across the roster
    expect(new Set(energies).size).toBeGreaterThanOrEqual(10);
    // Heavy/elite warheads carry meaningfully more energy than fast scouts
    expect(PROJECTILES.nuclear.energy).toBeGreaterThan(PROJECTILES.lightning.energy);
    expect(PROJECTILES.blackhole.energy).toBeGreaterThan(PROJECTILES.plasma.energy);
    expect(PROJECTILES.titan.energy).toBeGreaterThan(PROJECTILES.phantom.energy);
  });

  it('scales each bird energy pool upward with Evolution Lab stage', () => {
    for (const p of PROJECTILE_LIST) {
      const s1 = birdMaxEnergy(p, 1);
      const s2 = birdMaxEnergy(p, 2);
      const s3 = birdMaxEnergy(p, 3);
      expect(s1).toBe(p.energy);
      expect(s2).toBeGreaterThan(s1);
      expect(s3).toBeGreaterThan(s2);
    }
  });

  it('keeps Level 10-10 boss HP reasonably scaled for 8 projectiles', () => {
    const l100 = ALL_LEVELS.find((l) => l.code === '10-10')!;
    const boss = l100.enemies.find((e) => e.type === 'boss')!;
    const diff = directDifficulty(l100.id);
    const maxHp = Math.round((boss.hpOverride ?? 300) * diff.enemyHpScale);
    // Previously 1,400–1,666 HP; now comfortably under 1,050 HP so 8 shots can kill it cleanly
    expect(maxHp).toBeLessThan(1050);
    expect(maxHp).toBeGreaterThan(600);
  });
});
