import {
  GameModeId,
  LevelDefinition,
  LevelEnemy,
  LevelObjective,
  MaterialType,
  ModeRules,
  ProjectileType,
  WorldId,
} from '../types';
import { buildBlueprint, buildBossArena, computeStarThresholds, type StructureResult } from '../levels/worldBuilders';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  color: string;
  /** World the arena is drawn from (drives palette, hazards and music key). */
  worldId: WorldId;
  /** Total stars required before the mode unlocks (0 = always available). */
  starsRequired: number;
}

/**
 * The full PROJECT CHAOS play-list. Campaign and Daily Chaos are surfaced here
 * for a unified front-end but route to their own dedicated screens; the six
 * arcade modes (Boss Rush → Endless Chaos) are generated on demand below.
 */
export const GAME_MODES: GameModeDef[] = [
  {
    id: 'campaign',
    name: 'CAMPAIGN',
    tagline: '105-level main progression',
    description: 'The full 10-world war, secret sectors included. Every clear unlocks the next operation.',
    color: '#00f0ff',
    worldId: 1,
    starsRequired: 0,
  },
  {
    id: 'daily',
    name: 'DAILY CHAOS',
    tagline: 'A new deterministic anomaly every day',
    description: 'One seeded challenge per day. Clear it to extend your streak and bank bonus rewards.',
    color: '#ff3dc8',
    worldId: 10,
    starsRequired: 0,
  },
  {
    id: 'bossRush',
    name: 'BOSS RUSH',
    tagline: 'Consecutive boss encounters',
    description: 'Four bosses back to back with no respite. Every kill escalates the next tyrannical core.',
    color: '#f87171',
    worldId: 10,
    starsRequired: 12,
  },
  {
    id: 'survival',
    name: 'SURVIVAL',
    tagline: 'Endure escalating enemy waves',
    description: 'Hold the line for 90 seconds while reinforcement waves pile on. Ammo is finite — make each shot count.',
    color: '#34d399',
    worldId: 5,
    starsRequired: 6,
  },
  {
    id: 'precision',
    name: 'PRECISION',
    tagline: 'Limited ammunition challenges',
    description: 'A dense fortress, three shots, zero margin. Thread the basket and collapse it perfectly.',
    color: '#a855f7',
    worldId: 6,
    starsRequired: 18,
  },
  {
    id: 'destructionLab',
    name: 'DESTRUCTION LAB',
    tagline: 'Physics sandbox, no way to fail',
    description: 'An over-stocked test rig with endless ordnance. Experiment with chain reactions freely.',
    color: '#fbbf24',
    worldId: 3,
    starsRequired: 9,
  },
  {
    id: 'timeAttack',
    name: 'TIME ATTACK',
    tagline: 'Beat the clock',
    description: 'Demolish the objective before the countdown expires for a steep score bonus.',
    color: '#38bdf8',
    worldId: 7,
    starsRequired: 24,
  },
  {
    id: 'endless',
    name: 'ENDLESS CHAOS',
    tagline: 'Procedural war, infinite escalation',
    description: 'Generated waves that never stop getting harder. How deep into the chaos can you push?',
    color: '#ec4899',
    worldId: 9,
    starsRequired: 30,
  },
];

export function gameModeDef(modeId: GameModeId): GameModeDef {
  return GAME_MODES.find((m) => m.id === modeId) ?? GAME_MODES[0];
}

/** Per-world structural palettes reused by the mode generators. */
const MODE_PALETTES: Record<WorldId, { primary: MaterialType; secondary: MaterialType; accent: MaterialType }> = {
  1: { primary: 'wood', secondary: 'glass', accent: 'stone' },
  2: { primary: 'glass', secondary: 'crystal', accent: 'wood' },
  3: { primary: 'metal', secondary: 'stone', accent: 'wood' },
  4: { primary: 'glass', secondary: 'crystal', accent: 'metal' },
  5: { primary: 'metal', secondary: 'alloy', accent: 'energy' },
  6: { primary: 'stone', secondary: 'metal', accent: 'barrel' },
  7: { primary: 'energy', secondary: 'glass', accent: 'metal' },
  8: { primary: 'energy', secondary: 'alloy', accent: 'crystal' },
  9: { primary: 'crystal', secondary: 'energy', accent: 'alloy' },
  10: { primary: 'alloy', secondary: 'energy', accent: 'crystal' },
};

function assemble(
  modeId: GameModeId,
  worldId: WorldId,
  built: StructureResult,
  projectiles: ProjectileType[],
  objective: LevelObjective,
  rules: ModeRules,
  extra: Partial<LevelDefinition> = {}
): LevelDefinition {
  const def = gameModeDef(modeId);
  const enemies: LevelEnemy[] = built.enemies;
  return {
    id: 90000 + GAME_MODES.findIndex((m) => m.id === modeId),
    code: `ARCADE-${modeId.toUpperCase()}`,
    worldId,
    name: def.name,
    subtitle: def.tagline,
    difficulty: 4,
    projectiles,
    blocks: built.blocks,
    enemies,
    movingPlatforms: built.movingPlatforms,
    rotatingHazards: built.rotatingHazards,
    gravityZones: built.gravityZones,
    magneticZones: built.magneticZones,
    portals: built.portals,
    lavaHazards: built.lavaHazards,
    bonusCrystals: built.bonusCrystals,
    crushers: built.crushers,
    conveyors: built.conveyors,
    generators: built.generators,
    laserGates: built.laserGates,
    fuelTanks: built.fuelTanks,
    steamPipes: built.steamPipes,
    hooks: built.hooks,
    elevators: built.elevators,
    gears: built.gears,
    magnetRails: built.magnetRails,
    bridges: built.bridges,
    bonusObjective: def.tagline,
    objective,
    starThresholds: computeStarThresholds(built.blocks, enemies, projectiles.length),
    mode: modeId,
    rules,
    ...extra,
  };
}

