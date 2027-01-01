import type { EnvEventKind } from './systems/environmentalEvents';
import type { HoopMode } from './levels/levelDesigns';

export type ProjectileType =
  | 'plasma'
  | 'nuclear'
  | 'lightning'
  | 'magnetic'
  | 'frost'
  | 'sonic'
  | 'drill'
  | 'blackhole'
  // PROJECT CHAOS — unlockable elite birds earned through campaign progression.
  | 'phantom'
  | 'titan'
  | 'nova'
  | 'gravity'
  | 'chrono'
  | 'mirage'
  | 'emp'
  | 'meteor';

/** The eight birds available from the very start of the campaign. */
export const BASE_BIRD_TYPES: ProjectileType[] = [
  'plasma',
  'nuclear',
  'lightning',
  'magnetic',
  'frost',
  'sonic',
  'drill',
  'blackhole',
];

/** The eight elite birds that must be unlocked through gameplay. */
export const ELITE_BIRD_TYPES: ProjectileType[] = [
  'phantom',
  'titan',
  'nova',
  'gravity',
  'chrono',
  'mirage',
  'emp',
  'meteor',
];

export type EnemyType =
  | 'robo'
  | 'iron'
  | 'shield'
  | 'drone'
  | 'explosive'
  | 'invisible'
  | 'titan'
  | 'magnetic'
  | 'ice'
  | 'boss';

export type MaterialType =
  | 'wood'
  | 'glass'
  | 'metal'
  | 'stone'
  | 'crystal'
  | 'energy'
  | 'alloy'
  | 'barrel';

export type WorldId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/**
 * PROJECT CHAOS arcade game modes layered on top of the campaign. Each mode
 * generates its own arena and applies a set of runtime `ModeRules` to the
 * physics layer so the same engine plays very differently.
 */
export type GameModeId =
  | 'campaign'
  | 'daily'
  | 'bossRush'
  | 'survival'
  | 'precision'
  | 'destructionLab'
  | 'timeAttack'
  | 'endless';

/** Runtime rules a mode layers on top of a generated arena. */
export interface ModeRules {
  /** Countdown in seconds; the run fails when it hits zero (0/undefined = untimed). */
  timeLimit?: number;
  /** Reinforcement waves spawned on an interval while the arena is live. */
  waves?: {
    /** Seconds between waves. */
    interval: number;
    /** Enemy types to draw from. */
    pool: EnemyType[];
    /** Hard cap on simultaneous living enemies. */
    maxAlive: number;
    /** Per-wave HP multiplier growth (Endless escalation). */
    hpScalePerWave?: number;
  };
  /** Keep escalating the wave budget forever (Endless Chaos). */
  endless?: boolean;
  /** The player cannot be defeated (Destruction Lab sandbox). */
  noFail?: boolean;
  /** Consecutive boss encounters — defeating a boss summons the next. */
  bossRush?: boolean;
  /** Final score multiplier applied to the run. */
  scoreMultiplier?: number;
}

export type ScreenMode =
  | 'menu'
  | 'levels'
  | 'collection'
  | 'lab'
  | 'daily'
  | 'modes'
  | 'achievements'
  | 'trophies'
  | 'playing'
  | 'victory'
  | 'failure';

/**
 * Bird evolution stages. Each bird is upgraded from INITIAL → ADVANCED → OMEGA
 * form by spending earned XP, and every stage measurably boosts its in-arena
 * power (launch force, ability damage, blast radius and drift resistance).
 */
export type BirdStage = 1 | 2 | 3;

export interface BirdProgress {
  xp: number;
  stage: BirdStage;
}

export interface WorldConfig {
  id: WorldId;
  name: string;
  subtitle: string;
  themeColor: string;
  accentColor: string;
  bgAsset: string;
  gravityY: number;
  groundFriction: number;
  groundColor: string;
  groundGlow: string;
  ambientParticles: 'neon' | 'crystal' | 'ember' | 'snow' | 'spark' | 'lava' | 'cyber' | 'orb' | 'void' | 'star';
  mechanicTag: string;
  description: string;
}

export interface ProjectileSpec {
  id: ProjectileType;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  abilityName: string;
  color: string;
  secondaryColor: string;
  radius: number;
  density: number;
  restitution: number;
  friction: number;
  damageMultiplier: number;
  speedMultiplier: number;
  unlockWorld: number;
  asset: string;
  /** Unique base energy/integrity pool for this bird (distinct per bird, scaled by evolution). */
  energy: number;
  stats: {
    power: number;
    speed: number;
    radius: number;
    control: number;
  };
}

