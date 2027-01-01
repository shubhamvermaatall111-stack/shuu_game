import {
  BASE_BIRD_TYPES,
  LevelBlock,
  LevelDefinition,
  LevelEnemy,
  LevelObjective,
  MaterialType,
  ModeRules,
  ProjectileType,
  EnemyType,
  WorldId,
} from '../types';
import { buildBlueprint, buildBossArena, computeStarThresholds } from './worldBuilders';
import { assignAiRoles } from '../systems/enemyAI';
import { GROUND_Y, WORLD_WIDTH } from '../config/constants';
import { WORLD_DESIGNS, type LevelDesign } from './levelDesigns';
import { buildStructure } from '../systems/levelStructure';
import { buildFormation } from '../systems/enemyFormations';
import { buildHazardsAndMachinery, type HazardBuild } from '../systems/levelHazards';

/**
 * Resolve a level's primary objective, defaulting to the classic full wipe so
 * every level (including older/dynamic ones) always has a valid win condition.
 */
export function resolveLevelObjective(level: LevelDefinition): LevelObjective {
  return level.objective ?? { kind: 'eliminate', label: 'ELIMINATE ALL ENEMY UNITS' };
}

interface WorldTemplate {
  worldId: WorldId;
  prefix: string;
  primary: MaterialType;
  secondary: MaterialType;
  accent: MaterialType;
  enemyPool: EnemyType[];
  projectileSets: ProjectileType[][];
  levelNames: string[];
  boss?: {
    name: string;
    hp: number;
    escorts: EnemyType[];
  };
}

