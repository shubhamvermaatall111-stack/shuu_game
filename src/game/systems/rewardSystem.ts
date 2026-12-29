import { BASE_BIRD_TYPES, LevelProgress, LifetimeStats, ProjectileType } from '../types';

/**
 * PROJECT CHAOS — RewardSystem
 *
 * The single source of truth for everything the player *earns*: elite bird
 * unlocks, world-completion trophies and boss trophies. It is pure and
 * data-driven so the store, the UI and the test-suite all agree on exactly what
 * a given save profile has unlocked.
 */

export interface RewardContext {
  progress: Record<number, LevelProgress>;
  stats: LifetimeStats;
  /** Highest campaign level the player has unlocked (1..105). */
  unlockedLevel: number;
  achievements: string[];
  /** Birds already owned — returned unlocks exclude these. */
  unlockedBirds: ProjectileType[];
  /** Trophy ids already owned. */
  trophies: string[];
}

export interface Trophy {
  id: string;
  title: string;
  description: string;
  /** lucide-react icon name. */
  icon: string;
  color: string;
}

export interface BirdUnlockDef {
  type: ProjectileType;
  /** Short teaser shown on the locked card. */
  hint: string;
  /** True once the profile satisfies the unlock requirement. */
  condition: (ctx: RewardContext) => boolean;
  /** Human readable requirement text for the locked card. */
  requirement: string;
}

// ── Shared math (kept local so RewardSystem stays dependency-free) ──────────

export function totalStars(progress: Record<number, LevelProgress>): number {
  return Object.values(progress).reduce((sum, p) => sum + (p.stars || 0), 0);
}

/** True when every one of a world's 10 campaign levels has been cleared. */
export function isWorldCompleted(progress: Record<number, LevelProgress>, worldId: number): boolean {
  const start = (worldId - 1) * 10 + 1;
  for (let i = start; i < start + 10; i++) {
    if (!progress[i]?.completed) return false;
  }
  return true;
}

/** Count of worlds fully cleared (0..10). */
export function completedWorlds(progress: Record<number, LevelProgress>): number[] {
  const out: number[] = [];
  for (let w = 1; w <= 10; w++) if (isWorldCompleted(progress, w)) out.push(w);
  return out;
}

// ── Elite bird unlock blueprints ────────────────────────────────────────────

export const BIRD_UNLOCKS: BirdUnlockDef[] = [
  {
    type: 'phantom',
    hint: 'Slip through walls like a ghost.',
    requirement: 'Clear World 2 (levels 11-20)',
    condition: (ctx) => isWorldCompleted(ctx.progress, 2),
  },
  {
    type: 'titan',
    hint: 'A thunderous seismic warhead.',
    requirement: 'Defeat 3 world bosses',
    condition: (ctx) => ctx.stats.totalBossesDefeated >= 3,
  },
  {
    type: 'nova',
    hint: 'Split into a starburst cluster.',
    requirement: 'Earn 45 ★ total',
    condition: (ctx) => totalStars(ctx.progress) >= 45,
  },
  {
    type: 'gravity',
    hint: 'Invert the battlefield itself.',
    requirement: 'Clear World 4 (levels 31-40)',
    condition: (ctx) => isWorldCompleted(ctx.progress, 4),
  },
  {
    type: 'chrono',
    hint: 'Bend time to a crawl.',
    requirement: 'Earn 75 ★ total',
    condition: (ctx) => totalStars(ctx.progress) >= 75,
  },
  {
    type: 'mirage',
    hint: 'Weave phantom decoys.',
    requirement: 'Clear World 6 (levels 51-60)',
    condition: (ctx) => isWorldCompleted(ctx.progress, 6),
  },
  {
    type: 'emp',
    hint: 'Kill every enemy electronic system.',
    requirement: 'Defeat 6 world bosses',
    condition: (ctx) => ctx.stats.totalBossesDefeated >= 6,
  },
  {
    type: 'meteor',
    hint: 'A kinetic strike from orbit.',
    requirement: 'Clear World 8 (levels 71-80)',
    condition: (ctx) => isWorldCompleted(ctx.progress, 8),
  },
];

