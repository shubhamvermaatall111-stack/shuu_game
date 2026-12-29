import { create } from 'zustand';
import {
  BASE_BIRD_TYPES,
  BirdStage,
  GameHudSnapshot,
  GameModeId,
  GameSettings,
  LevelProgress,
  LevelResult,
  LifetimeStats,
  ProjectileType,
  ScreenMode,
} from '../game/types';
import { evaluateNewAchievements } from '../game/config/achievements';
import { BIRD_EVOLVE_XP, BIRD_XP_PER_ABILITY, BIRD_XP_PER_SHOT, BIRD_XP_PER_WIN } from '../game/systems/birdEvolution';
import { gameBridge } from '../game/bridge/gameBridge';
import { soundEngine } from '../game/audio/soundEngine';
import {
  evaluateRewards,
  resolveOwnedBirds,
  type RewardContext,
  type RewardGrant,
  type Trophy,
} from '../game/systems/rewardSystem';

const STORAGE_KEY = 'nishaana_x_save_v1';

/** Maximum number of reserve (unlocked elite) birds a player may equip. */
export const MAX_LOADOUT = 2;

interface SavedData {
  progress: Record<number, LevelProgress>;
  unlockedLevel: number;
  achievements: string[];
  settings: GameSettings;
  stats: LifetimeStats;
  /** Elite birds the player has permanently unlocked. */
  unlockedBirds: ProjectileType[];
  /** Trophy ids earned (world completions + boss trophies). */
  trophies: string[];
  /** Elite birds equipped as reserve ammunition (appended to every level's queue). */
  loadout: ProjectileType[];
  /** Best score banked per arcade mode. */
  modeBest: Record<string, number>;
}

const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  sfxVolume: 0.72,
  musicVolume: 0.25,
  screenShake: true,
  trajectoryLength: 26,
  showTips: true,
};

const DEFAULT_STATS: LifetimeStats = {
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
};

/** Returns a new LifetimeStats with `amount` XP credited to one bird. */
function creditBirdXp(stats: LifetimeStats, type: ProjectileType, amount: number): LifetimeStats {
  const cur = stats.birdProgress[type] ?? { xp: 0, stage: 1 as BirdStage };
  return {
    ...stats,
    birdProgress: { ...stats.birdProgress, [type]: { ...cur, xp: cur.xp + amount } },
  };
}

/** Extracts a plain `{ type → stage }` map for pushing into the physics layer. */
export function buildBirdStages(stats: LifetimeStats): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [type, prog] of Object.entries(stats.birdProgress ?? {})) {
    out[type] = prog.stage;
  }
  return out;
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function defaultSave(): SavedData {
  return {
    progress: {},
    unlockedLevel: 1,
    achievements: [],
    settings: DEFAULT_SETTINGS,
    stats: DEFAULT_STATS,
    unlockedBirds: [...BASE_BIRD_TYPES],
    trophies: [],
    loadout: [],
    modeBest: {},
  };
}

function loadSavedData(): SavedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    // Save migration: base birds are always owned, and unknown/tampered ids are dropped.
    const unlockedBirds = Array.from(
      new Set<ProjectileType>([...BASE_BIRD_TYPES, ...((parsed.unlockedBirds ?? []) as ProjectileType[])])
    );
    const loadout = ((parsed.loadout ?? []) as ProjectileType[]).filter((t) => unlockedBirds.includes(t));
    return {
      progress: parsed.progress ?? {},
      unlockedLevel: Math.max(1, parsed.unlockedLevel ?? 1),
      achievements: parsed.achievements ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      stats: { ...DEFAULT_STATS, ...(parsed.stats ?? {}) },
      unlockedBirds,
      trophies: parsed.trophies ?? [],
      loadout: loadout.slice(0, MAX_LOADOUT),
      modeBest: parsed.modeBest ?? {},
    };
  } catch {
    return defaultSave();
  }
}

interface PersistSource {
  progress: Record<number, LevelProgress>;
  unlockedLevel: number;
  achievements: string[];
  settings: GameSettings;
  stats: LifetimeStats;
  unlockedBirds: ProjectileType[];
  trophies: string[];
  loadout: ProjectileType[];
  modeBest: Record<string, number>;
}