const WORLD_TEMPLATES: WorldTemplate[] = [
  {
    worldId: 1,
    prefix: 'NO',
    primary: 'wood',
    secondary: 'glass',
    accent: 'stone',
    enemyPool: ['robo', 'robo', 'iron', 'explosive'],
    projectileSets: [
      ['plasma', 'plasma', 'plasma'],
      ['plasma', 'plasma', 'nuclear'],
      ['plasma', 'lightning', 'plasma'],
      ['plasma', 'sonic', 'plasma', 'nuclear'],
      ['plasma', 'nuclear', 'lightning', 'plasma'],
    ],
    levelNames: [
      'Signal Relay', 'Neon Watchtower', 'Twin Beacons', 'Glass Corridor', 'Circuit Dominoes',
      'Sector Gate', 'Plasma Vault', 'Outpost Bridge', 'Relay Spire', 'Alpha Bastion',
    ],
  },
  {
    worldId: 2,
    prefix: 'CV',
    primary: 'glass',
    secondary: 'crystal',
    accent: 'wood',
    enemyPool: ['robo', 'shield', 'drone', 'explosive'],
    projectileSets: [
      ['plasma', 'sonic', 'lightning', 'plasma'],
      ['lightning', 'drill', 'plasma', 'nuclear'],
      ['sonic', 'plasma', 'nuclear', 'lightning'],
      ['magnetic', 'lightning', 'sonic', 'drill'],
      ['drill', 'nuclear', 'lightning', 'plasma', 'sonic'],
    ],
    levelNames: [
      'Prism Entry', 'Refraction Arch', 'Shatter Cascade', 'Twin Geodes', 'Amethyst Hall',
      'Echo Pillars', 'Crystal Atrium', 'Quartz Rampart', 'Luminous Ridge', 'Prism Monarch',
    ],
    boss: { name: 'PRISM WARDEN', hp: 290, escorts: ['shield', 'robo', 'drone', 'explosive'] },
  },
  {
    worldId: 3,
    prefix: 'IR',
    primary: 'metal',
    secondary: 'stone',
    accent: 'wood',
    enemyPool: ['iron', 'shield', 'robo', 'explosive'],
    projectileSets: [
      ['drill', 'nuclear', 'plasma', 'lightning'],
      ['magnetic', 'drill', 'nuclear', 'sonic'],
      ['nuclear', 'magnetic', 'lightning', 'drill', 'plasma'],
      ['sonic', 'drill', 'magnetic', 'nuclear'],
      ['drill', 'magnetic', 'frost', 'nuclear', 'lightning'],
    ],
    levelNames: [
      'Smelter Dock', 'Turbine Alley', 'Alloy Foundry', 'Crusher Deck', 'Scrap Dominoes',
      'Piston Bridge', 'Steel Citadel', 'Boiler Core', 'Iron Rampart', 'Foundry Overdrive',
    ],
  },
  {
    worldId: 4,
    prefix: 'FF',
    primary: 'glass',
    secondary: 'crystal',
    accent: 'metal',
    enemyPool: ['ice', 'robo', 'shield', 'drone'],
    projectileSets: [
      ['frost', 'sonic', 'plasma', 'nuclear'],
      ['frost', 'drill', 'lightning', 'sonic'],
      ['frost', 'magnetic', 'nuclear', 'plasma', 'frost'],
      ['frost', 'lightning', 'drill', 'nuclear'],
      ['frost', 'sonic', 'blackhole', 'nuclear', 'drill'],
    ],
    levelNames: [
      'Glacier Gate', 'Cryo Outpost', 'Ice Slideway', 'Permafrost Arch', 'Frost Dominoes',
      'Aurora Spire', 'Shiver Vault', 'Polar Bridge', 'Subzero Keep', 'Cryo Sovereign',
    ],
    boss: { name: 'CRYO VALKYRIE', hp: 330, escorts: ['ice', 'shield', 'drone', 'ice'] },
  },
  {
    worldId: 5,
    prefix: 'MS',
    primary: 'metal',
    secondary: 'alloy',
    accent: 'energy',
    enemyPool: ['magnetic', 'iron', 'shield', 'drone'],
    projectileSets: [
      ['magnetic', 'lightning', 'drill', 'nuclear'],
      ['magnetic', 'sonic', 'plasma', 'magnetic'],
      ['magnetic', 'lightning', 'nuclear', 'drill', 'frost'],
      ['magnetic', 'blackhole', 'lightning', 'drill'],
      ['magnetic', 'nuclear', 'lightning', 'sonic', 'drill'],
    ],
    levelNames: [
      'Flux Perimeter', 'Coil Array', 'Dipole Bridge', 'Arc Tower', 'Polar Dominoes',
      'Induction Hall', 'Storm Spire', 'Tesla Vault', 'Mag-Rail Keep', 'Ion Tempest',
    ],
  },
  {
    worldId: 6,
    prefix: 'VC',
    primary: 'stone',
    secondary: 'metal',
    accent: 'barrel',
    enemyPool: ['explosive', 'iron', 'titan', 'robo'],
    projectileSets: [
      ['nuclear', 'sonic', 'drill', 'plasma'],
      ['frost', 'nuclear', 'lightning', 'drill'],
      ['nuclear', 'magnetic', 'blackhole', 'sonic', 'nuclear'],
      ['drill', 'nuclear', 'frost', 'lightning'],
      ['blackhole', 'nuclear', 'drill', 'sonic', 'lightning'],
    ],
    levelNames: [
      'Magma Rim', 'Cinder Gate', 'Blast Furnace', 'Obsidian Arch', 'Fuel Cascade',
      'Caldera Bridge', 'Ember Spire', 'Basalt Fortress', 'Pyro Reactor', 'Core Behemoth',
    ],
    boss: { name: 'IGNIS TITAN', hp: 390, escorts: ['explosive', 'iron', 'drone', 'explosive'] },
  },
  {
    worldId: 7,
    prefix: 'CC',
    primary: 'energy',
    secondary: 'glass',
    accent: 'metal',
    enemyPool: ['drone', 'invisible', 'shield', 'robo'],
    projectileSets: [
      ['lightning', 'sonic', 'plasma', 'drill'],
      ['blackhole', 'lightning', 'sonic', 'nuclear'],
      ['drill', 'magnetic', 'lightning', 'frost', 'plasma'],
      ['sonic', 'blackhole', 'lightning', 'nuclear'],
      ['lightning', 'drill', 'sonic', 'magnetic', 'nuclear'],
    ],
    levelNames: [
      'Neon Overpass', 'Skyline Stack', 'Hologram Court', 'Drone Nest', 'Data Dominoes',
      'Apex Elevator', 'Cyber Spire', 'Synth Atrium', 'Penthouse Grid', 'Mainframe Peak',
    ],
  },
  {
    worldId: 8,
    prefix: 'GL',
    primary: 'energy',
    secondary: 'alloy',
    accent: 'crystal',
    enemyPool: ['drone', 'magnetic', 'invisible', 'titan'],
    projectileSets: [
      ['sonic', 'plasma', 'blackhole', 'lightning'],
      ['magnetic', 'frost', 'drill', 'nuclear'],
      ['blackhole', 'sonic', 'lightning', 'drill', 'plasma'],
      ['plasma', 'blackhole', 'magnetic', 'nuclear'],
      ['blackhole', 'lightning', 'sonic', 'frost', 'nuclear'],
    ],
    levelNames: [
      'Orbit Dock', 'Zero-G Bay', 'Buoyancy Well', 'Inverted Arch', 'Vector Cascade',
      'Inertia Chamber', 'Quantum Spire', 'Pendulum Vault', 'Tensor Citadel', 'Gravity Warden',
    ],
    boss: { name: 'VECTOR PRIME', hp: 430, escorts: ['magnetic', 'invisible', 'drone', 'shield'] },
  },
  {
    worldId: 9,
    prefix: 'DD',
    primary: 'crystal',
    secondary: 'energy',
    accent: 'alloy',
    enemyPool: ['invisible', 'magnetic', 'titan', 'explosive'],
    projectileSets: [
      ['blackhole', 'lightning', 'nuclear', 'drill'],
      ['blackhole', 'magnetic', 'sonic', 'frost'],
      ['blackhole', 'drill', 'lightning', 'nuclear', 'plasma'],
      ['sonic', 'blackhole', 'frost', 'nuclear'],
      ['blackhole', 'nuclear', 'lightning', 'magnetic', 'drill'],
    ],
    levelNames: [
      'Rift Crossing', 'Phase Gate', 'Shadow Atrium', 'Void Bridge', 'Eclipse Columns',
      'Warp Conduit', 'Phantom Spire', 'Abyssal Vault', 'Event Horizon', 'Singularity Sanctum',
    ],
  },
  {
    worldId: 10,
    prefix: 'FFX',
    primary: 'alloy',
    secondary: 'energy',
    accent: 'crystal',
    enemyPool: ['titan', 'iron', 'shield', 'invisible', 'explosive', 'drone'],
    projectileSets: [
      ['blackhole', 'nuclear', 'lightning', 'drill', 'sonic'],
      ['magnetic', 'frost', 'blackhole', 'nuclear', 'drill'],
      ['lightning', 'blackhole', 'nuclear', 'sonic', 'plasma', 'drill'],
      ['frost', 'nuclear', 'blackhole', 'magnetic', 'lightning'],
      ['blackhole', 'nuclear', 'drill', 'lightning', 'sonic', 'frost'],
    ],
    levelNames: [
      'Omega Entry', 'Final Rampart', 'Apex Junction', 'Synthesis Core', 'Titan Gauntlet',
      'Hyper Conduit', 'Sovereign Gate', 'Ultima Spire', 'Doomsday Array', 'OMEGA COMMAND',
    ],
    boss: { name: 'OMEGA COMMANDER', hp: 520, escorts: ['titan', 'shield', 'drone', 'explosive'] },
  },
];