export interface EnemySpec {
  id: EnemyType;
  name: string;
  description: string;
  hp: number;
  radius: number;
  score: number;
  color: string;
  asset: string;
  flying?: boolean;
  shieldedFront?: boolean;
  explosiveRadius?: number;
  phaseShift?: boolean;
  magnetic?: boolean;
  frostAura?: boolean;
  isBoss?: boolean;
  /** Heavy metallic chassis — reacts strongly to magnetic rails. */
  armored?: boolean;
}

export interface MaterialSpec {
  id: MaterialType;
  name: string;
  hpPerUnit: number;
  minHp: number;
  maxHp: number;
  density: number;
  restitution: number;
  friction: number;
  score: number;
  color: string;
  secondaryColor: string;
  asset: string;
  metallic?: boolean;
  explosive?: boolean;
  reflective?: boolean;
  fragile?: boolean;
}

export interface LevelBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  material: MaterialType;
  angle?: number;
  isStatic?: boolean;
  /** Static yet destructible (e.g. bridge planks) — can be shot away. */
  breakable?: boolean;
  /** PROJECT CHAOS §6 — part of a captive ally's cage; its destruction frees the ally. */
  cage?: boolean;
}

/**
 * PROJECT CHAOS enemy AI personalities. Beyond their chassis type, defenders can
 * adopt a combat role that changes how they behave in the arena:
 *   SCOUT     prowls the lane and presses toward the fortress.
 *   SNIPER    paints the launcher and fires counter-battery shells on a tight cadence.
 *   ENGINEER  repairs nearby wounded structures.
 *   HUNTER    chases the airborne bird and intercepts predictable trajectories.
 *   GUARDIAN  raises temporary energy shields over nearby allies.
 *   SABOTEUR  jams the player's signature ability and bends the wind.
 *   COMMANDER rallies nearby units into focus-fire volleys.
 */
export type EnemyAiRole = 'scout' | 'sniper' | 'engineer' | 'hunter' | 'guardian' | 'saboteur' | 'commander';

export interface LevelEnemy {
  x: number;
  y: number;
  type: EnemyType;
  scale?: number;
  hpOverride?: number;
  bossName?: string;
  bossStage?: number;
  patrolAmp?: number;
  patrolSpeed?: number;
  aiRole?: EnemyAiRole;
}

export interface MovingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  speed: number;
  material?: 'alloy' | 'energy' | 'metal';
}

export interface RotatingHazard {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number; // rad/s
}

export interface GravityZone {
  x: number;
  y: number;
  w: number;
  h: number;
  gravityScale: number; // e.g. 0.2 low grav, -0.8 reverse grav
  label?: string;
}

export interface MagneticZone {
  x: number;
  y: number;
  radius: number;
  strength: number; // positive = attract, negative = repel
}

export interface PortalPair {
  id: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  color: string;
}