function blueprintFor(worldId: WorldId, pattern: number, seed: number, rampT: number): StructureResult {
  const pal = MODE_PALETTES[worldId];
  const pool: Record<WorldId, LevelEnemy['type'][]> = {
    1: ['robo', 'robo', 'iron', 'explosive'],
    2: ['robo', 'shield', 'drone', 'explosive'],
    3: ['iron', 'shield', 'robo', 'explosive'],
    4: ['ice', 'robo', 'shield', 'drone'],
    5: ['magnetic', 'iron', 'shield', 'drone'],
    6: ['explosive', 'iron', 'titan', 'robo'],
    7: ['drone', 'invisible', 'shield', 'robo'],
    8: ['drone', 'magnetic', 'invisible', 'titan'],
    9: ['invisible', 'magnetic', 'titan', 'explosive'],
    10: ['titan', 'iron', 'shield', 'invisible', 'explosive', 'drone'],
  };
  return buildBlueprint(pattern, {
    id: 90000 + worldId,
    worldId,
    localIdx: 8,
    primary: pal.primary,
    secondary: pal.secondary,
    accent: pal.accent,
    enemyPool: pool[worldId],
    seed,
    rampT,
  });
}

/**
 * Generate the deterministic arena for an arcade mode. Campaign and Daily Chaos
 * are not generated here (they own their own pipelines).
 */
export function buildModeLevel(modeId: GameModeId): LevelDefinition {
  const def = gameModeDef(modeId);
  switch (modeId) {
    case 'bossRush': {
      const built = buildBossArena('CHAIN OVERLORD', 10, 360, 'alloy', 'energy', 'crystal', ['shield', 'titan', 'drone']);
      return assemble(
        modeId,
        10,
        built,
        ['blackhole', 'nuclear', 'lightning', 'drill', 'sonic', 'plasma'],
        { kind: 'boss', label: 'FELL EVERY BOSS IN THE CHAIN' },
        { bossRush: true, scoreMultiplier: 1.35 },
        { isBossLevel: true, surviveSeconds: 4 }
      );
    }
    case 'survival': {
      const built = blueprintFor(5, 6, 550011, 0.5);
      return assemble(
        modeId,
        5,
        built,
        ['magnetic', 'lightning', 'nuclear', 'drill', 'frost', 'plasma', 'sonic'],
        { kind: 'survive', label: 'SURVIVE 90 SECONDS OF WAVES' },
        {
          waves: { interval: 9, pool: ['robo', 'iron', 'drone', 'shield', 'explosive'], maxAlive: 7 },
          scoreMultiplier: 1.2,
        },
        { surviveSeconds: 90 }
      );
    }
    case 'precision': {
      const built = blueprintFor(6, 10, 660021, 0.7);
      return assemble(
        modeId,
        6,
        built,
        ['nuclear', 'drill', 'blackhole'],
        { kind: 'eliminate', label: 'ELIMINATE EVERY UNIT IN 3 SHOTS' },
        { scoreMultiplier: 1.5 }
      );
    }
    case 'destructionLab': {
      const built = blueprintFor(3, 11, 330031, 0.4);
      return assemble(
        modeId,
        3,
        built,
        ['nuclear', 'nuclear', 'drill', 'sonic', 'plasma', 'magnetic', 'lightning', 'frost', 'blackhole', 'nuclear', 'drill'],
        { kind: 'demolish', demolishPct: 90, label: 'DEMOLISH 90% OF THE TEST RIG' },
        { noFail: true, scoreMultiplier: 0.9 }
      );
    }
    case 'timeAttack': {
      const built = blueprintFor(7, 9, 770041, 0.6);
      return assemble(
        modeId,
        7,
        built,
        ['lightning', 'sonic', 'plasma', 'drill', 'nuclear'],
        { kind: 'eliminate', label: 'CLEAR THE SECTOR BEFORE TIME RUNS OUT' },
        { timeLimit: 75, scoreMultiplier: 1.4 }
      );
    }
    case 'endless': {
      const built = blueprintFor(9, 5, 990051, 0.8);
      return assemble(
        modeId,
        9,
        built,
        ['blackhole', 'lightning', 'nuclear', 'drill', 'sonic', 'plasma', 'magnetic', 'frost'],
        { kind: 'survive', label: 'HOLD THE LINE — ENDLESS ESCALATION' },
        {
          waves: {
            interval: 7,
            pool: ['robo', 'iron', 'drone', 'shield', 'invisible', 'magnetic', 'titan', 'explosive'],
            maxAlive: 9,
            hpScalePerWave: 0.18,
          },
          endless: true,
          scoreMultiplier: 1.6,
        },
        { surviveSeconds: 9999 }
      );
    }
    default: {
      // Campaign / Daily Chaos are not generated by this module — return a gentle
      // fallback arena so callers never receive undefined.
      const built = blueprintFor(1, 0, 101, 0.1);
      return assemble(
        'campaign',
        1,
        built,
        ['plasma', 'plasma', 'nuclear'],
        { kind: 'eliminate', label: 'ELIMINATE ALL ENEMY UNITS' },
        {}
      );
    }
  }
}

/** Level-id namespace used by arcade modes so they never collide with the campaign. */
export function modeLevelId(modeId: GameModeId): number {
  return 90000 + Math.max(0, GAME_MODES.findIndex((m) => m.id === modeId));
}