const TIPS: Record<number, string> = {
  1: 'Arc your shot down through the moving horizontal Energy Ring for a SWISH + Alley-Oop Dunk! Use W/S or ↑/↓ to shift launcher.',
  2: 'Time the gliding horizontal rings & bounce pad — tap mid-flight to trigger your special ability!',
  3: 'Nuclear Cores detonate with a huge radial shockwave — aim for structural supports.',
  4: 'Lightning Striker chains electricity through nearby droids and metal blocks.',
  11: 'Glass and Crystal shatter easily — use Sonic Blaster to trigger cascading collapses!',
  21: 'Metal resists light impacts. Use Drill, Nuclear, or Magnetic Sphere to crush foundry steel.',
  31: 'Ice floors are super slippery! Knock supports out and watch enemies slide into oblivion.',
  41: 'Magnetic fields pull metallic projectiles and steel girders off-balance.',
  51: 'Watch for molten lava fissures and chain explosive plasma barrels!',
  61: 'Moving elevator platforms can block or carry shots — time your release!',
  71: 'Low-gravity and reverse-gravity zones bend your trajectory dramatically!',
  81: 'Shoot through glowing portals to flank fortified rear structures!',
  91: 'Welcome to the Final Frontier. Combine every ability to dismantle Omega Command!',
};