// ── Trophies ────────────────────────────────────────────────────────────────

const WORLD_NAMES = [
  'Neon Outpost',
  'Crystal Valley',
  'Industrial Ruins',
  'Frozen Frontier',
  'Magnetic Storm',
  'Volcanic Core',
  'Cyber City',
  'Gravity Lab',
  'Dark Dimension',
  'Final Frontier',
];

const WORLD_TROPHY_COLORS = [
  '#00f0ff',
  '#a855f7',
  '#f59e0b',
  '#38bdf8',
  '#818cf8',
  '#ff5722',
  '#ec4899',
  '#10b981',
  '#9333ea',
  '#facc15',
];

export function worldTrophy(worldId: number): Trophy {
  const name = WORLD_NAMES[worldId - 1] ?? `World ${worldId}`;
  return {
    id: `world_${worldId}_complete`,
    title: `${name} Liberated`,
    description: `Cleared all 10 sectors of World ${worldId}.`,
    icon: 'Crown',
    color: WORLD_TROPHY_COLORS[worldId - 1] ?? '#facc15',
  };
}

export function bossTrophy(worldId: number): Trophy {
  const name = WORLD_NAMES[worldId - 1] ?? `World ${worldId}`;
  return {
    id: `boss_${worldId}_trophy`,
    title: `${name} Boss Trophy`,
    description: `Tore down the World ${worldId} boss.`,
    icon: 'Skull',
    color: WORLD_TROPHY_COLORS[worldId - 1] ?? '#ef4444',
  };
}

/** Trophy ids the profile has *earned* (regardless of already-owned list). */
export function earnedTrophyIds(ctx: RewardContext): string[] {
  const ids: string[] = [];
  for (let w = 1; w <= 10; w++) {
    // A world boss is always fought on the world's final (10th) level.
    if (ctx.progress[w * 10]?.completed) ids.push(bossTrophy(w).id);
    if (isWorldCompleted(ctx.progress, w)) ids.push(worldTrophy(w).id);
  }
  return ids;
}

export function trophiesByIds(ids: string[]): Trophy[] {
  const out: Trophy[] = [];
  for (let w = 1; w <= 10; w++) {
    if (ids.includes(bossTrophy(w).id)) out.push(bossTrophy(w));
    if (ids.includes(worldTrophy(w).id)) out.push(worldTrophy(w));
  }
  return out;
}

// ── Evaluation ──────────────────────────────────────────────────────────────

export interface RewardGrant {
  birds: ProjectileType[];
  trophies: Trophy[];
}

/**
 * Compute everything newly earned by this profile: elite birds that just met
 * their requirement and trophies that aren't already owned.
 */
export function evaluateRewards(ctx: RewardContext): RewardGrant {
  const owned = new Set(ctx.unlockedBirds);
  const birds: ProjectileType[] = [];
  for (const def of BIRD_UNLOCKS) {
    if (!owned.has(def.type) && def.condition(ctx)) birds.push(def.type);
  }

  const ownedTrophies = new Set(ctx.trophies);
  const trophies = trophiesByIds(earnedTrophyIds(ctx)).filter((t) => !ownedTrophies.has(t.id));

  return { birds, trophies };
}

/** The complete set of birds a profile should own (base + earned elites). */
export function resolveOwnedBirds(ctx: RewardContext): ProjectileType[] {
  const owned = new Set<ProjectileType>(BASE_BIRD_TYPES);
  for (const b of ctx.unlockedBirds) owned.add(b);
  for (const def of BIRD_UNLOCKS) if (def.condition(ctx)) owned.add(def.type);
  return Array.from(owned);
}

export function unlockDefFor(type: ProjectileType): BirdUnlockDef | undefined {
  return BIRD_UNLOCKS.find((d) => d.type === type);
}