function persist(state: PersistSource) {
  const data: SavedData = {
    progress: state.progress,
    unlockedLevel: state.unlockedLevel,
    achievements: state.achievements,
    settings: state.settings,
    stats: state.stats,
    unlockedBirds: state.unlockedBirds,
    trophies: state.trophies,
    loadout: state.loadout,
    modeBest: state.modeBest,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

interface GameStoreState extends PersistSource {
  screen: ScreenMode;
  selectedWorld: number;
  currentLevelId: number;
  isDailyMode: boolean;
  /** Arcade mode currently queued to play ('campaign' = normal levels). */
  activeMode: GameModeId;
  settingsOpen: boolean;
  pauseOpen: boolean;
  recentAchievements: string[];
  recentRewards: RewardGrant | null;
  hud: GameHudSnapshot | null;
  lastResult: LevelResult | null;

  setScreen: (screen: ScreenMode) => void;
  setSelectedWorld: (worldId: number) => void;
  startLevel: (levelId: number, isDaily?: boolean) => void;
  startMode: (modeId: GameModeId) => void;
  setSettingsOpen: (open: boolean) => void;
  setPauseOpen: (open: boolean) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  setHud: (snap: GameHudSnapshot | null) => void;
  recordProjectileFired: (type: ProjectileType) => void;
  recordAbilityUsed: (type: ProjectileType) => void;
  addBirdXp: (type: ProjectileType, amount: number) => void;
  evolveBird: (type: ProjectileType) => void;
  getBirdStages: () => Record<string, number>;
  isBirdUnlocked: (type: ProjectileType) => boolean;
  toggleLoadoutBird: (type: ProjectileType) => void;
  completeLevel: (result: LevelResult, isBossLevel: boolean) => void;
  clearRecentAchievements: () => void;
  clearRecentRewards: () => void;
  unlockAllLevelsDev: () => void;
  resetAllProgress: () => void;
  isDailyCompletedToday: () => boolean;
}

const initial = loadSavedData();
soundEngine.configure(
  initial.settings.sfxEnabled,
  initial.settings.musicEnabled,
  initial.settings.sfxVolume,
  initial.settings.musicVolume
);

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'menu',
  selectedWorld: 1,
  currentLevelId: 1,
  isDailyMode: false,
  activeMode: 'campaign',
  settingsOpen: false,
  pauseOpen: false,
  recentAchievements: [],
  recentRewards: null,
  progress: initial.progress,
  unlockedLevel: initial.unlockedLevel,
  achievements: initial.achievements,
  settings: initial.settings,
  stats: initial.stats,
  unlockedBirds: initial.unlockedBirds,
  trophies: initial.trophies,
  loadout: initial.loadout,
  modeBest: initial.modeBest,
  hud: null,
  lastResult: null,

  setScreen: (screen) => set({ screen, pauseOpen: false }),

  setSelectedWorld: (worldId) => set({ selectedWorld: worldId }),

  startLevel: (levelId, isDaily = false) => {
    const worldId = isDaily ? 1 : Math.min(10, Math.ceil(levelId / 10));
    set({
      currentLevelId: levelId,
      isDailyMode: isDaily,
      activeMode: isDaily ? 'daily' : 'campaign',
      selectedWorld: worldId,
      screen: 'playing',
      pauseOpen: false,
      lastResult: null,
      recentAchievements: [],
      recentRewards: null,
    });
  },

  startMode: (modeId) => {
    set({
      currentLevelId: modeId === 'daily' ? 9999 : 0,
      isDailyMode: modeId === 'daily',
      activeMode: modeId,
      screen: 'playing',
      pauseOpen: false,
      lastResult: null,
      recentAchievements: [],
      recentRewards: null,
    });
  },

  setSettingsOpen: (open) => set({ settingsOpen: open }),

  setPauseOpen: (open) => set({ pauseOpen: open }),

  updateSettings: (partial) => {
    const nextSettings = { ...get().settings, ...partial };
    soundEngine.configure(
      nextSettings.sfxEnabled,
      nextSettings.musicEnabled,
      nextSettings.sfxVolume,
      nextSettings.musicVolume
    );
    persist({ ...get(), settings: nextSettings });
    set({ settings: nextSettings });
  },

  setHud: (snap) => set({ hud: snap }),

  recordProjectileFired: (type) => {
    const state = get();
    const nextStats: LifetimeStats = creditBirdXp(
      {
        ...state.stats,
        totalShotsFired: state.stats.totalShotsFired + 1,
        projectilesUsedTypes: {
          ...state.stats.projectilesUsedTypes,
          [type]: (state.stats.projectilesUsedTypes[type] ?? 0) + 1,
        },
      },
      type,
      BIRD_XP_PER_SHOT
    );
    const newly = evaluateNewAchievements(state.progress, nextStats, state.achievements);
    const nextAch = newly.length ? [...state.achievements, ...newly] : state.achievements;
    persist({ ...state, achievements: nextAch, stats: nextStats });
    set({ stats: nextStats, achievements: nextAch });
  },

  recordAbilityUsed: (type) => {
    const state = get();
    const nextStats: LifetimeStats = creditBirdXp(
      { ...state.stats, totalAbilitiesUsed: state.stats.totalAbilitiesUsed + 1 },
      type,
      BIRD_XP_PER_ABILITY
    );
    const newly = evaluateNewAchievements(state.progress, nextStats, state.achievements);
    const nextAch = newly.length ? [...state.achievements, ...newly] : state.achievements;
    persist({ ...state, achievements: nextAch, stats: nextStats });
    set({ stats: nextStats, achievements: nextAch });
  },

  addBirdXp: (type, amount) => {
    const state = get();
    const nextStats = creditBirdXp(state.stats, type, amount);
    persist({ ...state, stats: nextStats });
    set({ stats: nextStats });
  },

  evolveBird: (type) => {
    const state = get();
    const cur = state.stats.birdProgress[type] ?? { xp: 0, stage: 1 as BirdStage };
    const needed = cur.stage <= 1 ? BIRD_EVOLVE_XP[0] : cur.stage === 2 ? BIRD_EVOLVE_XP[1] : Number.POSITIVE_INFINITY;
    // Requires the full XP cost banked — spending it advances the bird one stage.
    if (cur.stage >= 3 || cur.xp < needed) return;
    const nextStats: LifetimeStats = {
      ...state.stats,
      birdProgress: { ...state.stats.birdProgress, [type]: { xp: cur.xp - needed, stage: (cur.stage + 1) as BirdStage } },
    };
    persist({ ...state, stats: nextStats });
    set({ stats: nextStats });
    gameBridge.setBirdStages(buildBirdStages(nextStats));
  },

  getBirdStages: () => buildBirdStages(get().stats),

  isBirdUnlocked: (type) => {
    const state = get();
    return resolveOwnedBirds(rewardContext(state)).includes(type);
  },

  toggleLoadoutBird: (type) => {
    const state = get();
    const owned = resolveOwnedBirds(rewardContext(state));
    if (!owned.includes(type)) return;
    const equipped = state.loadout.includes(type);
    if (equipped) {
      const next = state.loadout.filter((t) => t !== type);
      persist({ ...state, loadout: next });
      set({ loadout: next });
      return;
    }
    if (state.loadout.length >= MAX_LOADOUT) return;
    const next = [...state.loadout, type];
    persist({ ...state, loadout: next });
    set({ loadout: next });
  },

  completeLevel: (result, isBossLevel) => {
    const state = get();
    const prev = state.progress[result.levelId];
    const isNewBest = result.isArcade
      ? result.won && result.score > (state.modeBest[state.activeMode] ?? 0)
      : !prev || result.score > prev.bestScore;
    const enriched: LevelResult = { ...result, isNewBest };

    const nextProgress = { ...state.progress };
    if (!result.isDaily && !result.isArcade) {
      nextProgress[result.levelId] = {
        completed: (prev?.completed ?? false) || result.won,
        stars: Math.max(prev?.stars ?? 0, result.won ? result.stars : 0),
        bestScore: Math.max(prev?.bestScore ?? 0, result.won ? result.score : 0),
        bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, result.won ? result.accuracy : 0),
        bestDestruction: Math.max(prev?.bestDestruction ?? 0, result.won ? result.destructionPct : 0),
        attempts: (prev?.attempts ?? 0) + 1,
      };
    }

    const nextUnlocked =
      result.won && !result.isDaily && !result.isArcade
        ? Math.min(105, Math.max(state.unlockedLevel, result.levelId + 1))
        : state.unlockedLevel;

    // Arcade modes bank a best score per mode instead of campaign progress.
    const nextModeBest = { ...state.modeBest };
    if (result.isArcade && result.won && state.activeMode) {
      nextModeBest[state.activeMode] = Math.max(nextModeBest[state.activeMode] ?? 0, result.score);
    }

    const today = getTodayKey();
    const dailyDates = [...state.stats.dailyCompletedDates];
    let dailyStreak = state.stats.dailyStreak;
    if (result.won && result.isDaily && !dailyDates.includes(today)) {
      dailyDates.push(today);
      dailyStreak += 1;
    }

    let nextStats: LifetimeStats = {
      ...state.stats,
      totalScore: state.stats.totalScore + (result.won ? result.score : 0),
      totalBlocksDestroyed:
        state.stats.totalBlocksDestroyed + Math.round((result.destructionPct / 100) * 12),
      totalEnemiesDefeated: state.stats.totalEnemiesDefeated + result.enemiesDefeated,
      totalBossesDefeated: state.stats.totalBossesDefeated + (result.won && isBossLevel ? 1 : 0),
      maxCombo: Math.max(state.stats.maxCombo, result.maxCombo),
      totalBonusCrystals: state.stats.totalBonusCrystals + result.bonusCollected,
      totalChaosScore: state.stats.totalChaosScore + (result.won ? result.chaosScore ?? 0 : 0),
      dailyCompletedDates: dailyDates,
      dailyStreak,
    };

    // Winning a level grants bonus evolution XP to every bird the player fired.
    if (result.won && result.projectileTypes) {
      for (const t of result.projectileTypes) nextStats = creditBirdXp(nextStats, t, BIRD_XP_PER_WIN);
    }

    const newly = evaluateNewAchievements(nextProgress, nextStats, state.achievements);
    const nextAch = newly.length ? [...state.achievements, ...newly] : state.achievements;

    // Evolution of the reward track — unlock elite birds & trophies earned by the
    // updated profile so newly-met requirements are granted the moment they land.
    const grant = evaluateRewards({
      progress: nextProgress,
      stats: nextStats,
      unlockedLevel: nextUnlocked,
      achievements: nextAch,
      unlockedBirds: state.unlockedBirds,
      trophies: state.trophies,
    });
    const nextBirds = grant.birds.length
      ? Array.from(new Set<ProjectileType>([...state.unlockedBirds, ...grant.birds]))
      : state.unlockedBirds;
    const nextTrophies = grant.trophies.length
      ? [...state.trophies, ...grant.trophies.map((t) => t.id)]
      : state.trophies;
    const hasRewards = grant.birds.length > 0 || grant.trophies.length > 0;

    persist({
      progress: nextProgress,
      unlockedLevel: nextUnlocked,
      achievements: nextAch,
      settings: state.settings,
      stats: nextStats,
      unlockedBirds: nextBirds,
      trophies: nextTrophies,
      loadout: state.loadout,
      modeBest: nextModeBest,
    });

    set({
      progress: nextProgress,
      unlockedLevel: nextUnlocked,
      stats: nextStats,
      achievements: nextAch,
      unlockedBirds: nextBirds,
      trophies: nextTrophies,
      modeBest: nextModeBest,
      recentAchievements: newly,
      recentRewards: hasRewards ? grant : null,
      lastResult: enriched,
      screen: result.won ? 'victory' : 'failure',
      pauseOpen: false,
    });
  },

  clearRecentAchievements: () => set({ recentAchievements: [] }),

  clearRecentRewards: () => set({ recentRewards: null }),

  unlockAllLevelsDev: () => {
    const state = get();
    const allBirds = resolveOwnedBirds({
      progress: state.progress,
      stats: state.stats,
      unlockedLevel: 105,
      achievements: state.achievements,
      unlockedBirds: state.unlockedBirds,
      trophies: state.trophies,
    });
    const unlockedBirds = Array.from(
      new Set<ProjectileType>([...allBirds, ...(Object.keys(state.stats.projectilesUsedTypes) as ProjectileType[])])
    );
    persist({ ...state, unlockedLevel: 105, unlockedBirds });
    set({ unlockedLevel: 105, unlockedBirds });
  },

  resetAllProgress: () => {
    const fresh = defaultSave();
    persist(fresh);
    set({
      progress: {},
      unlockedLevel: 1,
      achievements: [],
      recentAchievements: [],
      recentRewards: null,
      settings: DEFAULT_SETTINGS,
      stats: DEFAULT_STATS,
      unlockedBirds: fresh.unlockedBirds,
      trophies: [],
      loadout: [],
      modeBest: {},
    });
  },

  isDailyCompletedToday: () => {
    return get().stats.dailyCompletedDates.includes(getTodayKey());
  },
}));

/** Builds the read-only profile view the RewardSystem consumes. */
function rewardContext(state: PersistSource): RewardContext {
  return {
    progress: state.progress,
    stats: state.stats,
    unlockedLevel: state.unlockedLevel,
    achievements: state.achievements,
    unlockedBirds: state.unlockedBirds,
    trophies: state.trophies,
  };
}

export function getTotalStars(progress: Record<number, LevelProgress>): number {
  return Object.values(progress).reduce((sum, p) => sum + (p.stars || 0), 0);
}

export function getWorldCompletion(progress: Record<number, LevelProgress>, worldId: number) {
  const start = (worldId - 1) * 10 + 1;
  const end = worldId * 10;
  let completed = 0;
  let stars = 0;
  for (let i = start; i <= end; i++) {
    const p = progress[i];
    if (p?.completed) completed++;
    stars += p?.stars ?? 0;
  }
  return { completed, total: 10, stars, maxStars: 30 };
}

export type { Trophy, RewardGrant };