// ═══════════════════════════════════════════════════════════════════════════
//  PROJECT CHAOS UNIQUE LEVEL DESIGN SYSTEM (§1–§7)
//  Each campaign level is assembled from a hand-authored LevelDesign record
//  (levelDesigns.ts) through three decoupled builders, so STRUCTURE, ENEMY
//  FORMATION and HAZARDS are authored independently and never merely re-seeded:
//    design → LevelStructureBuilder → EnemyFormationController → DynamicHazardController
// ═══════════════════════════════════════════════════════════════════════════

const LEVELS_PER_WORLD = 10;

/** Objective label + numeric knobs resolved from the design's declared goal. */
function objectiveFromDesign(design: LevelDesign): LevelObjective {
  const pct = design.demolishPct ?? 60;
  const sec = design.surviveSeconds ?? 60;
  switch (design.objective) {
    case 'boss':
      return { kind: 'boss', label: 'DESTROY THE BOSS CORE' };
    case 'demolish':
      return { kind: 'demolish', demolishPct: pct, label: `COLLAPSE ${pct}% OF THE STRUCTURE` };
    case 'crystals':
      return { kind: 'crystals', label: 'RECOVER ALL ENERGY RELICS' };
    case 'generator':
      return { kind: 'generator', label: 'SHUT DOWN ALL POWER GENERATORS' };
    case 'survive':
      return { kind: 'survive', label: `SURVIVE ${sec} SECONDS` };
    case 'portal':
      return { kind: 'portal', label: 'CHARGE THE EXIT PORTAL' };
    case 'rescue':
      return { kind: 'rescue', label: 'FREE THE CAPTIVE ALLY' };
    case 'protect':
      return { kind: 'protect', label: 'DEFEND THE CORE' };
    default:
      return { kind: 'eliminate', label: 'ELIMINATE ALL ENEMY UNITS' };
  }
}

/** Ammunition: a level-appropriate window of the eight base birds (never elite). */
function projectilesFor(id: number, ammo: number): ProjectileType[] {
  const n = Math.max(2, Math.min(BASE_BIRD_TYPES.length, Math.round(ammo)));
  const start = (id * 3) % BASE_BIRD_TYPES.length;
  const out: ProjectileType[] = [];
  for (let i = 0; i < n; i++) out.push(BASE_BIRD_TYPES[(start + i) % BASE_BIRD_TYPES.length]);
  return out;
}

/** Boss HP scales smoothly with world depth so late bosses stay challenging and beatable. */
function bossHpFor(worldId: number): number {
  return 190 + worldId * 28;
}

/** Build a level's dedicated objective props (ally cage / exit portal / core). */
function objectiveProps(
  design: LevelDesign,
  worldId: WorldId
): {
  rescueAlly?: LevelDefinition['rescueAlly'];
  exitPortal?: LevelDefinition['exitPortal'];
  energyCore?: LevelDefinition['energyCore'];
  cageBlocks: LevelBlock[];
} {
  const out: {
    rescueAlly?: LevelDefinition['rescueAlly'];
    exitPortal?: LevelDefinition['exitPortal'];
    energyCore?: LevelDefinition['energyCore'];
    cageBlocks: LevelBlock[];
  } = { cageBlocks: [] };
  const cageX = 830; // between the hazard corridor and the fortress — always shootable

  switch (design.objective) {
    case 'rescue': {
      // A brittle glass cage the player shatters to free the captive ally. Each
      // bar is flagged `cage` so the runtime links their spawned ids to the ally.
      out.cageBlocks.push(
        { x: cageX - 44, y: GROUND_Y - 45, w: 18, h: 90, material: 'glass', isStatic: true, breakable: true, cage: true },
        { x: cageX + 44, y: GROUND_Y - 45, w: 18, h: 90, material: 'glass', isStatic: true, breakable: true, cage: true },
        { x: cageX, y: GROUND_Y - 96, w: 116, h: 16, material: 'glass', isStatic: true, breakable: true, cage: true }
      );
      out.rescueAlly = { x: cageX, y: GROUND_Y - 34, cageIds: [] };
      break;
    }
    case 'portal':
      out.exitPortal = { x: Math.min(WORLD_WIDTH - 150, 1000 + 240), y: 300, radius: 34 };
      break;
    case 'protect':
      out.energyCore = { x: cageX, y: GROUND_Y - 72, hp: 150 + worldId * 22, radius: 30 };
      break;
  }
  return out;
}

