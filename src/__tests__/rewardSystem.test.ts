import { describe, it, expect } from 'vitest';
import { BASE_BIRD_TYPES, LifetimeStats, LevelProgress, ProjectileType } from '../game/types';
import {
  BIRD_UNLOCKS,
  earnedTrophyIds,
  evaluateRewards,
  isWorldCompleted,
  resolveOwnedBirds,
  totalStars,
  type RewardContext,
} from '../game/systems/rewardSystem';

function mkStats(partial: Partial<LifetimeStats> = {}): LifetimeStats {
  return {
    totalScore: 0,
    totalBlocksDestroyed: 0,
    totalEnemiesDefeated: 0,
    totalBossesDefeated: 0,
    totalShotsFired: 0,
    totalAbilitiesUsed: 0,
    maxCombo: 0,
    totalBonusCrystals: 0,
    totalChaosScore: 0,
    dailyCompletedDates: [],
    dailyStreak: 0,
    projectilesUsedTypes: {},
    birdProgress: {},
    ...partial,
  };
}

/** Build a progress map: every entry completed with the given stars. */
function mkProgress(entries: Array<[number, number]>): Record<number, LevelProgress> {
  const out: Record<number, LevelProgress> = {};
  for (const [id, stars] of entries) {
    out[id] = { completed: true, stars, bestScore: 1000, bestAccuracy: 100, bestDestruction: 100, attempts: 1 };
  }
  return out;
}

/** Deterministic full-clear of a given world (10 levels) awarding 3★ each. */
function clearWorld(worldId: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) out.push([(worldId - 1) * 10 + 1 + i, 3]);
  return out;
}

function ctx(partial: Partial<RewardContext> = {}): RewardContext {
  return {
    progress: {},
    stats: mkStats(),
    unlockedLevel: 1,
    achievements: [],
    unlockedBirds: [...BASE_BIRD_TYPES],
    trophies: [],
    ...partial,
  };
}

describe('PROJECT CHAOS RewardSystem', () => {
  it('starts a fresh profile with exactly the eight base birds and no trophies', () => {
    const owned = resolveOwnedBirds(ctx());
    expect(owned.sort()).toEqual([...BASE_BIRD_TYPES].sort());
    expect(earnedTrophyIds(ctx())).toHaveLength(0);
    const grant = evaluateRewards(ctx());
    expect(grant.birds).toHaveLength(0);
    expect(grant.trophies).toHaveLength(0);
  });

  it('unlocks PHANTOM only once World 2 is fully cleared', () => {
    expect(isWorldCompleted(mkProgress(clearWorld(2)), 2)).toBe(true);
    const partial = ctx({ progress: mkProgress(clearWorld(2).slice(0, 9)) });
    expect(evaluateRewards(partial).birds).not.toContain('phantom');
    const full = ctx({ progress: mkProgress(clearWorld(2)) });
    expect(evaluateRewards(full).birds).toContain('phantom');
  });

  it('unlocks TITAN at three bosses and EMP at six bosses', () => {
    expect(evaluateRewards(ctx({ stats: mkStats({ totalBossesDefeated: 2 }) })).birds).not.toContain('titan');
    expect(evaluateRewards(ctx({ stats: mkStats({ totalBossesDefeated: 3 }) })).birds).toContain('titan');
    expect(evaluateRewards(ctx({ stats: mkStats({ totalBossesDefeated: 5 }) })).birds).not.toContain('emp');
    expect(evaluateRewards(ctx({ stats: mkStats({ totalBossesDefeated: 6 }) })).birds).toContain('emp');
  });

  it('unlocks NOVA at 45★ and CHRONO at 75★', () => {
    const fifteen = mkProgress(Array.from({ length: 15 }, (_, i) => [i + 1, 3] as [number, number]));
    expect(totalStars(fifteen)).toBe(45);
    expect(evaluateRewards(ctx({ progress: fifteen })).birds).toContain('nova');
    expect(evaluateRewards(ctx({ progress: fifteen })).birds).not.toContain('chrono');

    const twentyFive = mkProgress(Array.from({ length: 25 }, (_, i) => [i + 1, 3] as [number, number]));
    expect(totalStars(twentyFive)).toBe(75);
    expect(evaluateRewards(ctx({ progress: twentyFive })).birds).toContain('chrono');
  });

  it('never re-grants a bird the profile already owns', () => {
    const alreadyOwned: ProjectileType[] = [...BASE_BIRD_TYPES, 'phantom'];
    const full = ctx({ progress: mkProgress(clearWorld(2)), unlockedBirds: alreadyOwned });
    expect(evaluateRewards(full).birds).not.toContain('phantom');
    expect(resolveOwnedBirds(full)).toContain('phantom');
  });

  it('awards a boss trophy for the world finale and a world trophy for the full clear', () => {
    // Only the boss level (10) cleared.
    const bossOnly = mkProgress([[10, 2]]);
    expect(earnedTrophyIds(ctx({ progress: bossOnly }))).toContain('boss_1_trophy');
    expect(earnedTrophyIds(ctx({ progress: bossOnly }))).not.toContain('world_1_complete');

    // Every level of world 1 cleared.
    const cleared = mkProgress(clearWorld(1));
    const ids = earnedTrophyIds(ctx({ progress: cleared }));
    expect(ids).toContain('world_1_complete');
    expect(ids).toContain('boss_1_trophy');
  });

  it('reports trophy grants with full card metadata and excludes owned ids', () => {
    const cleared = ctx({ progress: mkProgress(clearWorld(1)) });
    const grant = evaluateRewards(cleared);
    const worldTrophy = grant.trophies.find((t) => t.id === 'world_1_complete');
    expect(worldTrophy).toBeDefined();
    expect(worldTrophy?.title).toContain('Neon Outpost');
    expect(worldTrophy?.color).toMatch(/^#/);

    const owned = ctx({ progress: mkProgress(clearWorld(1)), trophies: ['world_1_complete'] });
    expect(evaluateRewards(owned).trophies.some((t) => t.id === 'world_1_complete')).toBe(false);
  });

  it('exposes a blueprint (hint + requirement) for every elite bird', () => {
    const types = BIRD_UNLOCKS.map((d) => d.type);
    expect(types).toContain('meteor');
    for (const def of BIRD_UNLOCKS) {
      expect(def.hint.length).toBeGreaterThan(0);
      expect(def.requirement.length).toBeGreaterThan(0);
    }
  });
});