export interface LavaHazard {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BonusCrystal {
  x: number;
  y: number;
}

/** Heavy hydraulic piston that slams down on a timer, crushing what's beneath it. */
export interface CrusherDef {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Vertical travel distance (px) of the piston head. */
  drop: number;
  /** Seconds per full slam cycle. */
  period: number;
  phase?: number;
}

/** Powered belt that drags resting debris/enemies along the ground. */
export interface ConveyorDef {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Belt surface speed (px/s). */
  speed: number;
  dir?: 1 | -1;
}

/** Destructible power node — shatter it to shut down the enemy counter-battery. */
export interface GeneratorDef {
  x: number;
  y: number;
  hp?: number;
  radius?: number;
}

/** Alternating energy beam that vaporizes shots crossing it while charged. */
export interface LaserGateDef {
  x: number;
  y: number;
  w: number;
  /** Seconds per on/off cycle. */
  period: number;
  phase?: number;
}

/** Explosive fuel tank — detonates when struck, chaining into nearby structure. */
export interface FuelTankDef {
  x: number;
  y: number;
  w: number;
  h: number;
  hp?: number;
}

/** Steam pressure pipe — fires a periodic jet that shoves bodies and bends shots. */
export interface SteamPipeDef {
  x: number;
  y: number;
  /** Jet direction in radians (defaults to straight up). */
  angle?: number;
  /** Jet reach (px). */
  reach: number;
  /** Peak horizontal+vertical push. */
  power: number;
  period: number;
  phase?: number;
}

/** Swinging industrial hook — a pendulum that smashes whatever it strikes. */
export interface HookDef {
  /** Pivot point. */
  x: number;
  y: number;
  /** Chain length (px). */
  length: number;
  /** Half-swing amplitude (radians). */
  amp: number;
  period: number;
  phase?: number;
}

/** Hydraulic elevator platform that rides vertically on a timer. */
export interface ElevatorDef {
  x: number;
  topY: number;
  bottomY: number;
  w: number;
  h: number;
  period: number;
  phase?: number;
}

/** Rotating gear that shoves bodies it grazes tangentially. */
export interface GearDef {
  x: number;
  y: number;
  radius: number;
  /** Spin speed (rad/s). */
  speed: number;
  dir?: 1 | -1;
}

/** Magnetic rail — pulls or shoves metallic bodies along the x axis. */
export interface MagnetRailDef {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 1 | -1;
  power: number;
}

/** Breakable bridge — a span of destructible planks that collapses when shot. */
export interface BridgeDef {
  /** Centre of the span. */
  x: number;
  y: number;
  /** Total span width (px). */
  w: number;
  /** Plank thickness (defaults to a slat height). */
  h?: number;
  /** Number of planks the span is split into. */
  segments?: number;
  /** Structural material of the planks. */
  material?: MaterialType;
}

/**
 * PROJECT CHAOS objective kinds. Not every level is a kill-everything arena:
 * the primary win condition can shift to recovering allies, collapsing the
 * structure, powering down the grid, or surviving a hazard sequence.
 */
export type ObjectiveKind =
  | 'eliminate'
  | 'boss'
  | 'demolish'
  | 'crystals'
  | 'rescue'
  | 'portal'
  | 'generator'
  | 'survive'
  | 'protect';

export interface LevelObjective {
  kind: ObjectiveKind;
  label: string;
  /** Required destruction percentage for 'demolish' objectives. */
  demolishPct?: number;
}

/** A friendly robot held captive behind a cage — free it to win. */
export interface RescueAlly {
  x: number;
  y: number;
  /** Cage block ids that must be torn down to free the ally. */
  cageIds: number[];
}

/** Exit portal — hit it with a projectile to power it up and win. */
export interface ExitPortal {
  x: number;
  y: number;
  radius?: number;
}

/** Friendly energy core that must survive the encounter. */
export interface EnergyCore {
  x: number;
  y: number;
  hp: number;
  radius?: number;
}

export interface LevelDefinition {
  id: number;
  code: string;
  worldId: WorldId;
  name: string;
  subtitle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  projectiles: ProjectileType[];
  blocks: LevelBlock[];
  enemies: LevelEnemy[];
  movingPlatforms?: MovingPlatform[];
  rotatingHazards?: RotatingHazard[];
  gravityZones?: GravityZone[];
  magneticZones?: MagneticZone[];
  portals?: PortalPair[];
  lavaHazards?: LavaHazard[];
  bonusCrystals?: BonusCrystal[];
  crushers?: CrusherDef[];
  conveyors?: ConveyorDef[];
  generators?: GeneratorDef[];
  laserGates?: LaserGateDef[];
  fuelTanks?: FuelTankDef[];
  steamPipes?: SteamPipeDef[];
  hooks?: HookDef[];
  elevators?: ElevatorDef[];
  gears?: GearDef[];
  magnetRails?: MagnetRailDef[];
  bridges?: BridgeDef[];
  rescueAlly?: RescueAlly;
  exitPortal?: ExitPortal;
  energyCore?: EnergyCore;
  /** Seconds the player must survive for a 'survive' objective. */
  surviveSeconds?: number;
  bonusObjective: string;
  objective?: LevelObjective;
  starThresholds: [number, number, number];
  gravityScale?: number;
  groundFriction?: number;
  isBossLevel?: boolean;
  isSecret?: boolean;
  isDaily?: boolean;
  /** Arcade mode this arena belongs to (undefined = campaign). */
  mode?: GameModeId;
  /** Runtime rules the mode layers on top of the physics layer. */
  rules?: ModeRules;
  tip?: string;
  /** PROJECT CHAOS §7 — per-level environmental event override. */
  env?: EnvEventKind[];
  /** PROJECT CHAOS §5 — the basket configuration for this level. */
  hoopMode?: HoopMode;
  /** PROJECT CHAOS §6 — signed crosswind override for this level. */
  wind?: number;
}

export interface LevelProgress {
  completed: boolean;
  stars: number;
  bestScore: number;
  bestAccuracy: number;
  bestDestruction: number;
  attempts: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  screenShake: boolean;
  trajectoryLength: number;
  showTips: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  rewardText: string;
}

export interface GameHudSnapshot {
  levelId: number;
  levelCode: string;
  levelName: string;
  worldId: WorldId;
  worldName: string;
  worldColor: string;
  score: number;
  enemiesTotal: number;
  enemiesRemaining: number;
  blocksTotal: number;
  blocksDestroyed: number;
  projectilesRemaining: ProjectileType[];
  activeProjectile: ProjectileType | null;
  abilityReady: boolean;
  comboCount: number;
  bonusCollected: number;
  bonusTotal: number;
  starThresholds: [number, number, number];
  currentStars: number;
  isBossLevel: boolean;
  bossName?: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossPhase?: number;
  /** Total number of phases in the current boss encounter. */
  bossPhaseCount?: number;
  /** Display name of the boss's live phase (e.g. "FOUNDRY FURY"). */
  bossPhaseName?: string;
  /** Remaining destructible armour of the current phase (0..1). */
  bossArmor?: number;
  /** True while the boss's armour is breached and it takes bonus damage. */
  bossVulnerable?: boolean;
  /** Short name of the bird that exploits this boss's weakness. */
  bossWeakness?: string;
  paused: boolean;
  zoom: number;
  tip?: string;
  bonusObjective: string;
  shotsFired: number;
  shotsHit: number;
  swishCount: number;
  swishStreak: number;
  onFire: boolean;
  bankShots: number;
  hoopScoreMultiplier: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  ringCount: number;
  basketCleared: boolean;
  windForce: number;
  levelPowerScale: number;
  playerHp: number;
  playerMaxHp: number;
  objectiveKind: ObjectiveKind;
  objectiveLabel: string;
  objectiveProgress: number;
  objectiveComplete: boolean;
  chaosScore: number;
  chaosLabel: string;
  /** Evolution stage (1-3) of the bird currently on the launcher. */
  activeBirdStage: number;
  /** Unique energy pool of the currently loaded or airborne bird. */
  activeBirdEnergy: number;
  activeBirdMaxEnergy: number;
  activeBirdType: ProjectileType | null;
  /** Live enemy tactic chosen by the combat director (shown for transparency). */
  enemyTactic?: string;
  /** Arcade mode label (e.g. "BOSS RUSH") when playing a non-campaign mode. */
  modeLabel?: string;
  /** Remaining seconds on a timed mode (Time Attack), or undefined when untimed. */
  modeTimer?: number;
  /** Current wave index for wave-based modes (Survival / Endless). */
  modeWave?: number;
  /** Deterministic per-level identity (mechanic / challenge / visual event). */
  levelIdentity?: {
    code: string;
    title: string;
    primary: string;
    secondary: string;
    visual: string;
  };
}

export interface LevelResult {
  levelId: number;
  won: boolean;
  score: number;
  chaosScore: number;
  stars: number;
  accuracy: number;
  destructionPct: number;
  projectilesUsed: number;
  projectilesTotal: number;
  projectilesLeftBonus: number;
  bonusObjectiveMet: boolean;
  bonusCollected: number;
  bonusTotal: number;
  isNewBest: boolean;
  maxCombo: number;
  enemiesDefeated: number;
  enemiesTotal: number;
  isDaily?: boolean;
  /** True for arcade-mode runs — these never write to campaign progress. */
  isArcade?: boolean;
  /** Bird types the player actually fired this level (used to award bird XP). */
  projectileTypes?: ProjectileType[];
  /** What the level actually required, so the failure screen reports the real reason. */
  objectiveKind?: ObjectiveKind;
  /** Required destruction percentage for 'demolish' levels. */
  demolishPct?: number;
  /** Basket swishes banked this run — every level needs one to clear. */
  swishCount?: number;
}

export interface LifetimeStats {
  totalScore: number;
  totalBlocksDestroyed: number;
  totalEnemiesDefeated: number;
  totalBossesDefeated: number;
  totalShotsFired: number;
  totalAbilitiesUsed: number;
  maxCombo: number;
  totalBonusCrystals: number;
  totalChaosScore: number;
  dailyCompletedDates: string[];
  dailyStreak: number;
  projectilesUsedTypes: Record<string, number>;
  /** Per-bird evolution progress (XP + current stage), keyed by ProjectileType. */
  birdProgress: Record<string, BirdProgress>;
}