function generateCampaignLevels(): LevelDefinition[] {
  const levels: LevelDefinition[] = [];

  for (const wt of WORLD_TEMPLATES) {
    for (let localIdx = 1; localIdx <= LEVELS_PER_WORLD; localIdx++) {
      const id = (wt.worldId - 1) * LEVELS_PER_WORLD + localIdx;
      const design = WORLD_DESIGNS[wt.worldId - 1][localIdx - 1];
      // Campaign-wide ramp 0 -> 1 (level 1 is the gentlest, level 100 the harshest).
      const globalIdx = (wt.worldId - 1) * LEVELS_PER_WORLD + localIdx;
      const rampT = (globalIdx - 1) / 99;
      const seed = id * 2654435761 + wt.worldId * 97 + localIdx * 13;
      const isBoss = design.objective === 'boss';

      let blocks: LevelBlock[];
      let enemies: LevelEnemy[];
      let haz: HazardBuild;
      let rescueAlly: LevelDefinition['rescueAlly'];
      let exitPortal: LevelDefinition['exitPortal'];
      let energyCore: LevelDefinition['energyCore'];

      if (isBoss) {
        // Boss arenas keep the proven throne layout but adopt the design's escorts,
        // materials and identity — the boss itself is always a `boss` unit.
        const built = buildBossArena(design.name, wt.worldId, bossHpFor(wt.worldId), wt.primary, wt.secondary, wt.accent, design.mix);
        blocks = built.blocks;
        enemies = built.enemies;
        haz = built;
      } else {
        const structure = buildStructure(design.layout, {
          worldId: wt.worldId,
          localIdx,
          primary: wt.primary,
          secondary: wt.secondary,
          accent: wt.accent,
          seed,
          rampT,
        });
        enemies = buildFormation(design.formation, structure.perches, {
          worldId: wt.worldId,
          localIdx,
          rampT,
          seed,
          mix: design.mix,
        });
        haz = buildHazardsAndMachinery(design, { worldId: wt.worldId, localIdx, rampT, seed, id, anchorX: 1000 });

        const props = objectiveProps(design, wt.worldId);
        rescueAlly = props.rescueAlly;
        exitPortal = props.exitPortal;
        energyCore = props.energyCore;
        blocks = structure.blocks.concat(props.cageBlocks);
      }

      // Normalize structural accent if a barrel was chosen as a large beam.
      const safeBlocks = blocks.map((b) =>
        b.material === 'barrel' && (b.w > 48 || b.h > 56) ? { ...b, material: 'stone' as MaterialType } : b
      );

      // PROJECT CHAOS: stamp combat personalities onto the defenders.
      assignAiRoles(enemies, wt.worldId, rampT);

      const projectiles = projectilesFor(id, isBoss ? Math.min(8, design.ammo + 1) : design.ammo);
      const diff = (isBoss ? 5 : Math.min(4, Math.ceil(globalIdx / 25))) as 1 | 2 | 3 | 4 | 5;
      const objective = objectiveFromDesign(design);
      const starThresholds = computeStarThresholds(safeBlocks, enemies, projectiles.length);

      // Reinforcement waves / time limits become real runtime rules (§5/§7).
      const rules: ModeRules | undefined =
        design.reinforce || design.timeLimit
          ? {
              timeLimit: design.timeLimit,
              waves: design.reinforce
                ? { interval: design.reinforce.interval, pool: design.reinforce.pool, maxAlive: design.reinforce.maxAlive }
                : undefined,
            }
          : undefined;

      levels.push({
        id,
        code: design.code,
        worldId: wt.worldId,
        name: design.name,
        subtitle: isBoss ? `BOSS: ${design.name}` : `Sector ${wt.prefix}-${String(localIdx).padStart(2, '0')}`,
        difficulty: isBoss ? 5 : diff,
        projectiles,
        blocks: safeBlocks,
        enemies,
        movingPlatforms: haz.movingPlatforms,
        rotatingHazards: haz.rotatingHazards,
        gravityZones: haz.gravityZones,
        magneticZones: haz.magneticZones,
        portals: haz.portals,
        lavaHazards: haz.lavaHazards,
        bonusCrystals: haz.bonusCrystals,
        crushers: haz.crushers,
        conveyors: haz.conveyors,
        generators: haz.generators,
        laserGates: haz.laserGates,
        fuelTanks: haz.fuelTanks,
        steamPipes: haz.steamPipes,
        hooks: haz.hooks,
        elevators: haz.elevators,
        gears: haz.gears,
        magnetRails: haz.magnetRails,
        bridges: haz.bridges,
        rescueAlly,
        exitPortal,
        energyCore,
        surviveSeconds: design.surviveSeconds,
        objective,
        starThresholds,
        isBossLevel: isBoss,
        hoopMode: design.hoop,
        env: design.env,
        wind: design.wind,
        gravityScale: design.gravityMult,
        rules,
        tip: TIPS[id] ?? '',
        bonusObjective: isBoss
          ? `Defeat ${design.name} & shatter its throne`
          : localIdx % 2 === 0
            ? 'Collect the bonus energy crystal'
            : 'Destroy 75%+ of the structure',
      });
    }
  }

  // 5 Secret Bonus Ultimate Challenge Levels (Levels 101-105) -> 105 total playable levels!
  const secretDefs: Array<{
    worldId: WorldId;
    name: string;
    subtitle: string;
    primary: MaterialType;
    secondary: MaterialType;
    accent: MaterialType;
    projectiles: ProjectileType[];
    isBoss?: boolean;
    bossName?: string;
    bossHp?: number;
  }> = [
    {
      worldId: 2,
      name: 'Secret: Mirror Citadel',
      subtitle: 'Bonus Crystal Challenge',
      primary: 'crystal',
      secondary: 'glass',
      accent: 'energy',
      projectiles: ['sonic', 'lightning', 'blackhole', 'nuclear'],
    },
    {
      worldId: 5,
      name: 'Secret: Polar Vortex',
      subtitle: 'Bonus Magnetic Challenge',
      primary: 'metal',
      secondary: 'alloy',
      accent: 'energy',
      projectiles: ['magnetic', 'magnetic', 'lightning', 'drill', 'nuclear'],
    },
    {
      worldId: 6,
      name: 'Secret: Chain Inferno',
      subtitle: 'Bonus Explosive Challenge',
      primary: 'stone',
      secondary: 'wood',
      accent: 'energy',
      projectiles: ['nuclear', 'frost', 'blackhole', 'sonic'],
    },
    {
      worldId: 9,
      name: 'Secret: Rift Paradox',
      subtitle: 'Bonus Portal Challenge',
      primary: 'crystal',
      secondary: 'energy',
      accent: 'alloy',
      projectiles: ['blackhole', 'lightning', 'drill', 'nuclear', 'sonic'],
    },
    {
      worldId: 10,
      name: 'APEX OVERLORD',
      subtitle: 'SECRET FINAL BOSS',
      primary: 'alloy',
      secondary: 'crystal',
      accent: 'energy',
      projectiles: ['blackhole', 'nuclear', 'lightning', 'drill', 'sonic', 'magnetic', 'frost'],
      isBoss: true,
      bossName: 'APEX OVERLORD',
      bossHp: 640,
    },
  ];

  secretDefs.forEach((sd, idx) => {
    const lvlId = 101 + idx;
    const built = sd.isBoss
      ? buildBossArena(sd.bossName!, sd.worldId, sd.bossHp!, sd.primary, sd.secondary, sd.accent, ['titan', 'magnetic', 'drone', 'invisible'])
      : buildBlueprint(idx * 3 + 2, {
          id: lvlId,
          worldId: sd.worldId,
          localIdx: 9,
          primary: sd.primary,
          secondary: sd.secondary,
          accent: sd.accent,
          enemyPool: ['titan', 'shield', 'invisible', 'explosive', 'drone'],
          seed: 99991 + idx * 1337,
          rampT: 0.9, // secret sectors are tuned for endgame mastery
        });

    assignAiRoles(built.enemies, sd.worldId, 0.9);

    levels.push({
      id: lvlId,
      code: `X-${idx + 1}`,
      worldId: sd.worldId,
      name: sd.name,
      subtitle: sd.subtitle,
      difficulty: 5,
      projectiles: sd.projectiles,
      blocks: built.blocks,
      enemies: built.enemies,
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
      bonusObjective: sd.isBoss ? 'Topple the Secret Overlord!' : 'Complete with 2+ projectiles left',
      objective: sd.isBoss
        ? { kind: 'boss', label: 'DESTROY THE BOSS CORE' }
        : { kind: 'demolish', demolishPct: 65, label: 'COLLAPSE 65% OF THE STRUCTURE' },
      starThresholds: computeStarThresholds(built.blocks, built.enemies, sd.projectiles.length),
      isBossLevel: sd.isBoss,
      isSecret: true,
      // Secret sectors each get their own basket so none silently fall back to
      // the default ring — keeps all 105 levels explicitly configured.
      hoopMode: sd.isBoss ? 'standard' : (['dual', 'high', 'wide', 'erratic'] as const)[idx] ?? 'standard',
    });
  });

  return levels;
}

