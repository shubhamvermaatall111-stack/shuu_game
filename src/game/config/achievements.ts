import { AchievementDef, LevelProgress, LifetimeStats } from '../types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_strike',
    title: 'First Strike',
    description: 'Complete your first campaign level.',
    icon: 'Crosshair',
    color: '#00f0ff',
    rewardText: 'Neon Recruit Badge',
  },
  {
    id: 'sharpshooter',
    title: 'Precision Master',
    description: 'Earn 3 stars on 10 different levels.',
    icon: 'Star',
    color: '#facc15',
    rewardText: 'Gold Targeting Reticle',
  },
  {
    id: 'demolition_expert',
    title: 'Demolition Expert',
    description: 'Destroy 250 structural blocks.',
    icon: 'Flame',
    color: '#fb923c',
    rewardText: 'Shockwave Emblem',
  },
  {
    id: 'bot_hunter',
    title: 'Droid Annihilator',
    description: 'Defeat 100 enemy units across all worlds.',
    icon: 'Skull',
    color: '#f43f5e',
    rewardText: 'Hunter Protocol',
  },
  {
    id: 'ability_ace',
    title: 'Hyper Operator',
    description: 'Trigger 40 projectile special abilities.',
    icon: 'Zap',
    color: '#60a5fa',
    rewardText: 'Overcharge Core',
  },
  {
    id: 'boss_slayer',
    title: 'Commander Down',
    description: 'Defeat your first Boss Commander.',
    icon: 'ShieldAlert',
    color: '#ef4444',
    rewardText: 'Boss Slayer Crest',
  },
  {
    id: 'world_conqueror',
    title: 'Grid Conqueror',
    description: 'Defeat all 5 campaign Boss Commanders.',
    icon: 'Crown',
    color: '#facc15',
    rewardText: 'Omega Sovereign',
  },
  {
    id: 'chain_reaction',
    title: 'Cascade Architect',
    description: 'Reach a 6x destruction combo in a single shot.',
    icon: 'Sparkles',
    color: '#a855f7',
    rewardText: 'Chain Master',
  },
  {
    id: 'crystal_collector',
    title: 'Relic Seeker',
    description: 'Collect 25 bonus energy crystals.',
    icon: 'Gem',
    color: '#22d3ee',
    rewardText: 'Prisma Collector',
  },
  {
    id: 'arsenal_master',
    title: 'Full Spectrum',
    description: 'Fire all 8 unique futuristic projectile types.',
    icon: 'Orbit',
    color: '#34d399',
    rewardText: 'Omni-Launcher Title',
  },
  {
    id: 'daily_striker',
    title: 'Daily Striker',
    description: 'Complete a Daily Challenge mission.',
    icon: 'Calendar',
    color: '#ec4899',
    rewardText: 'Vanguard Token',
  },
  {
    id: 'legend_100',
    title: 'Century Legend',
    description: 'Complete all 100 main campaign levels.',
    icon: 'Trophy',
    color: '#facc15',
    rewardText: 'PROJECT CHAOS Immortal',
  },
  {
    id: 'chaos_engine',
    title: 'Chaos Engine',
    description: 'Accumulate 5000 total CHAOS score across your battles.',
    icon: 'Flame',
    color: '#f97316',
    rewardText: 'Overdrive Reactor Skin',
  },
  {
    id: 'chaos_legend',
    title: 'Apocalypse Herald',
    description: 'Accumulate 25000 total CHAOS score.',
    icon: 'Sparkles',
    color: '#ef4444',
    rewardText: 'Apocalypse Banner',
  },
];

export function evaluateNewAchievements(
  progress: Record<number, LevelProgress>,
  stats: LifetimeStats,
  alreadyUnlocked: string[]
): string[] {
  const unlockedSet = new Set(alreadyUnlocked);
  const newly: string[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      newly.push(id);
      unlockedSet.add(id);
    }
  };

  const completedEntries = Object.entries(progress).filter(([, p]) => p.completed);
  const completedMain = completedEntries.filter(([id]) => Number(id) >= 1 && Number(id) <= 100).length;
  const threeStarCount = completedEntries.filter(([, p]) => p.stars >= 3).length;
  const uniqueProjectiles = Object.values(stats.projectilesUsedTypes).filter((n) => n > 0).length;

  check('first_strike', completedEntries.length >= 1);
  check('sharpshooter', threeStarCount >= 10);
  check('demolition_expert', stats.totalBlocksDestroyed >= 250);
  check('bot_hunter', stats.totalEnemiesDefeated >= 100);
  check('ability_ace', stats.totalAbilitiesUsed >= 40);
  check('boss_slayer', stats.totalBossesDefeated >= 1);
  check('world_conqueror', stats.totalBossesDefeated >= 5);
  check('chain_reaction', stats.maxCombo >= 6);
  check('crystal_collector', stats.totalBonusCrystals >= 25);
  check('arsenal_master', uniqueProjectiles >= 8);
  check('daily_striker', stats.dailyCompletedDates.length >= 1);
  check('legend_100', completedMain >= 100);
  check('chaos_engine', stats.totalChaosScore >= 5000);
  check('chaos_legend', stats.totalChaosScore >= 25000);

  return newly;
}