export const ALL_LEVELS: LevelDefinition[] = generateCampaignLevels();
export const MAIN_CAMPAIGN_LEVELS: LevelDefinition[] = ALL_LEVELS.filter((l) => !l.isSecret);
export const SECRET_LEVELS: LevelDefinition[] = ALL_LEVELS.filter((l) => l.isSecret);

export function getLevelById(id: number): LevelDefinition {
  return ALL_LEVELS.find((l) => l.id === id) ?? ALL_LEVELS[0];
}

export function getLevelsByWorld(worldId: WorldId): LevelDefinition[] {
  return ALL_LEVELS.filter((l) => l.worldId === worldId && !l.isSecret);
}

export function getDailyChallengeLevel(date: Date = new Date()): LevelDefinition {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const baseWorld = ((seed % 10) + 1) as WorldId;
  const wt = WORLD_TEMPLATES[baseWorld - 1];
  const pattern = (seed * 7) % 12;
  const built = buildBlueprint(pattern, {
    id: 9999,
    worldId: baseWorld,
    localIdx: (seed % 9) + 1,
    primary: wt.primary,
    secondary: wt.secondary,
    accent: wt.accent,
    enemyPool: wt.enemyPool,
    seed: seed * 19,
    rampT: (baseWorld - 1) / 9, // daily scales with the sector it is drawn from
  });
  const projectiles: ProjectileType[] = ['blackhole', 'nuclear', 'lightning', 'drill', 'sonic'];
  assignAiRoles(built.enemies, baseWorld, (baseWorld - 1) / 9);
  return {
    id: 9999,
    code: 'DAILY',
    worldId: baseWorld,
    name: `Daily Strike — ${date.toISOString().slice(0, 10)}`,
    subtitle: `${wt.prefix} Anomaly Sector`,
    difficulty: 4,
    projectiles,
    blocks: built.blocks,
    enemies: built.enemies,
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
    bonusObjective: 'Conquer today’s anomaly for your streak!',
    starThresholds: computeStarThresholds(built.blocks, built.enemies, projectiles.length),
    isDaily: true,
    tip: 'Daily Challenge rotates every day with a unique layout and hazard combination.',
  };
}
