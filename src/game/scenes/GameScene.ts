import Phaser from 'phaser';
import type MatterTypes from 'matter-js';
// Use Phaser's bundled Matter engine directly so body state and physics step share the exact same implementation
const MatterBody = (Phaser.Physics.Matter as unknown as { Matter: typeof import('matter-js') }).Matter.Body;
import {
  BonusCrystal,
  ConveyorDef,
  CrusherDef,
  ElevatorDef,
  EnemyAiRole,
  EnemyType,
  EnergyCore,
  ExitPortal,
  FuelTankDef,
  GameHudSnapshot,
  GearDef,
  GeneratorDef,
  GravityZone,
  HookDef,
  LaserGateDef,
  LavaHazard,
  LevelBlock,
  LevelDefinition,
  LevelEnemy,
  LevelObjective,
  MagnetRailDef,
  MagneticZone,
  MaterialType,
  ModeRules,
  MovingPlatform,
  PortalPair,
  ProjectileType,
  RescueAlly,
  RotatingHazard,
  SteamPipeDef,
  WorldId,
} from '../types';
import {
  calculateStars,
  computeBlockHp,
  ENEMIES,
  GROUND_Y,
  LAUNCH_POWER,
  LAUNCHER_X,
  LAUNCHER_Y,
  MATERIALS,
  MAX_DRAG_DISTANCE,
  PROJECTILES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  WORLDS,
} from '../config/constants';
import { soundEngine } from '../audio/soundEngine';
import { audioManager } from '../audio/audioManager';
import { gameBridge } from '../bridge/gameBridge';
import { CombatDirector, type EnemyTactic } from '../systems/combatDirector';
import { levelIdentity, type LevelIdentity } from '../systems/levelIdentity';
import { bossArchetypeFor, BossController } from '../systems/bossController';
import { directDifficulty, type AssistSignal, type DifficultyProfile } from '../systems/difficultyDirector';
import { blockDamageScale, destructionProfile, isConductive } from '../systems/destructionSystem';
import { EnvironmentalEventSystem, type EnvEventDef } from '../systems/environmentalEvents';
import { roleCooldown, roleConfig } from '../systems/enemyAI';
import { birdMaxEnergy, birdTuning, clampBirdStage } from '../systems/birdEvolution';
import { abilityShout, abilityAccent } from '../systems/birdAbility';
import { pickEnemyWeapon, weaponDef, type EnemyWeaponId } from '../systems/enemyWeapons';
import { crossedHoopOpening, inHoopOpening } from '../systems/hoopSwish';
import { gameModeDef } from '../modes/gameModes';
import { mulberry32 } from '../levels/worldBuilders';
import { resolveLevelObjective } from '../levels';
import { VfxManager } from '../effects/vfx';
import { ParallaxEnvironment } from '../effects/parallax';

interface BlockEntity {
  id: number;
  body: MatterTypes.Body;
  sprite: Phaser.GameObjects.Image;
  /** Additive emissive glow on luminous materials (energy / crystal / barrel). */
  glow?: Phaser.GameObjects.Image;
  crackGfx: Phaser.GameObjects.Graphics;
  material: MaterialType;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  isStatic: boolean;
  /** Static yet destructible (e.g. breakable bridge planks) — can be shot away. */
  breakable: boolean;
  frozen: boolean;
  destroyed: boolean;
}

interface EnemyEntity {
  id: number;
  body: MatterTypes.Body;
  sprite: Phaser.GameObjects.Image;
  /** Additive energy halo behind the unit — makes each class read at a glance. */
  glow: Phaser.GameObjects.Image;
  hpBg: Phaser.GameObjects.Graphics;
  hpBar: Phaser.GameObjects.Graphics;
  shieldGfx?: Phaser.GameObjects.Graphics;
  type: EnemyType;
  radius: number;
  hp: number;
  maxHp: number;
  scale: number;
  baseX: number;
  baseY: number;
  phaseOffset: number;
  bossName?: string;
  bossStage: number;
  frozen: boolean;
  defeated: boolean;
  // COUNTER-BATTERY: designated artillery that lobs shells back at the launcher
  isTurret: boolean;
  turretTimer: number;
  turretGfx?: Phaser.GameObjects.Graphics;
  // PROJECT CHAOS: combat personality that changes how the defender behaves
  aiRole?: EnemyAiRole;
  roleTimer: number;
  /** PROJECT CHAOS §5: the offensive weapon this turret fields. */
  weapon?: EnemyWeaponId;
  /** Timestamp (seconds) until which a guardian-raised shield absorbs damage. */
  shieldUntil: number;
}

interface ShellEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  trail: number;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  /** PROJECT CHAOS §5: which weapon spawned this projectile. */
  kind: EnemyWeaponId;
  /** Homing projectiles steer toward their target while airborne. */
  homing: boolean;
  /** Interceptors chase the active bird rather than the launcher. */
  seeksBird: boolean;
}

/** PROJECT CHAOS §5: a telegraphed laser turret beam. */
interface BeamEntity {
  ownerId?: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warn: number;
  fire: number;
  damage: number;
  gfx: Phaser.GameObjects.Graphics;
}

/** PROJECT CHAOS §5: a shockwave generator's expanding damage ring. */
interface ShockwaveEntity {
  ownerId?: number;
  x: number;
  y: number;
  r: number;
  maxR: number;
  warn: number;
  damage: number;
  /** Set once the ring has struck the airborne bird (single-hit). */
  hit: boolean;
  gfx: Phaser.GameObjects.Graphics;
}

/** PROJECT CHAOS §5: a magnetic trap that drags airborne shots off course. */
interface EnemyMagneticTrap {
  x: number;
  y: number;
  life: number;
  strength: number;
  gfx: Phaser.GameObjects.Graphics;
}

/**
 * CROSSWIND ZONE — a localized air current that pushes airborne shots sideways
 * (or up/down), bending trajectories so the player must aim off-angle.
 */
interface WindZone {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

interface ProjectileEntity {
  body: MatterTypes.Body;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  type: ProjectileType;
  radius: number;
  launched: boolean;
  abilityUsed: boolean;
  drillCharges: number;
  impacted: boolean;
  autoDetonateTimer: number;
  ageAfterImpact: number;
  flightTime: number;
  portalCooldown: number;
  trailTimer: number;
  removed: boolean;
  projUid: number;
  touchedRim: boolean;
  touchedBackboard: boolean;
  supercharged: boolean;
  /** PHANTOM PHASE CLOAK — seconds remaining of intangibility (0 = solid). */
  phaseTimer: number;
  prevX: number;
  prevY: number;
  // BIRD INTEGRITY: enemy counter-battery shells chip this; at 0 the bird is shot down
  hp: number;
  maxHp: number;
  hpGfx: Phaser.GameObjects.Graphics;
}

interface MovingPlatformEntity {
  body: MatterTypes.Body;
  rect: Phaser.GameObjects.Image;
  cfg: MovingPlatform;
  t: number;
}

interface RotatingHazardEntity {
  body: MatterTypes.Body;
  rect: Phaser.GameObjects.Image;
  cfg: RotatingHazard;
}

interface CrystalEntity {
  cfg: BonusCrystal;
  sprite: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  collected: boolean;
}

interface BlackHoleEntity {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  gfx: Phaser.GameObjects.Graphics;
}

interface EnergyHoopEntity {
  id: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  radius: number; // half opening width
  moveAmpX: number;
  moveAmpY: number;
  moveSpeed: number;
  phase: number;
  isBonus: boolean;
  tiltAngle: number;
  leftRim: MatterTypes.Body;
  rightRim: MatterTypes.Body;
  leftWing: MatterTypes.Body | null;
  rightWing: MatterTypes.Body | null;
  wingWidth: number;
  backboard: MatterTypes.Body | null;
  backGfx: Phaser.GameObjects.Graphics;
  gfx: Phaser.GameObjects.Graphics;
  netRipple: number;
  scoredCooldown: number;
  flashTimer: number;
  aimHighlighted: boolean;
  lastPassedByProj: number;
  /** True when gravity pulls UP at this ring (REV-G / reversed-gravity level):
   *  the shot must rise through the ring, so the cue & aim assist flip. */
  gravityUp: boolean;
}

interface BouncePadEntity {
  baseX: number;
  x: number;
  y: number;
  w: number;
  moveAmpX: number;
  moveSpeed: number;
  phase: number;
  gfx: Phaser.GameObjects.Graphics;
  bounceAnim: number;
  cooldown: number;
}

interface BoostRingEntity {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  radius: number;
  moveAmpY: number;
  moveSpeed: number;
  phase: number;
  angle: number;
  gfx: Phaser.GameObjects.Graphics;
  cooldown: number;
}

/** PROJECT CHAOS hydraulic press — slams down on a timer to crush whatever is beneath. */
interface CrusherEntity {
  cfg: CrusherDef;
  gfx: Phaser.GameObjects.Graphics;
  headY: number;
  t: number;
  slammedThisCycle: boolean;
}

/** PROJECT CHAOS powered belt — drags resting debris along the ground. */
interface ConveyorEntity {
  cfg: ConveyorDef;
  body: MatterTypes.Body;
  gfx: Phaser.GameObjects.Graphics;
}

/** PROJECT CHAOS destructible power node — shut it down to silence enemy artillery. */
interface GeneratorEntity {
  cfg: GeneratorDef;
  body: MatterTypes.Body;
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

/** PROJECT CHAOS alternating energy beam — vaporizes shots that cross it while charged. */
interface LaserGateEntity {
  cfg: LaserGateDef;
  gfx: Phaser.GameObjects.Graphics;
  t: number;
  charged: boolean;
}

/** PROJECT CHAOS explosive fuel tank — detonates on impact. */
interface FuelTankEntity {
  cfg: FuelTankDef;
  body: MatterTypes.Body;
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  exploded: boolean;
  t: number;
}

/** PROJECT CHAOS steam pressure pipe — periodic jet that shoves bodies/shot. */
interface SteamPipeEntity {
  cfg: SteamPipeDef;
  gfx: Phaser.GameObjects.Graphics;
  t: number;
}

/** PROJECT CHAOS swinging industrial hook — pendulum that smashes on contact. */
interface HookEntity {
  cfg: HookDef;
  gfx: Phaser.GameObjects.Graphics;
  t: number;
  bobX: number;
  bobY: number;
  prevX: number;
  prevY: number;
}

/** PROJECT CHAOS hydraulic elevator — platform riding vertically on a timer. */
interface ElevatorEntity {
  cfg: ElevatorDef;
  body: MatterTypes.Body;
  gfx: Phaser.GameObjects.Graphics;
  t: number;
  y: number;
}

/** PROJECT CHAOS rotating gear — shoves bodies it grazes. */
interface GearEntity {
  cfg: GearDef;
  body: MatterTypes.Body;
  gfx: Phaser.GameObjects.Graphics;
  t: number;
}

/** PROJECT CHAOS magnetic rail — pulls/shoves metallic bodies along x. */
interface MagnetRailEntity {
  cfg: MagnetRailDef;
  gfx: Phaser.GameObjects.Graphics;
}

/** PROJECT CHAOS — a freeable friendly robot held in a cage. */
interface AllyEntity {
  x: number;
  y: number;
  cageIds: number[];
  sprite: Phaser.GameObjects.Container;
  freed: boolean;
  t: number;
}

/** PROJECT CHAOS — exit portal that must be struck by a projectile. */
interface ExitPortalEntity {
  x: number;
  y: number;
  radius: number;
  body: MatterTypes.Body;
  gfx: Phaser.GameObjects.Graphics;
  activated: boolean;
  t: number;
}

/** PROJECT CHAOS — friendly energy core that must survive. */
interface CoreEntity {
  x: number;
  y: number;
  radius: number;
  body: MatterTypes.Body;
  hp: number;
  maxHp: number;
  gfx: Phaser.GameObjects.Graphics;
  destroyed: boolean;
}

export class GameScene extends Phaser.Scene {
  private vfx!: VfxManager;
  private level: LevelDefinition | null = null;
  private objective: LevelObjective = { kind: 'eliminate', label: 'ELIMINATE ALL ENEMY UNITS' };
  private levelStartTime = 0;
  private paused = false;
  private ended = false;
  private score = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private currentShotHit = false;
  private blocksTotal = 0;
  private blocksDestroyed = 0;
  private enemiesTotal = 0;
  private enemiesDefeated = 0;
  private bonusCollected = 0;

  private blocks: BlockEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private queue: ProjectileType[] = [];
  private queueSprites: Phaser.GameObjects.Image[] = [];
  private activeProj: ProjectileEntity | null = null;
  private movingPlatforms: MovingPlatformEntity[] = [];
  private rotatingHazards: RotatingHazardEntity[] = [];
  private gravityZones: GravityZone[] = [];
  private magneticZones: MagneticZone[] = [];
  private portals: PortalPair[] = [];
  private lavaHazards: LavaHazard[] = [];
  private crystals: CrystalEntity[] = [];
  private blackHoles: BlackHoleEntity[] = [];
  private hoops: EnergyHoopEntity[] = [];
  private bouncePads: BouncePadEntity[] = [];
  private boostRings: BoostRingEntity[] = [];
  // PROJECT CHAOS interactive machinery
  private crushers: CrusherEntity[] = [];
  private conveyors: ConveyorEntity[] = [];
  private generators: GeneratorEntity[] = [];
  private laserGates: LaserGateEntity[] = [];
  private fuelTanks: FuelTankEntity[] = [];
  private steamPipes: SteamPipeEntity[] = [];
  private hooks: HookEntity[] = [];
  private elevators: ElevatorEntity[] = [];
  private gears: GearEntity[] = [];
  private magnetRails: MagnetRailEntity[] = [];
  private turretDisabled = false;
  // PROJECT CHAOS objective props
  private ally: AllyEntity | null = null;
  private exitPortal: ExitPortalEntity | null = null;
  private core: CoreEntity | null = null;
  private surviveTimer = 0;
  /** Spawned block ids flagged `cage` — linked to the captive ally after blocks spawn. */
  private pendingCageIds: number[] = [];
  // PROJECT CHAOS scoring & presentation
  private chaosScore = 0;
  private chaosLabel = 'CALM';
  private slowMoTimer = 0;
  /** §13 — cooldown so cinematic explosion zoom punches never spam. */
  private cinePunchCooldown = 0;
  private lastMusicHeatAt = 0;
  private toast: Phaser.GameObjects.Text | null = null;
  private toastBanner: { text: string; color: string; life: number } | null = null;
  private bossIntroTimer = 0;
  private toastCooldown = 0;
  private shotHitIds = new Set<number>();
  private lastHitEnvironmental = false;
  private shotBlocksDestroyed = 0;
  private shotEnemiesDefeated = 0;
  // COUNTER-BATTERY state: incoming enemy shells + launcher disruption window
  private shells: ShellEntity[] = [];
  private turretFireInterval = 4.2;
  private launcherDisruptTimer = 0;
  private enemyShellDamage = 42;
  // PROJECT CHAOS §5: the wider enemy arsenal — beams, shockwaves, magnetic traps
  private beams: BeamEntity[] = [];
  private shockwaves: ShockwaveEntity[] = [];
  private enemyMagneticTraps: EnemyMagneticTrap[] = [];
  // PLAYER LIFE: enemy shells also wear down the launcher/hero on the bow side
  private playerHp = 150;
  private playerMaxHp = 150;
  // CROSSWIND: localized air currents that bend shot direction
  private windZones: WindZone[] = [];
  private zoneGraphics: Phaser.GameObjects.GameObject[] = [];
  private ambientEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  private swishCount = 0;
  private swishStreak = 0;
  private bankShots = 0;
  private onFire = false;
  private hoopScoreMultiplier = 1;
  private launcherY = LAUNCHER_Y;
  private launcherBaseY = LAUNCHER_Y;
  private launcherBobPhase = 0;
  private hitstopTimer = 0;
  private projUidCounter = 1;
  private windForce = 0;
  private levelPowerScale = 1;
  private enemyHpScale = 1;
  private blockHpScale = 1;
  /** DIFFICULTY DIRECTOR: the active profile driving this arena's tuning. */
  private difficulty: DifficultyProfile | null = null;
  /** Prior performance on the level being loaded, supplied by the save file. */
  private assistSignal: AssistSignal | null = null;
  // PROJECT CHAOS ENVIRONMENTAL EVENTS: per-world signature battlefield events.
  private envEvents: EnvironmentalEventSystem | null = null;
  /** PROJECT CHAOS layered parallax arena environment (presentation only). */
  private parallax: ParallaxEnvironment | null = null;
  private baseGravityY = 1.15;
  private gustTimer = 0;
  private gustForce = 0;
  private gravitySurgeTimer = 0;
  /** ENV EVENT: falling meteorites that detonate on impact. */
  private envMeteors: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    sprite: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Image;
  }> = [];
  // BIRD EVOLUTION: per-bird stage (1-3) pushed from the player's save file.
  private birdStages: Record<string, number> = {};
  // REWARD LOADOUT: elite birds the player equipped, appended to every level queue.
  private loadoutBirds: ProjectileType[] = [];
  // BIRDS USED: projectile types actually fired this level, granted win-XP.
  private usedProjectileTypes: ProjectileType[] = [];
  // PROJECT CHAOS ENEMY AI: adaptive director + live role visuals + sabotage window
  private combatDirector = new CombatDirector();
  private aiOverlayGfx!: Phaser.GameObjects.Graphics;
  private abilityJamTimer = 0;
  private enemyTactic: EnemyTactic = 'PATROL';
  /** Campaign ramp 0..1 for the current level, used to feed the combat director. */
  private rampNorm = 0;
  /** Deterministic per-level arena identity (mechanic / challenge / visual). */
  private identity: LevelIdentity | null = null;
  // PROJECT CHAOS BOSSES: multi-stage encounter driver (armour, windows, phases).
  private bossController: BossController | null = null;
  private bossArmorGfx: Phaser.GameObjects.Graphics | null = null;
  // PROJECT CHAOS ARCADE MODES: runtime rules + wave/timer/chain state.
  private modeRules: ModeRules | null = null;
  private modeWave = 0;
  private modeTimer = 0;
  private waveTimer = 0;
  /** Remaining bosses in a Boss Rush chain (0 = not a boss rush). */
  private bossRushRemaining = 0;
  private keys!: { up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; w: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key };
  private launcherRailGfx!: Phaser.GameObjects.Graphics;
  private lockReticleGfx!: Phaser.GameObjects.Graphics;
  private lockedEnemy: EnemyEntity | null = null;

  private bgImage: Phaser.GameObjects.Image | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bandBackGfx!: Phaser.GameObjects.Graphics;
  private bandFrontGfx!: Phaser.GameObjects.Graphics;
  private trajectoryGfx!: Phaser.GameObjects.Graphics;
  private launcherGlow!: Phaser.GameObjects.Image;
  private launcherSprite!: Phaser.GameObjects.Image;
  // ENERGY CANNON: a bright core at the barrel mouth that swells as the player
  // charges a drag, plus a recoil kick fired back into the barrel on launch.
  private launcherCore!: Phaser.GameObjects.Image;
  private launcherCharge = 0;
  private launcherRecoil = 0;
  // DUAL-FRONT ASSAULT: the player can hot-swap between the home (left) emitter
  // and a mirror "flank" emitter on the right, attacking the fortress from both
  // sides. The launcher position is therefore dynamic (launcherX).
  private launcherX = LAUNCHER_X;
  private activeSide: 'left' | 'right' = 'left';
  private emitterRX = WORLD_WIDTH - 110;
  private emitterRSprite!: Phaser.GameObjects.Image;
  private emitterRGlow!: Phaser.GameObjects.Image;
  private swapKey?: Phaser.Input.Keyboard.Key;
  private groundBody: MatterTypes.Body | null = null;
  private wallBodies: MatterTypes.Body[] = [];

  private isDraggingAim = false;
  private isPanning = false;
  private panStartX = 0;
  private panStartScrollX = 0;
  private dragVector = new Phaser.Math.Vector2(0, 0);
  private targetZoom = 1.0;
  private trajectoryLength = 26;
  private nextEntityId = 1;
  private hudThrottle = 0;
  private settleTimer = 0;
  private waitingForNextShot = false;
  private timeElapsed = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    this.vfx = new VfxManager(this);

    // World bounds & camera
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor('#050814');

    // Create persistent graphics layers
    this.launcherRailGfx = this.add.graphics().setDepth(9);
    this.bandBackGfx = this.add.graphics().setDepth(14);
    this.trajectoryGfx = this.add.graphics().setDepth(28);
    this.bandFrontGfx = this.add.graphics().setDepth(24);
    this.lockReticleGfx = this.add.graphics().setDepth(30);
    this.aiOverlayGfx = this.add.graphics().setDepth(19);

    if (this.input.keyboard) {
      this.keys = {
        up: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        down: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        w: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        s: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      };
      this.swapKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F);
    }

    // Launcher base sprite
    this.launcherGlow = this.add
      .image(LAUNCHER_X, LAUNCHER_Y + 62, 'fx_glow')
      .setScale(2.8)
      .setAlpha(0.32)
      .setTint(0x00f0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(10);

    this.launcherSprite = this.add
      .image(LAUNCHER_X, LAUNCHER_Y + 60, 'launcher_base')
      .setDisplaySize(136, 152)
      .setDepth(15);

    // ENERGY CANNON barrel core — sits just under the loaded bird and charges up
    // with the drag, then flashes and recoils when the shot leaves the chamber.
    this.launcherCore = this.add
      .image(LAUNCHER_X, LAUNCHER_Y, 'fx_glow')
      .setScale(0.85)
      .setAlpha(0.5)
      .setTint(0x00f0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(18);

    // Mirror flank emitter on the right edge — dim until activated
    this.emitterRGlow = this.add
      .image(this.emitterRX, LAUNCHER_Y + 62, 'fx_glow')
      .setScale(2.8)
      .setAlpha(0.09)
      .setTint(0x00f0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(10);

    this.emitterRSprite = this.add
      .image(this.emitterRX, LAUNCHER_Y + 60, 'launcher_base')
      .setDisplaySize(136, 152)
      .setFlipX(true)
      .setAlpha(0.34)
      .setDepth(15);

    // PROJECT CHAOS event toast — big named-callout banner pinned to the screen
    this.toast = this.add
      .text(this.cameras.main.width / 2, 132, '', {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0b1220',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(41);

    this.setupMatterCollisions();
    this.setupInputHandlers();

    gameBridge.registerController({
      loadLevel: (level) => this.loadLevel(level),
      restartLevel: () => {
        if (this.level) this.loadLevel(this.level);
      },
      togglePause: () => this.setPaused(!this.paused),
      setPaused: (p) => this.setPaused(p),
      triggerAbility: () => this.triggerActiveAbility(),
      adjustZoom: (delta) => this.adjustZoom(delta),
      resetCamera: () => this.resetCamera(),
      setScreenShake: (enabled) => this.vfx.setShakeEnabled(enabled),
      setTrajectoryLength: (len) => {
        this.trajectoryLength = Math.max(8, Math.min(40, len));
      },
      setBirdStages: (stages) => {
        this.birdStages = { ...stages };
      },
      setLoadout: (birds) => {
        this.loadoutBirds = [...birds];
      },
      setAssistSignal: (signal) => {
        this.assistSignal = signal;
      },
    });
  }

  /** Evolution stage (1-3) of a given bird from the player's save. */
  private stageOf(type: ProjectileType): number {
    return clampBirdStage(this.birdStages[type] ?? 1);
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.matter.world.pause();
    } else if (!this.ended) {
      this.matter.world.resume();
    }
    this.emitHudSnapshot(true);
  }

  public adjustZoom(delta: number) {
    this.targetZoom = Phaser.Math.Clamp(this.targetZoom + delta, 0.85, 1.45);
    this.tweens.add({
      targets: this.cameras.main,
      zoom: this.targetZoom,
      duration: 220,
      ease: 'Cubic.easeOut',
    });
    this.emitHudSnapshot(true);
  }

  public resetCamera() {
    this.targetZoom = 1.0;
    this.tweens.add({
      targets: this.cameras.main,
      zoom: 1.0,
      scrollX: 0,
      scrollY: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
    });
    this.emitHudSnapshot(true);
  }

  /**
   * §13 — a short, self-cancelling zoom punch on major explosions. It always
   * eases back to the player's chosen zoom, so it never hijacks aiming.
   */
  private cinematicExplosionZoom(radius: number) {
    if (this.cinePunchCooldown > 0) return;
    this.cinePunchCooldown = 1.1;
    const cam = this.cameras.main;
    const punch = Phaser.Math.Clamp(1 + radius / 2600, 1.05, 1.16);
    this.tweens.add({
      targets: cam,
      zoom: this.targetZoom * punch,
      duration: 130,
      yoyo: true,
      ease: 'Sine.easeOut',
      onComplete: () => {
        cam.setZoom(this.targetZoom);
      },
    });
  }

  private clearEnemyEffects() {
    for (const s of this.shells) {
      s.sprite.destroy();
      s.glow.destroy();
    }
    this.shells = [];
    for (const b of this.beams) b.gfx.destroy();
    this.beams = [];
    for (const w of this.shockwaves) w.gfx.destroy();
    this.shockwaves = [];
    for (const tz of this.enemyMagneticTraps) tz.gfx.destroy();
    this.enemyMagneticTraps = [];
    for (const e of this.enemies) {
      e.turretGfx?.clear();
      e.shieldGfx?.clear();
    }
    this.aiOverlayGfx?.clear();
    this.bossArmorGfx?.clear();
    this.lockReticleGfx?.clear();
    this.lockedEnemy = null;
  }

  private clearLevel() {
    this.time.removeAllEvents();
    this.tweens.killAll();
    this.vfx?.clearAll();
    this.clearEnemyEffects();
    this.parallax?.destroy();
    this.parallax = null;

    // Remove blocks
    for (const b of this.blocks) {
      this.matter.world.remove(b.body);
      b.sprite.destroy();
      b.glow?.destroy();
      b.crackGfx.destroy();
    }
    this.blocks = [];

    // Remove enemies (including red turret indicator graphics!)
    for (const e of this.enemies) {
      this.matter.world.remove(e.body);
      e.sprite.destroy();
      e.glow.destroy();
      e.hpBg.destroy();
      e.hpBar.destroy();
      e.shieldGfx?.destroy();
      e.shieldGfx = undefined;
      e.turretGfx?.destroy();
      e.turretGfx = undefined;
    }
    this.enemies = [];

    // Remove active projectile
    if (this.activeProj) {
      this.matter.world.remove(this.activeProj.body);
      this.activeProj.sprite.destroy();
      this.activeProj.glow.destroy();
      this.activeProj.hpGfx.destroy();
      this.activeProj = null;
    }

    // Queue sprites
    for (const qs of this.queueSprites) qs.destroy();
    this.queueSprites = [];

    // Moving platforms & hazards
    for (const mp of this.movingPlatforms) {
      this.matter.world.remove(mp.body);
      mp.rect.destroy();
    }
    this.movingPlatforms = [];

    for (const rh of this.rotatingHazards) {
      this.matter.world.remove(rh.body);
      rh.rect.destroy();
    }
    this.rotatingHazards = [];

    for (const c of this.crystals) c.sprite.destroy();
    this.crystals = [];

    for (const bh of this.blackHoles) bh.gfx.destroy();
    this.blackHoles = [];

    this.launcherDisruptTimer = 0;
    this.abilityJamTimer = 0;

    for (const h of this.hoops) {
      this.matter.world.remove(h.leftRim);
      this.matter.world.remove(h.rightRim);
      if (h.leftWing) this.matter.world.remove(h.leftWing);
      if (h.rightWing) this.matter.world.remove(h.rightWing);
      if (h.backboard) this.matter.world.remove(h.backboard);
      h.backGfx.destroy();
      h.gfx.destroy();
    }
    this.hoops = [];
    this.lockedEnemy = null;
    this.lockReticleGfx?.clear();

    for (const bp of this.bouncePads) bp.gfx.destroy();
    this.bouncePads = [];

    for (const br of this.boostRings) br.gfx.destroy();
    this.boostRings = [];

    // PROJECT CHAOS machinery
    for (const c of this.crushers) c.gfx.destroy();
    this.crushers = [];
    for (const c of this.conveyors) {
      this.matter.world.remove(c.body);
      c.gfx.destroy();
    }
    this.conveyors = [];
    for (const g of this.generators) {
      this.matter.world.remove(g.body);
      g.gfx.destroy();
    }
    this.generators = [];
    for (const l of this.laserGates) l.gfx.destroy();
    this.laserGates = [];
    this.turretDisabled = false;

    // PROJECT CHAOS expanded machinery
    for (const f of this.fuelTanks) {
      this.matter.world.remove(f.body);
      f.gfx.destroy();
    }
    this.fuelTanks = [];
    for (const s of this.steamPipes) s.gfx.destroy();
    this.steamPipes = [];
    for (const h of this.hooks) h.gfx.destroy();
    this.hooks = [];
    for (const e of this.elevators) {
      this.matter.world.remove(e.body);
      e.gfx.destroy();
    }
    this.elevators = [];
    for (const g of this.gears) {
      this.matter.world.remove(g.body);
      g.gfx.destroy();
    }
    this.gears = [];
    for (const m of this.magnetRails) m.gfx.destroy();
    this.magnetRails = [];

    // PROJECT CHAOS objective props
    if (this.ally) {
      this.ally.sprite.destroy();
      this.ally = null;
    }
    if (this.exitPortal) {
      this.matter.world.remove(this.exitPortal.body);
      this.exitPortal.gfx.destroy();
      this.exitPortal = null;
    }
    if (this.core) {
      this.matter.world.remove(this.core.body);
      this.core.gfx.destroy();
      this.core = null;
    }
    this.surviveTimer = 0;

    // PROJECT CHAOS BOSSES — tear down the encounter driver + armour overlay.
    this.bossController = null;
    this.bossArmorGfx?.destroy();
    this.bossArmorGfx = null;

    for (const zg of this.zoneGraphics) zg.destroy();
    this.zoneGraphics = [];

    if (this.ambientEmitter) {
      this.ambientEmitter.destroy();
      this.ambientEmitter = null;
    }

    if (this.groundBody) {
      this.matter.world.remove(this.groundBody);
      this.groundBody = null;
    }
    for (const w of this.wallBodies) {
      this.matter.world.remove(w);
    }
    this.wallBodies = [];

    this.bgImage?.destroy();
    this.bgImage = null;
    this.groundGfx?.destroy();
    this.groundGfx = null;

    this.bandBackGfx.clear();
    this.bandFrontGfx.clear();
    this.trajectoryGfx.clear();

    this.gravityZones = [];
    this.magneticZones = [];
    this.portals = [];
    this.lavaHazards = [];
    this.windZones = [];
    // ENV EVENTS: drop any meteorites mid-flight and reset transient modifiers.
    for (const m of this.envMeteors) {
      m.sprite.destroy();
      m.glow.destroy();
    }
    this.envMeteors = [];
    this.gustTimer = 0;
    this.gustForce = 0;
    this.gravitySurgeTimer = 0;
  }

  public loadLevel(level: LevelDefinition) {
    this.clearLevel();

    this.level = level;
    this.objective = resolveLevelObjective(level);
    // ARCADE MODE RULES — read the mode's runtime rules so the physics layer can
    // honour time limits, reinforcement waves, no-fail sandboxes and boss chains.
    this.modeRules = level.rules ?? null;
    this.modeWave = 0;
    this.modeTimer = this.modeRules?.timeLimit ?? 0;
    this.waveTimer = this.modeRules?.waves?.interval ?? 0;
    this.bossRushRemaining = this.modeRules?.bossRush ? 4 : 0;
    this.pendingCageIds = [];
    this.ended = false;
    this.paused = false;
    this.matter.world.resume();

    this.score = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.chaosScore = 0;
    this.chaosLabel = 'CALM';
    this.slowMoTimer = 0;
    this.setTimeScale(1);
    this.toastBanner = null;
    if (this.toast) this.toast.setAlpha(0);
    this.bossIntroTimer = 0;
    this.shotsFired = 0;
    this.usedProjectileTypes = [];
    this.combatDirector.reset();
    this.abilityJamTimer = 0;
    this.enemyTactic = 'PATROL';
    this.shotsHit = 0;
    this.currentShotHit = false;
    this.shotHitIds.clear();
    this.lastHitEnvironmental = false;
    this.shotBlocksDestroyed = 0;
    this.shotEnemiesDefeated = 0;
    this.blocksDestroyed = 0;
    this.enemiesDefeated = 0;
    this.bonusCollected = 0;
    this.swishCount = 0;
    this.swishStreak = 0;
    this.bankShots = 0;
    this.onFire = false;
    this.hoopScoreMultiplier = 1;
    this.launcherBaseY = LAUNCHER_Y;
    this.launcherY = LAUNCHER_Y;
    this.playerMaxHp = 150;
    this.playerHp = 150;
    this.activeSide = 'left';
    this.launcherX = LAUNCHER_X;
    this.hitstopTimer = 0;

    // Monotonic per-level difficulty scaling across EVERY level (1 -> 100 -> 105),
    // owned by the DIFFICULTY DIRECTOR so enemy toughness, structure sturdiness,
    // launcher threat and crosswind all rise from one shared, testable curve —
    // with gentle assistance for a player who keeps failing the same level.
    const lvlRank = Math.min(105, Math.max(1, level.isDaily ? 42 : level.id));
    const profile = directDifficulty(lvlRank, level.isDaily, this.assistSignal);
    this.difficulty = profile;
    this.rampNorm = (lvlRank - 1) / 104; // strictly increasing 0.0 -> 1.0
    this.levelPowerScale = profile.levelPowerScale;
    this.enemyHpScale = profile.enemyHpScale;
    this.blockHpScale = profile.blockHpScale;
    this.windForce = profile.windForce;
    this.enemyShellDamage = profile.shellDamage;

    // Crosswind zones: localized air currents that bend shots (adds aiming difficulty)
    this.spawnWindZones(lvlRank, this.rampNorm);
    // ENVIRONMENTAL EVENTS: this world periodically unleashes its signature event.
    // §7 — a level may override the world's event table with its own signature set.
    this.envEvents = new EnvironmentalEventSystem(level.worldId, lvlRank, undefined, level.env);
    this.gustTimer = 0;
    this.gravitySurgeTimer = 0;

    this.waitingForNextShot = false;
    this.settleTimer = 0;
    this.isDraggingAim = false;
    this.isPanning = false;
    this.dragVector.set(0, 0);
    this.levelStartTime = this.time.now;
    this.timeElapsed = 0;

    const worldCfg = WORLDS[level.worldId];
    // World-specific music voicing: every sector transposes the score to its own
    // key, and boss arenas tighten the tempo for urgency.
    soundEngine.setMusicTheme((level.worldId - 1) * 2, level.isBossLevel ? 300 : 340);
    soundEngine.setCombatIntensity(level.isBossLevel ? 0.6 : 0.15);
    // LEVEL IDENTITY — layered on top of the world baseline so every arena plays
    // differently: it bends real gravity and adds a real crosswind component.
    const identity = levelIdentity(level.id, level.worldId);
    this.identity = identity;
    const gScale = (level.gravityScale ?? worldCfg.gravityY) * identity.gravityMult;
    this.baseGravityY = 1.15 * gScale;
    this.matter.world.setGravity(0, this.baseGravityY);
    // §6 — a level's own crosswind override (signed) supersedes the identity bonus.
    if (typeof level.wind === 'number') {
      this.windForce = Phaser.Math.Clamp(level.wind, -0.34, 0.34);
    } else if (identity.windBonus !== 0) {
      this.windForce = Phaser.Math.Clamp(this.windForce + identity.windBonus, -0.34, 0.34);
    }

    // Background image + atmospheric tint
    const bgKey = `bg_world_${level.worldId}`;
    if (this.textures.exists(bgKey) && this.textures.get(bgKey).key !== '__MISSING') {
      this.bgImage = this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, bgKey).setDepth(0);
      this.bgImage.setDisplaySize(WORLD_WIDTH + 700, WORLD_HEIGHT + 450);
      this.bgImage.setScrollFactor(0.92, 1.0);
    } else {
      // Rich gradient fallback matching world theme
      const g = this.add.graphics().setDepth(0);
      g.fillGradientStyle(0x050918, 0x050918, 0x16224a, 0x0d1430, 1);
      g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      const col = Phaser.Display.Color.HexStringToColor(worldCfg.themeColor).color;
      g.fillStyle(col, 0.1);
      g.fillCircle(1220, 220, 180);
      g.fillStyle(col, 0.06);
      g.fillCircle(420, 340, 260);
      this.zoneGraphics.push(g);
    }

    // ── PER-LEVEL ARENA IDENTITY ─────────────────────────────────────────
    // Every level — even inside the same world — gets a unique palette so
    // consecutive arenas never read as the same place: a hue-stepped sky
    // gradient, a hue-tinted backdrop, a diagonal light beam and a hue-shifted
    // ground deck. Golden-angle stepping keeps neighbouring levels far apart on
    // the colour wheel (137.5° apart), so no two in a row share a mood.
    const lvlRnd = mulberry32((level.id * 2654435761) >>> 0);
    const lvlHue = (((level.id * 137.508 + level.worldId * 23) % 360) + 360) % 360;
    const hueColor = (deg: number, sat: number, val: number) =>
      Phaser.Display.Color.HSVToRGB((((deg % 360) + 360) % 360) / 360, sat, val) as Phaser.Display.Color;
    const washColor = hueColor(lvlHue, 0.6, 0.6);
    const washNum = washColor.color;
    const deepColor = hueColor(lvlHue + 55, 0.72, 0.26);

    const sky = this.add.graphics().setDepth(2);
    // Subtle atmospheric wash preserves backdrop art quality while giving each sector a hint of mood.
    sky.fillGradientStyle(washNum, washNum, deepColor.color, deepColor.color, 0.06);
    sky.fillRect(-800, -400, WORLD_WIDTH + 1600, WORLD_HEIGHT + 800);
    this.zoneGraphics.push(sky);

    if (this.bgImage) {
      // Very restrained tint so illustrated backdrops stay crisp, mature, and cohesive.
      const tintT = 0.08;
      const tinted = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.HSVToRGB(0, 0, 1) as Phaser.Display.Color,
        washColor,
        100,
        Math.round(tintT * 100)
      );
      this.bgImage.setTint(Phaser.Display.Color.GetColor(tinted.r, tinted.g, tinted.b));
    }

    // Gentle readability scrim so foreground structures & orbs pop clearly
    const vig = this.add.graphics().setDepth(1);
    vig.fillStyle(0x040712, 0.14);
    vig.fillRect(-600, -400, WORLD_WIDTH + 1200, WORLD_HEIGHT + 800);
    this.zoneGraphics.push(vig);

    // Ambient world particles
    const pCol = Phaser.Display.Color.HexStringToColor(worldCfg.themeColor).color;
    this.ambientEmitter = this.add.particles(0, 0, 'fx_glow', {
      x: { min: 0, max: WORLD_WIDTH },
      y: worldCfg.ambientParticles === 'snow' ? 0 : { min: 80, max: GROUND_Y },
      speedY:
        worldCfg.ambientParticles === 'snow'
          ? { min: 35, max: 75 }
          : worldCfg.ambientParticles === 'lava' || worldCfg.ambientParticles === 'ember'
          ? { min: -65, max: -22 }
          : { min: -16, max: 16 },
      speedX: { min: -18, max: 18 },
      scale: { start: 0.22, end: 0.04 },
      alpha: { start: 0.45, end: 0 },
      lifespan: { min: 2600, max: 5200 },
      // Densest particle field on the later, harder levels
      frequency: Math.round((210 - Math.min(105, level.id) * 1.1) + lvlRnd() * 60),
      tint: [pCol, washNum],
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(3);

    // Ground physics & visuals
    const groundFriction = level.groundFriction ?? worldCfg.groundFriction;
    this.groundBody = this.matter.add.rectangle(WORLD_WIDTH / 2, GROUND_Y + 65, WORLD_WIDTH + 600, 130, {
      isStatic: true,
      friction: groundFriction,
      restitution: 0.12,
      label: 'ground',
    }) as unknown as MatterTypes.Body;

    // Invisible boundary walls far left/right
    const rightWall = this.matter.add.rectangle(WORLD_WIDTH + 160, WORLD_HEIGHT / 2, 80, WORLD_HEIGHT * 2, {
      isStatic: true,
      label: 'wall',
    }) as unknown as MatterTypes.Body;
    const leftWall = this.matter.add.rectangle(-160, WORLD_HEIGHT / 2, 80, WORLD_HEIGHT * 2, {
      isStatic: true,
      label: 'wall',
    }) as unknown as MatterTypes.Body;
    this.wallBodies.push(leftWall, rightWall);

    // Ground deck tinted toward this level's accent hue
    const gMix = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.HexStringToColor(worldCfg.groundColor),
      washColor,
      100,
      42
    );
    const glMix = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.HexStringToColor(worldCfg.groundGlow),
      washColor,
      100,
      58
    );
    const toHex = (c: { r: number; g: number; b: number }) =>
      '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    this.drawGround(toHex(gMix), toHex(glMix), groundFriction < 0.25);
    this.launcherGlow.setTint(pCol);
    this.launcherCore.setTint(pCol);
    this.launcherCharge = 0;
    this.launcherRecoil = 0;

    // PROJECT CHAOS — layered parallax arena environment. Built fresh per level
    // so every world/level combination gets its own seeded skyline, machinery,
    // traffic and atmosphere (pure presentation; no physics impact).
    this.parallax?.destroy();
    this.parallax = new ParallaxEnvironment(this, {
      worldId: (level.worldId ?? 1) as WorldId,
      levelId: level.id,
      palette: { theme: pCol, wash: washNum, deep: deepColor.color },
    });

    // Special environmental zones
    this.gravityZones = level.gravityZones ?? [];
    this.magneticZones = level.magneticZones ?? [];
    this.portals = level.portals ?? [];
    this.lavaHazards = level.lavaHazards ?? [];
    this.renderSpecialZones();

    // Dynamic Basketball Energy Hoops, Bounce Pads & Boost Rings
    this.spawnArenaActionProps(level);

    // PROJECT CHAOS interactive machinery (crushers, conveyors, generators, laser gates)
    this.spawnMachinery(level);

    // Moving platforms
    for (const mpCfg of level.movingPlatforms ?? []) {
      const body = this.matter.add.rectangle(mpCfg.x, mpCfg.y, mpCfg.w, mpCfg.h, {
        isStatic: true,
        friction: 0.8,
        label: 'platform',
      }) as unknown as MatterTypes.Body;
      const matKey = `mat_${mpCfg.material ?? 'alloy'}`;
      const rect = this.add.image(mpCfg.x, mpCfg.y, matKey).setDisplaySize(mpCfg.w, mpCfg.h).setDepth(12);
      rect.setTint(mpCfg.material === 'energy' ? 0x38bdf8 : 0xfbbf24);
      this.movingPlatforms.push({ body, rect, cfg: mpCfg, t: 0 });
    }

    // Rotating hazards
    for (const rhCfg of level.rotatingHazards ?? []) {
      const body = this.matter.add.rectangle(rhCfg.x, rhCfg.y, rhCfg.w, rhCfg.h, {
        isStatic: true,
        restitution: 0.4,
        label: 'hazard',
      }) as unknown as MatterTypes.Body;
      const rect = this.add.image(rhCfg.x, rhCfg.y, 'mat_alloy').setDisplaySize(rhCfg.w, rhCfg.h).setDepth(12);
      rect.setTint(0xfb7185);
      this.rotatingHazards.push({ body, rect, cfg: rhCfg });
    }

    // Blocks
    for (const bCfg of level.blocks) {
      this.spawnBlock(bCfg);
    }
    this.blocksTotal = this.blocks.length;
    // §6 — once the cage bars exist, bind their ids to the captive ally so the
    // ally is freed only when every bar is actually torn down.
    if (this.ally && this.pendingCageIds.length > 0) {
      this.ally.cageIds = this.pendingCageIds.slice();
    }

    // Enemies
    for (const eCfg of level.enemies) {
      this.spawnEnemy(eCfg);
    }
    this.enemiesTotal = this.enemies.length;

    // COUNTER-BATTERY: designate a few defenders as artillery that fires back
    this.assignEnemyTurrets(level);

    // Bonus crystals
    for (const cCfg of level.bonusCrystals ?? []) {
      const gfx = this.add.graphics().setPosition(cCfg.x, cCfg.y).setDepth(20);
      gfx.fillStyle(0x22d3ee, 0.25);
      gfx.fillCircle(0, 0, 26);
      gfx.fillStyle(0x67e8f9, 1);
      gfx.fillPoints(
        [
          { x: 0, y: -18 },
          { x: 13, y: 0 },
          { x: 0, y: 18 },
          { x: -13, y: 0 },
        ],
        true
      );
      gfx.fillStyle(0xffffff, 0.9);
      gfx.fillPoints(
        [
          { x: 0, y: -10 },
          { x: 5, y: -2 },
          { x: 0, y: 6 },
          { x: -5, y: -2 },
        ],
        true
      );
      this.tweens.add({
        targets: gfx,
        y: cCfg.y - 10,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.crystals.push({ cfg: cCfg, sprite: gfx, x: cCfg.x, y: cCfg.y, collected: false });
    }

    // Load projectile queue — equipped elite birds (RewardSystem loadout) are
    // appended as bonus ammunition so unlocks are actually playable.
    const reserve = this.loadoutBirds.filter((t) => !level.projectiles.includes(t));
    this.queue = [...level.projectiles, ...reserve];
    this.renderQueueSprites();
    this.loadNextProjectile();

    // Reset camera nicely
    this.targetZoom = 1.0;
    this.cameras.main.setZoom(1.0);
    this.cameras.main.setScroll(0, 0);

    // PROJECT CHAOS — cinematic boss introduction
    const bossEntity = this.enemies.find((e) => e.type === 'boss');
    if (bossEntity) {
      this.bossController = new BossController(bossArchetypeFor(level.worldId), bossEntity.maxHp);
      this.bossArmorGfx = this.add.graphics().setDepth(24);
      this.playBossIntro(bossEntity);
    }

    this.emitHudSnapshot(true);
  }

  /** Cinematic boss reveal: name toast + camera punch-in. */
  private playBossIntro(boss: EnemyEntity) {
    this.bossIntroTimer = 2.6;
    const arch = this.bossController?.archetype;
    const name = boss.bossName ?? arch?.name ?? 'OVERLORD';
    audioManager.cue('bossIntro');
    this.fireEvent(arch ? arch.intro : `BOSS ENGAGED: ${name}`, '#f87171', 0.75);
    const cam = this.cameras.main;
    this.tweens.add({
      targets: cam,
      zoom: Math.min(1.35, cam.zoom + 0.2),
      duration: 620,
      yoyo: true,
      hold: 480,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.targetZoom = 1.0;
      },
    });
    this.vfx.shake(0.006, 260);
    if (arch) {
      const weakness = PROJECTILES[arch.weakness].name;
      this.vfx.floatingText(
        boss.body.position.x,
        boss.body.position.y - boss.radius - 40,
        `${arch.phases.length}-PHASE • WEAK TO ${weakness}`,
        '#fca5a5',
        18
      );
    }
  }

  /**
   * PROJECT CHAOS BOSSES — advance the live encounter each frame: resolve
   * phase transitions, win vulnerability windows, ring the arena with escorts
   * and paint the destructible armour shell around the boss.
   */
  private updateBoss(dt: number) {
    const boss = this.bossController;
    const en = this.enemies.find((e) => e.type === 'boss' && !e.defeated);
    if (!boss || !en) {
      this.bossArmorGfx?.clear();
      return;
    }
    const events = boss.update(dt, en.hp);
    en.bossStage = boss.phaseNumber;

    if (events.phaseChanged) {
      const def = boss.archetype.phases[boss.phaseNumber - 1];
      en.sprite.setTint(0xfca5a5);
      this.vfx.shockwave(en.body.position.x, en.body.position.y, 260, 0xef4444, 520);
      this.vfx.floatingText(en.body.position.x, en.body.position.y - en.radius - 30, def.label, '#f87171', 22);
      this.vfx.shake(0.016, 320);
      audioManager.cue('bossPhase');
      this.slowMoTimer = 0.55;
      this.setTimeScale(0.55);
      this.fireEvent(def.label, '#f87171', 0.6);
    }

    // Armour shell shatter → damage window opens.
    if (boss.consumeWindowOpened()) {
      this.vfx.shockwave(en.body.position.x, en.body.position.y, 190, 0xfacc15, 420);
      this.vfx.floatingText(en.body.position.x, en.body.position.y - en.radius - 26, 'ARMOUR BREACHED — FIRE!', '#facc15', 20);
      soundEngine.playCombo(2);
    }

    if (events.reinforcement && events.reinforcement.length) {
      this.spawnReinforcements(events.reinforcement, en);
    }

    this.drawBossArmor(en, boss);
  }

  /** Summon a phase-break escort detail around the boss. */
  private spawnReinforcements(types: EnemyType[], boss: EnemyEntity) {
    const bx = boss.body.position.x;
    const by = boss.body.position.y;
    for (let i = 0; i < types.length; i++) {
      const type = types[i];
      const spec = ENEMIES[type];
      const ang = -Math.PI / 3 - i * 0.45;
      const x = Phaser.Math.Clamp(bx + Math.cos(ang) * 135, 620, WORLD_WIDTH - 60);
      const y = Phaser.Math.Clamp(by + Math.sin(ang) * 95 - 30, 90, GROUND_Y - spec.radius - 20);
      this.spawnEnemy({ x, y, type, scale: 0.92 });
      this.vfx.hitFlash(x, y, 0xf43f5e, 30);
    }
    this.enemiesTotal = this.enemies.length;
    this.fireEvent('REINFORCEMENTS INBOUND', '#fb923c', 0.4);
  }

  /** Paint the destructible armour ring around the boss (arc = remaining HP). */
  private drawBossArmor(en: EnemyEntity, boss: BossController) {
    const gfx = this.bossArmorGfx;
    if (!gfx) return;
    gfx.clear();
    if (!boss.armored || this.ended || en.defeated) return;
    const cx = en.body.position.x;
    const cy = en.body.position.y;
    const r = en.radius + 5;
    const glow = boss.vulnerable ? 0xfacc15 : 0x38bdf8;
    gfx.lineStyle(1.4, glow, 0.24);
    gfx.strokeCircle(cx, cy, r);
    gfx.lineStyle(2.4, glow, 0.82);
    gfx.beginPath();
    gfx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, boss.armorRatio), false);
    gfx.strokePath();
  }

  private drawGround(colorHex: string, glowHex: string, isIcy: boolean) {
    const g = this.add.graphics().setDepth(9);
    const col = Phaser.Display.Color.HexStringToColor(colorHex).color;
    const glow = Phaser.Display.Color.HexStringToColor(glowHex).color;

    // Deep slate architectural deck base
    g.fillStyle(col, 0.98);
    g.fillRect(-800, GROUND_Y, WORLD_WIDTH + 1600, WORLD_HEIGHT - GROUND_Y + 600);
    g.fillStyle(0x04070f, 0.55);
    g.fillRect(-800, GROUND_Y, WORLD_WIDTH + 1600, WORLD_HEIGHT - GROUND_Y + 600);

    // Subtle brushed-steel top bevel
    g.fillStyle(isIcy ? 0x94a3b8 : 0x1e293b, 0.85);
    g.fillRect(-800, GROUND_Y, WORLD_WIDTH + 1600, 10);

    // Restrained hairline rim light (replaces harsh neon strip)
    g.fillStyle(glow, 0.42);
    g.fillRect(-800, GROUND_Y, WORLD_WIDTH + 1600, 2);
    g.fillStyle(0xffffff, 0.14);
    g.fillRect(-800, GROUND_Y, WORLD_WIDTH + 1600, 1);

    // Refined architectural deck panel seams
    g.lineStyle(1, 0xffffff, 0.05);
    for (let x = -700; x <= WORLD_WIDTH + 700; x += 120) {
      g.lineBetween(x, GROUND_Y + 10, x - 36, GROUND_Y + 260);
    }
    g.lineBetween(-800, GROUND_Y + 52, WORLD_WIDTH + 800, GROUND_Y + 52);
    g.lineBetween(-800, GROUND_Y + 116, WORLD_WIDTH + 800, GROUND_Y + 116);

    // Subtle launcher pedestal pads
    g.fillStyle(glow, 0.08);
    g.fillRoundedRect(LAUNCHER_X - 72, GROUND_Y - 1, 144, 12, 3);
    g.fillStyle(glow, 0.06);
    g.fillRoundedRect(this.emitterRX - 72, GROUND_Y - 1, 144, 12, 3);

    this.groundGfx = g;
  }

  private renderSpecialZones() {
    // Gravity zones — restrained translucent bounds with subtle label
    for (const gz of this.gravityZones) {
      const isRev = gz.gravityScale < 0;
      const color = isRev ? 0xf43f5e : 0x10b981;
      const g = this.add.graphics().setDepth(4);
      g.fillStyle(color, 0.06);
      g.fillRoundedRect(gz.x - gz.w / 2, gz.y - gz.h / 2, gz.w, gz.h, 14);
      g.lineStyle(1.2, color, 0.28);
      g.strokeRoundedRect(gz.x - gz.w / 2, gz.y - gz.h / 2, gz.w, gz.h, 14);
      this.zoneGraphics.push(g);

      const lbl = this.add
        .text(gz.x, gz.y - gz.h / 2 + 16, gz.label ?? (isRev ? 'REV-G' : 'LOW-G'), {
          fontFamily: 'Space Grotesk, Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: isRev ? '#fda4af' : '#6ee7b7',
        })
        .setOrigin(0.5)
        .setAlpha(0.55)
        .setDepth(5);
      this.zoneGraphics.push(lbl);
    }

    // Magnetic zones
    for (const mz of this.magneticZones) {
      const g = this.add.graphics().setDepth(4);
      g.fillStyle(0x818cf8, 0.07);
      g.fillCircle(mz.x, mz.y, mz.radius);
      g.lineStyle(1.2, 0x818cf8, 0.34);
      g.strokeCircle(mz.x, mz.y, mz.radius);
      g.lineStyle(1, 0x34d399, 0.26);
      g.strokeCircle(mz.x, mz.y, mz.radius * 0.58);
      g.fillStyle(0x818cf8, 0.65);
      g.fillCircle(mz.x, mz.y, 7);
      this.zoneGraphics.push(g);

      this.tweens.add({
        targets: g,
        alpha: { from: 0.6, to: 0.95 },
        duration: 1400,
        yoyo: true,
        repeat: -1,
      });
    }

    // Portals — sleek dimensional rings instead of oversized harsh circles
    for (const pt of this.portals) {
      const col = Phaser.Display.Color.HexStringToColor(pt.color).color;
      for (const [px, py] of [[pt.ax, pt.ay], [pt.bx, pt.by]]) {
        const ring = this.add.image(px, py, 'fx_ring').setTint(col).setScale(0.48).setAlpha(0.72).setDepth(11).setBlendMode(Phaser.BlendModes.ADD);
        const core = this.add.image(px, py, 'fx_glow').setTint(col).setScale(1.1).setAlpha(0.24).setDepth(10).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: ring, scale: { from: 0.44, to: 0.54 }, alpha: { from: 0.55, to: 0.85 }, duration: 1200, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: core, alpha: { from: 0.16, to: 0.34 }, duration: 950, yoyo: true, repeat: -1 });
        this.zoneGraphics.push(ring, core);
      }
    }

    // Lava hazards
    for (const lv of this.lavaHazards) {
      const g = this.add.graphics().setDepth(10);
      g.fillStyle(0xff4500, 0.92);
      g.fillRoundedRect(lv.x - lv.w / 2, lv.y - lv.h / 2, lv.w, lv.h, 6);
      g.fillStyle(0xfbbf24, 0.85);
      g.fillRect(lv.x - lv.w / 2 + 6, lv.y - lv.h / 2 + 2, lv.w - 12, 6);
      this.zoneGraphics.push(g);
      this.tweens.add({ targets: g, alpha: { from: 0.78, to: 1 }, duration: 550, yoyo: true, repeat: -1 });
    }
  }

  /**
   * CROSSWIND ZONES — deterministic localized air currents placed in the flight
   * corridor. They push airborne shots sideways (or vertically) so the player has
   * to lead the aim off-angle. Count/strength grow monotonically with the campaign.
   */
  private spawnWindZones(lvlRank: number, norm: number) {
    this.windZones = [];
    if (lvlRank < 8) return; // calm early campaign

    const rng = mulberry32(lvlRank * 7919 + 13);
    const count = lvlRank >= 45 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const w = Math.round(200 + rng() * 170);
      const h = Math.round(170 + rng() * 150);
      const x = Math.round(560 + rng() * 580);
      const y = Math.round(300 + rng() * 290);
      const vertical = lvlRank >= 25 && rng() > 0.62;
      const dir = (lvlRank + i) % 2 === 0 ? 1 : -1;
      const power = 0.05 + norm * 0.16;
      this.windZones.push({
        x,
        y,
        w,
        h,
        vx: vertical ? 0 : Number((power * dir).toFixed(3)),
        vy: vertical ? Number((power * dir).toFixed(3)) : 0,
      });
    }

    for (const wz of this.windZones) this.renderWindZone(wz);
  }

  private renderWindZone(wz: WindZone) {
    // Sleek minimal wind streamlines — communicates direction cleanly without boxy UI borders or text labels
    const g = this.add.graphics().setDepth(4);
    const horizontal = Math.abs(wz.vx) >= Math.abs(wz.vy);
    const dirSign = Math.sign(horizontal ? wz.vx : wz.vy) || 1;
    g.lineStyle(1.4, 0xbae6fd, 0.24);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      if (horizontal) {
        const ly = wz.y - wz.h / 2 + 28 + (r / (rows - 1)) * (wz.h - 56);
        const lx = wz.x + (dirSign > 0 ? -42 : 42);
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx + dirSign * 84, ly);
        g.lineTo(lx + dirSign * 74, ly - 5);
        g.moveTo(lx + dirSign * 84, ly);
        g.lineTo(lx + dirSign * 74, ly + 5);
        g.strokePath();
      } else {
        const lx = wz.x - wz.w / 2 + 28 + (r / (rows - 1)) * (wz.w - 56);
        const ly = wz.y + (dirSign > 0 ? -42 : 42);
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx, ly + dirSign * 84);
        g.lineTo(lx - 5, ly + dirSign * 74);
        g.moveTo(lx, ly + dirSign * 84);
        g.lineTo(lx + 5, ly + dirSign * 74);
        g.strokePath();
      }
    }
    this.zoneGraphics.push(g);
    this.tweens.add({ targets: g, alpha: { from: 0.35, to: 0.85 }, duration: 1500, yoyo: true, repeat: -1 });
  }

  private spawnArenaActionProps(level: LevelDefinition) {
    // STRICTLY MONOTONIC LEVEL-BY-LEVEL DIFFICULTY RAMP (1 -> 2 -> 3 -> ... -> 100 -> 105)
    const lvlRank = Math.min(105, Math.max(1, level.isDaily ? 42 : level.id));
    const prog = (lvlRank - 1) / 104; // strictly grows every single level!
    const speedScale = 0.58 + prog * 1.12 + (level.isBossLevel ? 0.14 : 0);

    // 1. PRIMARY HORIZONTAL OBSTACLE RING — the single basket/gate per level.
    //    Keeps fair clearance for every projectile even at peak campaign rank.
    const stdRadius = Math.round(Phaser.Math.Linear(66, 46, prog));
    const stdWingW = Math.round(Phaser.Math.Linear(16, 68, prog));
    const mainX = 595 + ((lvlRank - 1) % 3) * 32;
    const mainY = 445 - (level.worldId % 3) * 26 + ((lvlRank * 13) % 32) - 16;
    const ampX = Math.round(Phaser.Math.Linear(34, 118, prog));
    const ampY = lvlRank <= 2 ? 0 : Math.round(Phaser.Math.Linear(8, 34, prog));
    const mainSpeed = 0.85 * speedScale;
    switch (level.hoopMode ?? 'standard') {
      case 'wide':
        // A huge, still, open ring — pure aim, the gentlest gate.
        this.createEnergyHoop(620, 430, 78, 0, 0, 0, 0, 0, false);
        break;
      case 'tiny':
        // A small, fast-sliding precision ring. Radius must clear the largest
        // bird body (titan r26 => 52px) through the rim gap, so it stays a
        // precision shot without being physically impossible.
        this.createEnergyHoop(600, 430, 44, 0, Math.round(80 * speedScale), 0, 1.15 * speedScale, 0, false);
        break;
      case 'high':
        // Elevated ring — forces steep arcs that drop through.
        this.createEnergyHoop(612, 300, 46, 40, Math.round(58 * speedScale), 0, 0.95 * speedScale, 0, false);
        break;
      case 'low':
        // Low ring hugging the approach corridor.
        this.createEnergyHoop(600, 516, 54, 34, Math.round(42 * speedScale), 0, 0.9 * speedScale, 0, false);
        break;
      case 'static':
        // A fixed ring — no motion, purely about trajectory.
        this.createEnergyHoop(610, 430, 52, 0, 0, 0, 0, 0, false);
        break;
      case 'dual':
        // Two rings on opposite phases — thread either one to satisfy the gate.
        this.createEnergyHoop(600, 356, 46, 22, Math.round(40 * speedScale), 0, 0.8 * speedScale, 0, false);
        this.createEnergyHoop(600, 500, 46, 22, Math.round(40 * speedScale), 0, 0.8 * speedScale, Math.PI, false);
        break;
      case 'erratic':
        // Fast, wide, two-axis drift — the hardest basket to predict.
        this.createEnergyHoop(600, 400, stdRadius, 0, Math.round(148 * speedScale), Math.round(58 * speedScale), 2.3 * speedScale, 0, false);
        break;
      default:
        this.createEnergyHoop(mainX, mainY, stdRadius, stdWingW, ampX, ampY, mainSpeed, 0, false);
    }

    // 2. MOVING MID-AIR CRIMSON SHIELD BLOCKER — the one moving obstacle.
    //    Unlocks at Level 4+, widens & accelerates every level.
    if (lvlRank >= 4) {
      const shieldW = Math.round(Phaser.Math.Linear(74, 152, prog));
      const sy = 555 + (lvlRank % 2) * 34;
      const shieldBody = this.matter.add.rectangle(690, sy, shieldW, 18, {
        isStatic: true,
        restitution: 0.85,
        friction: 0.1,
        label: 'platform',
      }) as unknown as MatterTypes.Body;
      (shieldBody as unknown as { __kind: string }).__kind = 'wing';
      const shieldImg = this.add.image(690, sy, 'mat_alloy').setDisplaySize(shieldW, 18).setDepth(14);
      shieldImg.setTint(0xf43f5e);
      this.movingPlatforms.push({
        body: shieldBody,
        rect: shieldImg,
        cfg: {
          x: 690,
          y: sy,
          w: shieldW,
          h: 18,
          dx: Math.round(Phaser.Math.Linear(46, 126, prog)),
          dy: lvlRank >= 25 ? Math.round(14 + prog * 28) : 0,
          speed: 0.92 * speedScale,
          material: 'alloy',
        },
        t: lvlRank * 0.6,
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  PROJECT CHAOS — INTERACTIVE MACHINERY
  // ═══════════════════════════════════════════════════════════════════════

  /** Spawn all signature machinery declared by the level definition. */
  private spawnMachinery(level: LevelDefinition) {
    for (const cfg of level.crushers ?? []) {
      const gfx = this.add.graphics().setDepth(19);
      this.crushers.push({ cfg, gfx, headY: cfg.y, t: cfg.phase ?? 0, slammedThisCycle: false });
    }
    for (const cfg of level.conveyors ?? []) {
      const body = this.matter.add.rectangle(cfg.x, cfg.y, cfg.w, cfg.h, {
        isStatic: true,
        friction: 0.9,
        label: 'conveyor',
      }) as unknown as MatterTypes.Body;
      const gfx = this.add.graphics().setDepth(13);
      this.conveyors.push({ cfg, body, gfx });
    }
    for (const cfg of level.generators ?? []) {
      const radius = cfg.radius ?? 34;
      const maxHp = cfg.hp ?? 160;
      const body = this.matter.add.circle(cfg.x, cfg.y, radius, {
        isStatic: true,
        label: 'generator',
      }) as unknown as MatterTypes.Body;
      const gfx = this.add.graphics().setDepth(18);
      const entity: GeneratorEntity = { cfg, body, gfx, x: cfg.x, y: cfg.y, radius, hp: maxHp, maxHp, destroyed: false };
      (body as unknown as { __entity: GeneratorEntity; __kind: string }).__entity = entity;
      (body as unknown as { __kind: string }).__kind = 'generator';
      this.generators.push(entity);
    }
    for (const cfg of level.laserGates ?? []) {
      const gfx = this.add.graphics().setDepth(21);
      this.laserGates.push({ cfg, gfx, t: cfg.phase ?? 0, charged: false });
    }
    for (const cfg of level.fuelTanks ?? []) {
      const hp = cfg.hp ?? 90;
      const body = this.matter.add.rectangle(cfg.x, cfg.y, cfg.w, cfg.h, {
        friction: 0.6,
        frictionStatic: 1,
        restitution: 0.04,
        density: 0.0016,
        label: 'fueltank',
      }) as unknown as MatterTypes.Body;
      const gfx = this.add.graphics().setDepth(16);
      const entity: FuelTankEntity = { cfg, body, gfx, x: cfg.x, y: cfg.y, w: cfg.w, h: cfg.h, hp, maxHp: hp, exploded: false, t: 0 };
      (body as unknown as { __entity: FuelTankEntity; __kind: string }).__entity = entity;
      (body as unknown as { __kind: string }).__kind = 'fueltank';
      this.fuelTanks.push(entity);
    }
    for (const cfg of level.steamPipes ?? []) {
      const gfx = this.add.graphics().setDepth(14);
      this.steamPipes.push({ cfg, gfx, t: cfg.phase ?? 0 });
    }
    for (const cfg of level.hooks ?? []) {
      const gfx = this.add.graphics().setDepth(20);
      this.hooks.push({
        cfg,
        gfx,
        t: cfg.phase ?? 0,
        bobX: cfg.x,
        bobY: cfg.y + cfg.length,
        prevX: cfg.x,
        prevY: cfg.y + cfg.length,
      });
    }
    for (const cfg of level.elevators ?? []) {
      const body = this.matter.add.rectangle(cfg.x, cfg.topY, cfg.w, cfg.h, {
        isStatic: true,
        friction: 0.85,
        label: 'elevator',
      }) as unknown as MatterTypes.Body;
      const gfx = this.add.graphics().setDepth(13);
      const entity: ElevatorEntity = { cfg, body, gfx, t: cfg.phase ?? 0, y: cfg.topY };
      (body as unknown as { __entity: ElevatorEntity; __kind: string }).__entity = entity;
      (body as unknown as { __kind: string }).__kind = 'elevator';
      this.elevators.push(entity);
    }
    for (const cfg of level.gears ?? []) {
      const gfx = this.add.graphics().setDepth(16);
      const body = this.matter.add.circle(cfg.x, cfg.y, cfg.radius * 0.72, {
        isStatic: true,
        restitution: 0.42,
        friction: 0.35,
        label: 'gear',
      }) as unknown as MatterTypes.Body;
      (body as unknown as { __kind: string }).__kind = 'gear';
      this.gears.push({ cfg, body, gfx, t: 0 });
    }
    for (const cfg of level.magnetRails ?? []) {
      const gfx = this.add.graphics().setDepth(12);
      this.magnetRails.push({ cfg, gfx });
    }
    // Breakable bridges — expand each span into indestructible-looking static
    // planks that shatter when shot, opening (or plugging) the firing lane.
    for (const cfg of level.bridges ?? []) {
      const segs = Math.max(2, cfg.segments ?? Math.max(2, Math.round(cfg.w / 46)));
      const plankW = cfg.w / segs;
      const h = cfg.h ?? 16;
      const material = cfg.material ?? 'wood';
      const left = cfg.x - cfg.w / 2;
      for (let i = 0; i < segs; i++) {
        this.spawnBlock({
          x: left + plankW * (i + 0.5),
          y: cfg.y,
          w: plankW - 2,
          h,
          material,
          isStatic: true,
          breakable: true,
        });
      }
    }

    // ── Objective props ────────────────────────────────────────────────
    if (level.rescueAlly) this.spawnAlly(level.rescueAlly);
    if (level.exitPortal) this.spawnExitPortal(level.exitPortal);
    if (level.energyCore) this.spawnEnergyCore(level.energyCore);
  }

  /** Spawn the friendly robot held in a cage (rescue objectives). */
  private spawnAlly(cfg: RescueAlly) {
    const gfx = this.add.graphics();
    gfx.fillStyle(0x22d3ee, 0.95);
    gfx.fillCircle(0, 0, 18);
    gfx.lineStyle(3, 0x0ea5e9, 1);
    gfx.strokeCircle(0, 0, 18);
    gfx.fillStyle(0x0f172a, 1);
    gfx.fillCircle(-6, -4, 3.4);
    gfx.fillCircle(6, -4, 3.4);
    gfx.lineStyle(2, 0x0f172a, 1);
    gfx.lineBetween(-6, 6, 6, 6);
    const label = this.add
      .text(0, 30, 'ALLY', { fontFamily: 'Orbitron, sans-serif', fontSize: '11px', color: '#67e8f9' })
      .setOrigin(0.5);
    const container = this.add.container(cfg.x, cfg.y, [gfx, label]).setDepth(17);
    this.ally = { x: cfg.x, y: cfg.y, cageIds: cfg.cageIds ?? [], sprite: container, freed: false, t: 0 };
  }

  /** Spawn the exit portal (activated by a projectile strike). */
  private spawnExitPortal(cfg: ExitPortal) {
    const radius = cfg.radius ?? 44;
    const gfx = this.add.graphics().setDepth(18);
    const body = this.matter.add.circle(cfg.x, cfg.y, radius, {
      isStatic: true,
      isSensor: true,
      label: 'exitportal',
    }) as unknown as MatterTypes.Body;
    (body as unknown as { __kind: string }).__kind = 'exitportal';
    this.exitPortal = { x: cfg.x, y: cfg.y, radius, body, gfx, activated: false, t: 0 };
  }

  /** Spawn the friendly energy core that must survive (protect objectives). */
  private spawnEnergyCore(cfg: EnergyCore) {
    const radius = cfg.radius ?? 30;
    const gfx = this.add.graphics().setDepth(18);
    const body = this.matter.add.circle(cfg.x, cfg.y, radius, {
      isStatic: true,
      label: 'energycore',
    }) as unknown as MatterTypes.Body;
    (body as unknown as { __kind: string }).__kind = 'energycore';
    this.core = { x: cfg.x, y: cfg.y, radius, body, hp: cfg.hp, maxHp: cfg.hp, gfx, destroyed: false };
  }

  /** Animate + resolve every active mechanism each frame. */
  private updateMachinery(dt: number) {
    // --- CRUSHERS: accelerate down, slam, retract ---
    for (const c of this.crushers) {
      c.t += dt / Math.max(0.6, c.cfg.period);
      const cycle = c.t % 1;
      // 0.0-0.45 retracted hold, 0.45-0.6 rapid slam, 0.6-1.0 slow retract
      let frac: number;
      if (cycle < 0.45) frac = 0;
      else if (cycle < 0.6) frac = (cycle - 0.45) / 0.15;
      else frac = 1 - (cycle - 0.6) / 0.4;
      frac = Phaser.Math.Clamp(frac, 0, 1);
      c.headY = c.cfg.y + frac * c.cfg.drop;

      const g = c.gfx;
      g.clear();
      // Rails
      g.lineStyle(5, 0x334155, 0.85);
      g.lineBetween(c.cfg.x - c.cfg.w / 2 + 8, c.cfg.y - 120, c.cfg.x - c.cfg.w / 2 + 8, c.headY);
      g.lineBetween(c.cfg.x + c.cfg.w / 2 - 8, c.cfg.y - 120, c.cfg.x + c.cfg.w / 2 - 8, c.headY);
      // Piston rod
      g.lineStyle(10, 0x64748b, 0.9);
      g.lineBetween(c.cfg.x, c.cfg.y - 130, c.cfg.x, c.headY);
      // Crushing head
      g.fillStyle(0x1e293b, 0.98);
      g.fillRoundedRect(c.cfg.x - c.cfg.w / 2, c.headY, c.cfg.w, c.cfg.h, 6);
      g.lineStyle(3, 0xf43f5e, 0.92);
      g.strokeRoundedRect(c.cfg.x - c.cfg.w / 2, c.headY, c.cfg.w, c.cfg.h, 6);
      // Hazard teeth
      g.fillStyle(0xf43f5e, 0.85);
      for (let k = 0; k < 5; k++) {
        const tx = c.cfg.x - c.cfg.w / 2 + 8 + k * ((c.cfg.w - 16) / 4);
        g.fillTriangle(tx - 5, c.headY + c.cfg.h, tx + 5, c.headY + c.cfg.h, tx, c.headY + c.cfg.h + 12);
      }

      // Bottom of the strike = crush whatever is beneath the head
      if (frac > 0.9 && !c.slammedThisCycle) {
        c.slammedThisCycle = true;
        this.crushAt(c.cfg.x, c.headY + c.cfg.h, c.cfg.w);
      }
      if (frac < 0.4) c.slammedThisCycle = false;
    }

    // --- CONVEYORS: drag bodies resting on the belt ---
    for (const cv of this.conveyors) {
      const dir = cv.cfg.dir ?? 1;
      const topY = cv.cfg.y - cv.cfg.h / 2;
      const halfW = cv.cfg.w / 2;
      const beltSpeed = cv.cfg.speed * dir;
      const applyTo = (body: MatterTypes.Body, radius: number) => {
        const bx = body.position.x;
        const by = body.position.y;
        if (Math.abs(bx - cv.cfg.x) <= halfW + radius && Math.abs(by + radius - topY) < 14) {
          MatterBody.setVelocity(body, { x: Phaser.Math.Linear(body.velocity.x, beltSpeed, 0.28), y: body.velocity.y });
        }
      };
      if (this.shotsFired > 0) {
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          applyTo(b.body, Math.max(b.w, b.h) / 2);
        }
        // Belts only carry defenders once the player has engaged.
        for (const e of this.enemies) {
          if (e.defeated || ENEMIES[e.type].flying) continue;
          applyTo(e.body, e.radius);
        }
      }
      // Belt animation
      const g = cv.gfx;
      g.clear();
      g.fillStyle(0x0f172a, 0.95);
      g.fillRoundedRect(cv.cfg.x - halfW, topY, cv.cfg.w, cv.cfg.h, 4);
      g.lineStyle(2, 0x38bdf8, 0.8);
      g.strokeRoundedRect(cv.cfg.x - halfW, topY, cv.cfg.w, cv.cfg.h, 4);
      const scroll = (this.timeElapsed * cv.cfg.speed) % 26;
      g.lineStyle(3, 0x67e8f9, 0.85);
      for (let x = -26; x < cv.cfg.w + 26; x += 26) {
        const px = dir > 0 ? cv.cfg.x - halfW + ((x + scroll) % (cv.cfg.w + 26)) : cv.cfg.x + halfW - ((x + scroll) % (cv.cfg.w + 26));
        g.lineBetween(px, topY + 3, px - dir * 9, topY + cv.cfg.h - 3);
      }
    }

    // --- GENERATORS: pulsing power nodes ---
    for (const gen of this.generators) {
      if (gen.destroyed) continue;
      const g = gen.gfx;
      g.clear();
      const pulse = 0.6 + Math.sin(this.timeElapsed * 4) * 0.25;
      g.fillStyle(0x1e293b, 0.95);
      g.fillCircle(gen.x, gen.y, gen.radius);
      g.lineStyle(4, 0x34d399, pulse);
      g.strokeCircle(gen.x, gen.y, gen.radius);
      g.lineStyle(2, 0xa7f3d0, 0.9);
      g.strokeCircle(gen.x, gen.y, gen.radius * 0.55);
      g.fillStyle(0x34d399, pulse);
      g.fillCircle(gen.x, gen.y, gen.radius * 0.3);
      // HP arc
      const pct = Phaser.Math.Clamp(gen.hp / gen.maxHp, 0, 1);
      g.lineStyle(5, pct > 0.5 ? 0x22c55e : pct > 0.25 ? 0xf59e0b : 0xef4444, 0.95);
      g.beginPath();
      g.arc(gen.x, gen.y, gen.radius + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      g.strokePath();
    }

    // --- LASER GATES: alternate charge, vaporize shots crossing the beam ---
    for (const lg of this.laserGates) {
      lg.t += dt;
      const cycle = (lg.t % Math.max(0.8, lg.cfg.period)) / Math.max(0.8, lg.cfg.period);
      lg.charged = cycle < 0.55;
      const x0 = lg.cfg.x - lg.cfg.w / 2;
      const x1 = lg.cfg.x + lg.cfg.w / 2;
      const g = lg.gfx;
      g.clear();
      // Emitter pods
      for (const ex of [x0, x1]) {
        g.fillStyle(0x1e293b, 0.98);
        g.fillRoundedRect(ex - 9, lg.cfg.y - 26, 18, 52, 4);
        g.lineStyle(2.5, lg.charged ? 0xf43f5e : 0x475569, 0.95);
        g.strokeRoundedRect(ex - 9, lg.cfg.y - 26, 18, 52, 4);
      }
      if (lg.charged) {
        const flick = 0.75 + Math.sin(this.timeElapsed * 40) * 0.25;
        g.lineStyle(10, 0xf43f5e, 0.28 * flick);
        g.lineBetween(x0 + 9, lg.cfg.y, x1 - 9, lg.cfg.y);
        g.lineStyle(4, 0xff6b6b, 0.95 * flick);
        g.lineBetween(x0 + 9, lg.cfg.y, x1 - 9, lg.cfg.y);
        g.lineStyle(1.6, 0xffffff, flick);
        g.lineBetween(x0 + 9, lg.cfg.y, x1 - 9, lg.cfg.y);
      } else {
        g.lineStyle(2, 0x475569, 0.5);
        g.lineBetween(x0 + 9, lg.cfg.y, x1 - 9, lg.cfg.y);
      }

      // Vaporize the active shot crossing a charged beam
      if (lg.charged) {
        const p = this.activeProj;
        if (p && !p.removed && p.launched) {
          const px = p.body.position.x;
          const py = p.body.position.y;
          if (px >= x0 - 4 && px <= x1 + 4 && Math.abs(py - lg.cfg.y) <= 16 + p.radius) {
            this.vfx.explosion(px, py, 110, '#f43f5e');
            this.vfx.floatingText(px, py - 26, 'VAPORIZED!', '#fca5a5', 20);
            this.vfx.shake(0.005, 160);
            soundEngine.playElectric();
            soundEngine.playExplosion(0.8);
            this.retireActiveProjectile();
          }
        }
      }
    }

    // --- FUEL TANKS: heavy, volatile, detonate on impact ---
    for (const ft of this.fuelTanks) {
      if (ft.exploded) continue;
      ft.t += dt;
      ft.x = ft.body.position.x;
      ft.y = ft.body.position.y;
      const g = ft.gfx;
      g.clear();
      const halfW = ft.w / 2;
      const halfH = ft.h / 2;
      g.fillStyle(0x7f1d1d, 0.98);
      g.fillRoundedRect(ft.x - halfW, ft.y - halfH, ft.w, ft.h, 6);
      g.lineStyle(3, 0xef4444, 0.95);
      g.strokeRoundedRect(ft.x - halfW, ft.y - halfH, ft.w, ft.h, 6);
      // hazard stripes
      g.fillStyle(0xfbbf24, 0.85);
      for (let s = -halfW + 4; s < halfW - 6; s += 12) {
        g.fillRect(ft.x + s, ft.y - 3, 6, 6);
      }
      const pct = Phaser.Math.Clamp(ft.hp / ft.maxHp, 0, 1);
      g.fillStyle(pct > 0.5 ? 0x22c55e : pct > 0.25 ? 0xf59e0b : 0xef4444, 1);
      g.fillRect(ft.x - halfW, ft.y - halfH - 8, ft.w * pct, 3);
    }

    // --- STEAM PIPES: periodic jets that shove bodies and bend shots ---
    for (const sp of this.steamPipes) {
      sp.t += dt;
      const cyc = (sp.t % Math.max(0.7, sp.cfg.period)) / Math.max(0.7, sp.cfg.period);
      const on = cyc < 0.55;
      const ang = sp.cfg.angle ?? -Math.PI / 2;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const ex = sp.cfg.x + dx * sp.cfg.reach;
      const ey = sp.cfg.y + dy * sp.cfg.reach;
      const g = sp.gfx;
      g.clear();
      g.fillStyle(0x334155, 1);
      g.fillCircle(sp.cfg.x, sp.cfg.y, 12);
      g.lineStyle(3, 0x94a3b8, 1);
      g.strokeCircle(sp.cfg.x, sp.cfg.y, 12);
      if (on) {
        const puff = 0.55 + Math.sin(this.timeElapsed * 30) * 0.2;
        g.lineStyle(14, 0x67e8f9, 0.22 * puff);
        g.lineBetween(sp.cfg.x, sp.cfg.y, ex, ey);
        g.lineStyle(5, 0xa5f3fc, 0.55 * puff);
        g.lineBetween(sp.cfg.x, sp.cfg.y, ex, ey);
      }
      if (on) {
        const push = sp.cfg.power * 0.00008;
        const tryPush = (body: MatterTypes.Body, radius: number) => {
          const bx = body.position.x;
          const by = body.position.y;
          const along = ((bx - sp.cfg.x) * dx + (by - sp.cfg.y) * dy) / sp.cfg.reach;
          if (along < 0 || along > 1) return;
          const px = sp.cfg.x + dx * sp.cfg.reach * along;
          const py = sp.cfg.y + dy * sp.cfg.reach * along;
          if (Math.hypot(bx - px, by - py) < 26 + radius) {
            MatterBody.applyForce(body, body.position, { x: dx * push * body.mass, y: dy * push * body.mass });
          }
        };
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          tryPush(b.body, Math.max(b.w, b.h) / 2);
        }
        // Machined steam only shoves defenders once the player has engaged,
        // so a jet can never walk an enemy off the map pre-shot.
        if (this.shotsFired > 0) {
          for (const e of this.enemies) {
            if (e.defeated || ENEMIES[e.type].flying) continue;
            tryPush(e.body, e.radius);
          }
        }
        const ap = this.activeProj;
        if (ap && !ap.removed && ap.launched) tryPush(ap.body, ap.radius);
      }
    }

    // --- SWINGING HOOKS: pendulums that smash whatever they strike ---
    for (const hk of this.hooks) {
      hk.t += dt;
      const ang = Math.sin((hk.t / Math.max(0.5, hk.cfg.period)) * Math.PI * 2 + (hk.cfg.phase ?? 0)) * hk.cfg.amp;
      hk.prevX = hk.bobX;
      hk.prevY = hk.bobY;
      hk.bobX = hk.cfg.x + Math.sin(ang) * hk.cfg.length;
      hk.bobY = hk.cfg.y + Math.cos(ang) * hk.cfg.length;
      const g = hk.gfx;
      g.clear();
      g.lineStyle(4, 0x475569, 1);
      g.lineBetween(hk.cfg.x, hk.cfg.y, hk.bobX, hk.bobY);
      g.fillStyle(0x1e293b, 1);
      g.fillCircle(hk.cfg.x, hk.cfg.y, 8);
      g.lineStyle(5, 0xf59e0b, 1);
      g.beginPath();
      g.arc(hk.bobX, hk.bobY, 16, Math.PI * 0.2, Math.PI * 0.8);
      g.strokePath();
      const swingSpeed = Math.hypot(hk.bobX - hk.prevX, hk.bobY - hk.prevY) / Math.max(dt, 1e-3);
      // The pendulum is inert until the player engages, matching the crusher
      // rule — it must never smash the fortress before the first shot.
      if (swingSpeed > 110 && this.shotsFired > 0) {
        const impact = Math.min(140, swingSpeed * 0.4);
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          if (Math.hypot(b.body.position.x - hk.bobX, b.body.position.y - hk.bobY) < 18 + Math.max(b.w, b.h) / 2) {
            this.damageBlock(b, impact * 0.6);
          }
        }
        for (const e of this.enemies) {
          if (e.defeated) continue;
          if (Math.hypot(e.body.position.x - hk.bobX, e.body.position.y - hk.bobY) < 18 + e.radius) {
            this.damageEnemy(e, impact * 0.5, true);
          }
        }
      }
    }

    // --- HYDRAULIC ELEVATORS: ride vertically, carrying what stands on them ---
    for (const el of this.elevators) {
      el.t += dt;
      const frac = (Math.sin((el.t / Math.max(0.8, el.cfg.period)) * Math.PI * 2 + (el.cfg.phase ?? 0)) + 1) / 2;
      el.y = Phaser.Math.Linear(el.cfg.topY, el.cfg.bottomY, frac);
      MatterBody.setPosition(el.body, { x: el.cfg.x, y: el.y });
      const g = el.gfx;
      g.clear();
      g.fillStyle(0x0f172a, 0.95);
      g.fillRoundedRect(el.cfg.x - el.cfg.w / 2, el.y - el.cfg.h / 2, el.cfg.w, el.cfg.h, 4);
      g.lineStyle(3, 0x38bdf8, 0.9);
      g.strokeRoundedRect(el.cfg.x - el.cfg.w / 2, el.y - el.cfg.h / 2, el.cfg.w, el.cfg.h, 4);
      // hydraulic column
      g.lineStyle(6, 0x475569, 0.7);
      g.lineBetween(el.cfg.x, el.y, el.cfg.x, el.cfg.bottomY + 40);
    }

    // --- ROTATING GEARS: spin + shove bodies they graze ---
    for (const gr of this.gears) {
      const dir = gr.cfg.dir ?? 1;
      gr.t += dt * gr.cfg.speed * dir;
      const g = gr.gfx;
      g.clear();
      g.fillStyle(0x1e293b, 1);
      g.fillCircle(gr.cfg.x, gr.cfg.y, gr.cfg.radius);
      const teeth = 10;
      g.fillStyle(0x94a3b8, 1);
      for (let i = 0; i < teeth; i++) {
        const a = gr.t + (i / teeth) * Math.PI * 2;
        g.fillCircle(gr.cfg.x + Math.cos(a) * gr.cfg.radius, gr.cfg.y + Math.sin(a) * gr.cfg.radius, 6);
      }
      g.lineStyle(4, 0x64748b, 1);
      g.strokeCircle(gr.cfg.x, gr.cfg.y, gr.cfg.radius * 0.7);
      g.fillStyle(0xf59e0b, 0.9);
      g.fillCircle(gr.cfg.x, gr.cfg.y, 7);
      const shove = (body: MatterTypes.Body, radius: number) => {
        const dx = body.position.x - gr.cfg.x;
        const dy = body.position.y - gr.cfg.y;
        const d = Math.hypot(dx, dy);
        if (d < gr.cfg.radius + radius + 4 && d > 1) {
          const fx = (-dy / d) * gr.cfg.speed * dir * 0.03 * body.mass;
          const fy = (dx / d) * gr.cfg.speed * dir * 0.03 * body.mass;
          MatterBody.applyForce(body, body.position, { x: fx, y: fy });
        }
      };
      if (this.shotsFired > 0) {
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          shove(b.body, Math.max(b.w, b.h) / 2);
        }
        // Gears only grip defenders once the player has engaged.
        for (const e of this.enemies) {
          if (e.defeated) continue;
          shove(e.body, e.radius);
        }
      }
    }

    // --- MAGNETIC RAILS: pull / shove metallic bodies along x ---
    for (const mr of this.magnetRails) {
      const halfW = mr.cfg.w / 2;
      const halfH = mr.cfg.h / 2;
      const g = mr.gfx;
      g.clear();
      g.fillStyle(0x3b0764, 0.16);
      g.fillRect(mr.cfg.x - halfW, mr.cfg.y - halfH, mr.cfg.w, mr.cfg.h);
      g.lineStyle(2, 0xa78bfa, 0.6);
      g.strokeRect(mr.cfg.x - halfW, mr.cfg.y - halfH, mr.cfg.w, mr.cfg.h);
      g.lineStyle(3, 0xc4b5fd, 0.9);
      for (let i = 0; i < 3; i++) {
        const ay = mr.cfg.y - halfH + 18 + i * 26;
        const ax = mr.cfg.x - mr.cfg.dir * (halfW - 12);
        g.lineBetween(ax, ay, ax + mr.cfg.dir * 16, ay);
        g.lineBetween(ax + mr.cfg.dir * 16, ay, ax + mr.cfg.dir * 8, ay - 6);
        g.lineBetween(ax + mr.cfg.dir * 16, ay, ax + mr.cfg.dir * 8, ay + 6);
      }
      const pull = mr.cfg.dir * mr.cfg.power * 0.00005;
      const inZone = (body: MatterTypes.Body) =>
        Math.abs(body.position.x - mr.cfg.x) <= halfW && Math.abs(body.position.y - mr.cfg.y) <= halfH;
      const apply = (body: MatterTypes.Body, factor: number) => {
        if (inZone(body)) MatterBody.applyForce(body, body.position, { x: pull * factor * body.mass, y: 0 });
      };
      if (this.shotsFired > 0) {
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          apply(b.body, MATERIALS[b.material].metallic ? 1 : 0.3);
        }
        // Rails only pull defenders once the player has engaged.
        for (const e of this.enemies) {
          if (e.defeated) continue;
          apply(e.body, ENEMIES[e.type].armored ? 1 : 0.25);
        }
      }
    }

    // ── Objective props ────────────────────────────────────────────────
    if (this.ally && !this.ally.freed) {
      const cageGone = this.ally.cageIds.every((id) => this.blocks.find((b) => b.id === id)?.destroyed ?? true);
      if (cageGone) {
        this.ally.freed = true;
        this.vfx.floatingText(this.ally.x, this.ally.y - 40, 'ALLY RESCUED!', '#67e8f9', 22);
        this.vfx.burstParticles(this.ally.x, this.ally.y, 0x22d3ee, 18, 90, 260, 'fx_spark', 420);
        this.addChaos(180);
      }
      this.ally.t += dt;
      this.ally.sprite.setPosition(this.ally.x, this.ally.y + Math.sin(this.ally.t * 3) * 3);
    }
    if (this.exitPortal) {
      this.exitPortal.t += dt;
      const g = this.exitPortal.gfx;
      const r = this.exitPortal.radius;
      g.clear();
      const a = this.exitPortal.activated ? 1 : 0.5 + Math.sin(this.timeElapsed * 4) * 0.2;
      const col = this.exitPortal.activated ? 0x34d399 : 0x818cf8;
      g.lineStyle(8, col, 0.22 * a);
      g.strokeCircle(this.exitPortal.x, this.exitPortal.y, r);
      g.lineStyle(4, col, 0.95 * a);
      g.strokeCircle(this.exitPortal.x, this.exitPortal.y, r * 0.72);
      g.fillStyle(col, 0.28 * a);
      g.fillCircle(this.exitPortal.x, this.exitPortal.y, r * 0.62);
      if (this.exitPortal.activated) {
        g.lineStyle(3, 0xa7f3d0, 0.9);
        g.strokeCircle(this.exitPortal.x, this.exitPortal.y, r * 1.1 + Math.sin(this.timeElapsed * 6) * 4);
      }
    }
    if (this.core) {
      const g = this.core.gfx;
      const r = this.core.radius;
      g.clear();
      const destroyed = this.core.destroyed;
      g.fillStyle(destroyed ? 0x1f2937 : 0x0f172a, 0.95);
      g.fillCircle(this.core.x, this.core.y, r);
      const pulse = 0.7 + Math.sin(this.timeElapsed * 5) * 0.2;
      g.lineStyle(4, destroyed ? 0x475569 : 0x38bdf8, destroyed ? 0.4 : pulse);
      g.strokeCircle(this.core.x, this.core.y, r);
      const pct = Phaser.Math.Clamp(this.core.hp / this.core.maxHp, 0, 1);
      g.lineStyle(5, pct > 0.5 ? 0x22c55e : pct > 0.25 ? 0xf59e0b : 0xef4444, 0.95);
      g.beginPath();
      g.arc(this.core.x, this.core.y, r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      g.strokePath();
      if (!destroyed) {
        g.fillStyle(0x38bdf8, 0.7 * pulse);
        g.fillCircle(this.core.x, this.core.y, r * 0.3);
      }
    }
  }

  /** Damage the friendly energy core (explosions / enemy fire). */
  private damageCore(amount: number) {
    const c = this.core;
    if (!c || c.destroyed) return;
    c.hp -= amount;
    this.vfx.hitFlash(c.x, c.y, 0x38bdf8, 20);
    if (c.hp <= 0) {
      c.destroyed = true;
      this.vfx.explosion(c.x, c.y, 220, '#38bdf8');
      this.vfx.floatingText(c.x, c.y - 40, 'CORE DESTROYED!', '#fca5a5', 24);
      this.vfx.shake(0.012, 300);
      soundEngine.playExplosion(1.1);
    }
  }

  /** Apply a crusher slam's damage to blocks, defenders, and the shot beneath it. */
  private crushAt(cx: number, cy: number, w: number) {
    const halfW = w / 2;
    this.vfx.hitFlash(cx, cy, 0xf43f5e, 90);
    this.vfx.shockwave(cx, cy, 90, 0xf43f5e, 220);
    this.vfx.shake(0.005, 140);
    soundEngine.playMechSlam();

    // Machine presses only bite once the player has engaged, so a crusher
    // idling over the fortress can never pre-destroy the level.
    if (this.shotsFired > 0) {
      for (const b of this.blocks) {
        if (b.destroyed || b.isStatic) continue;
        if (Math.abs(b.body.position.x - cx) <= halfW && Math.abs(b.body.position.y - cy) <= b.h / 2 + 26) {
          this.damageBlock(b, 190);
        }
      }
    }
    // Only after the player has engaged can a press finish a defender off.
    if (this.shotsFired > 0) {
      for (const e of this.enemies) {
        if (e.defeated) continue;
        if (Math.abs(e.body.position.x - cx) <= halfW + e.radius && Math.abs(e.body.position.y - cy) <= e.radius + 30) {
          this.damageEnemyEnv(e, 160);
        }
      }
    }
    const p = this.activeProj;
    if (p && !p.removed && p.launched) {
      if (Math.abs(p.body.position.x - cx) <= halfW + p.radius && Math.abs(p.body.position.y - cy) <= p.radius + 30) {
        this.damageBird(34, p.body.position.x, p.body.position.y);
      }
    }
  }

  /** Destroy a generator node; the base entering a blackout silences all turrets. */
  private damageGenerator(gen: GeneratorEntity, amount: number) {
    if (gen.destroyed) return;
    gen.hp -= amount;
    this.vfx.hitFlash(gen.x, gen.y, 0x34d399, 22);
    if (gen.hp <= 0) {
      gen.destroyed = true;
      this.vfx.explosion(gen.x, gen.y, 200, '#34d399');
      this.vfx.floatingText(gen.x, gen.y - 34, 'POWER NODE DOWN!', '#6ee7b7', 22);
      this.addChaos(600, 'BLACKOUT');
      soundEngine.playElectric();
      soundEngine.playExplosion(1);
      const stillAlive = this.generators.filter((g) => !g.destroyed).length;
      if (stillAlive === 0) {
        this.turretDisabled = true;
        this.vfx.floatingText(gen.x, gen.y - 62, 'ARTILLERY OFFLINE!', '#67e8f9', 22);
        for (const e of this.enemies) {
          if (e.isTurret) {
            e.isTurret = false;
            e.turretGfx?.destroy();
            e.turretGfx = undefined;
          }
        }
      }
      // Chain detonation on the surrounding structure
      this.time.delayedCall(80, () => this.detonateExplosion(gen.x, gen.y, 150, 90, '#34d399'));
    }
  }

  private createEnergyHoop(
    x: number,
    y: number,
    radius: number,
    wingWidth: number,
    moveAmpX: number,
    moveAmpY: number,
    moveSpeed: number,
    phase: number,
    isBonus: boolean
  ) {
    // Solid rim bumpers on the left & right edges of the horizontal ring
    const rimOptions = {
      isStatic: true,
      restitution: 0.82,
      friction: 0.12,
      label: 'rim',
    };
    const leftRim = this.matter.add.circle(x - radius, y, 9, rimOptions) as unknown as MatterTypes.Body;
    const rightRim = this.matter.add.circle(x + radius, y, 9, rimOptions) as unknown as MatterTypes.Body;
    (leftRim as unknown as { __kind: string }).__kind = 'rim';
    (rightRim as unknown as { __kind: string }).__kind = 'rim';

    // Solid horizontal deflector wings extending outward so the ring is a REAL gate obstacle!
    let leftWing: MatterTypes.Body | null = null;
    let rightWing: MatterTypes.Body | null = null;
    if (wingWidth > 0) {
      const wingOpts = {
        isStatic: true,
        restitution: 0.86,
        friction: 0.1,
        label: 'wing',
      };
      leftWing = this.matter.add.rectangle(x - radius - wingWidth / 2 - 4, y, wingWidth, 16, wingOpts) as unknown as MatterTypes.Body;
      rightWing = this.matter.add.rectangle(x + radius + wingWidth / 2 + 4, y, wingWidth, 16, wingOpts) as unknown as MatterTypes.Body;
      (leftWing as unknown as { __kind: string }).__kind = 'wing';
      (rightWing as unknown as { __kind: string }).__kind = 'wing';
    }

    const backGfx = this.add.graphics().setDepth(16);
    const gfx = this.add.graphics().setDepth(25);
    // The ring's scoring direction is fixed by the gravity where the ring sits,
    // so a reversed-gravity (REV-G) ring accepts an upward pass and reads that
    // way to the player.
    const gravityUp = this.gravityIsUpAt(x, y);
    this.hoops.push({
      id: this.nextEntityId++,
      baseX: x,
      baseY: y,
      x,
      y,
      radius,
      moveAmpX,
      moveAmpY,
      moveSpeed,
      phase,
      isBonus,
      tiltAngle: 0,
      leftRim,
      rightRim,
      leftWing,
      rightWing,
      wingWidth,
      backboard: null,
      backGfx,
      gfx,
      netRipple: 0,
      scoredCooldown: 0,
      flashTimer: 0,
      aimHighlighted: false,
      lastPassedByProj: 0,
      gravityUp,
    });
  }

  private spawnBlock(cfg: LevelBlock) {
    const spec = MATERIALS[cfg.material];
    const maxHp = Math.round(computeBlockHp(cfg.material, cfg.w, cfg.h) * (cfg.material === 'barrel' ? 1 : this.blockHpScale));
    const body = this.matter.add.rectangle(cfg.x, cfg.y, cfg.w, cfg.h, {
      density: spec.density,
      friction: spec.friction,
      frictionAir: 0.008,
      restitution: spec.restitution,
      angle: cfg.angle ?? 0,
      isStatic: Boolean(cfg.isStatic),
      label: 'block',
    }) as unknown as MatterTypes.Body;

    const sprite = this.add
      .image(cfg.x, cfg.y, `mat_${cfg.material}`)
      .setDisplaySize(cfg.w, cfg.h)
      .setRotation(cfg.angle ?? 0)
      .setDepth(13);

    const crackGfx = this.add.graphics().setDepth(14);
    // Luminous materials emit their own glow (spec §2 energy cores).
    let glow: Phaser.GameObjects.Image | undefined;
    if (cfg.material === 'energy' || cfg.material === 'crystal' || cfg.material === 'barrel') {
      glow = this.add
        .image(cfg.x, cfg.y, 'fx_glow')
        .setDisplaySize(cfg.w * 1.6, cfg.h * 1.6)
        .setTint(Phaser.Display.Color.HexStringToColor(spec.color).color)
        .setAlpha(0.24)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setRotation(cfg.angle ?? 0)
        .setDepth(12);
    }
    const entity: BlockEntity = {
      id: this.nextEntityId++,
      body,
      sprite,
      glow,
      crackGfx,
      material: cfg.material,
      w: cfg.w,
      h: cfg.h,
      hp: maxHp,
      maxHp,
      isStatic: Boolean(cfg.isStatic),
      breakable: Boolean(cfg.breakable),
      frozen: false,
      destroyed: false,
    };

    (body as unknown as { __entity: BlockEntity; __kind: string }).__entity = entity;
    (body as unknown as { __kind: string }).__kind = 'block';
    this.blocks.push(entity);
    // §6 rescue objective — remember cage bar ids so the ally can be freed when torn down.
    if (cfg.cage) this.pendingCageIds.push(entity.id);
  }

  private spawnEnemy(cfg: LevelEnemy) {
    const spec = ENEMIES[cfg.type];
    const scale = cfg.scale ?? 1;
    const radius = spec.radius * scale;
    const maxHp = Math.round((cfg.hpOverride ?? spec.hp) * this.enemyHpScale);

    const body = this.matter.add.circle(cfg.x, cfg.y, radius, {
      density: spec.isBoss ? 0.008 : 0.0032,
      friction: 0.6,
      frictionAir: spec.flying ? 0.04 : 0.012,
      restitution: 0.25,
      isStatic: Boolean(spec.flying),
      label: 'enemy',
    }) as unknown as MatterTypes.Body;

    const sprite = this.add
      .image(cfg.x, cfg.y, `enemy_${cfg.type}`)
      .setDisplaySize(radius * 2.22, radius * 2.22)
      .setDepth(17);

    // Energy halo — a soft additive glow in the unit's own colour so even the
    // same silhouette family reads differently at a glance (spec §2).
    const enemyCol = Phaser.Display.Color.HexStringToColor(spec.color).color;
    const glow = this.add
      .image(cfg.x, cfg.y, 'fx_glow')
      .setDisplaySize(radius * 2.05, radius * 2.05)
      .setTint(enemyCol)
      .setAlpha(0.09)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(16);
    this.tweens.add({
      targets: glow,
      alpha: 0.16,
      duration: 780 + Math.random() * 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Subtle idle breathing pulse
    this.tweens.add({
      targets: sprite,
      scaleX: sprite.scaleX * 1.045,
      scaleY: sprite.scaleY * 0.96,
      duration: 950 + Math.random() * 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const hpBg = this.add.graphics().setDepth(21);
    const hpBar = this.add.graphics().setDepth(22);
    const shieldGfx = spec.shieldedFront ? this.add.graphics().setDepth(18) : undefined;

    const entity: EnemyEntity = {
      id: this.nextEntityId++,
      body,
      sprite,
      glow,
      hpBg,
      hpBar,
      shieldGfx,
      type: cfg.type,
      radius,
      hp: maxHp,
      maxHp,
      scale,
      baseX: cfg.x,
      baseY: cfg.y,
      phaseOffset: Math.random() * Math.PI * 2,
      bossName: cfg.bossName,
      bossStage: cfg.bossStage ?? 1,
      frozen: false,
      defeated: false,
      isTurret: false,
      turretTimer: 0,
      aiRole: cfg.aiRole,
      roleTimer: Math.random() * 3,
      shieldUntil: 0,
    };

    (body as unknown as { __entity: EnemyEntity; __kind: string }).__entity = entity;
    (body as unknown as { __kind: string }).__kind = 'enemy';
    this.enemies.push(entity);
  }

  /**
   * COUNTER-BATTERY — designate a few defenders as artillery that fires back
   * from the opposition's side. Preference goes to heavy/support types, then to
   * the deepest targets in the formation. Count and rate scale with the ramp.
   */
  private assignEnemyTurrets(level: LevelDefinition) {
    const lvlRank = Math.min(105, Math.max(1, level.isDaily ? 42 : level.id));
    if (lvlRank < 3) return; // gentle early campaign — no return fire yet
    const prog = (lvlRank - 1) / 104;
    this.turretFireInterval = this.difficulty?.turretInterval ?? Phaser.Math.Linear(5.4, 2.5, prog);

    const preferred = ['titan', 'boss', 'magnetic', 'drone', 'explosive'];
    const pool = this.enemies.filter((e) => !e.defeated);
    pool.sort((a, b) => {
      // PROJECT CHAOS: snipers volunteer for artillery duty first.
      const sa = a.aiRole === 'sniper' ? -1 : 0;
      const sb = b.aiRole === 'sniper' ? -1 : 0;
      if (sa !== sb) return sa - sb;
      const ra = preferred.indexOf(a.type);
      const rb = preferred.indexOf(b.type);
      const va = ra === -1 ? 99 : ra;
      const vb = rb === -1 ? 99 : rb;
      if (va !== vb) return va - vb;
      return b.baseX - a.baseX;
    });

    const count = Math.min(Phaser.Math.Clamp(1 + Math.floor(prog * 2.2), 1, 3), pool.length);
    const worldId = (level.worldId ?? 1) as WorldId;
    for (let i = 0; i < count; i++) {
      const e = pool[i];
      e.isTurret = true;
      // §5: field a varied weapon per turret — deterministic so each level's
      // threat loadout is reproducible. Arming scales the level's shell damage.
      const roll = e.id * 7 + worldId * 13 + i * 5;
      e.weapon = pickEnemyWeapon(worldId, e.aiRole, roll);
      // Snipers fire on a tighter cadence — they are the marksmen of the base.
      const roleBias = e.aiRole === 'sniper' ? 0.7 : 1;
      e.turretTimer = (this.turretFireInterval + i * 1.4) * roleBias * this.combatDirector.fireRateMultiplier;
      e.turretGfx = this.add.graphics().setDepth(23);
    }
  }

  /**
   * §5 — a turret fires the weapon it was assigned. Each weapon behaves
   * differently (ballistic, fast bolt, homing missile/interceptor, telegraphed
   * beam, expanding shockwave, launcher-shutdown EMP, magnetic trap or ally
   * shield aura) so enemies never all attack the same way.
   */
  private fireEnemyWeapon(e: EnemyEntity) {
    const def = weaponDef(e.weapon ?? 'mortar');
    const dmg = this.enemyShellDamage * def.damage;
    switch (def.id) {
      case 'shieldGen':
        this.raiseGeneratorShield(e);
        break;
      case 'laser':
        this.fireLaser(e, dmg);
        break;
      case 'shockwave':
        this.fireShockwave(e, dmg);
        break;
      case 'droneSwarm':
        // A spread of small homing interceptors.
        for (let k = 0; k < 3; k++) {
          this.lobShell(e, { kind: def.id, tint: 0xa78bfa, speed: 0.9, homing: true, seeksBird: true, jitter: 70 });
        }
        break;
      case 'interceptor':
        this.lobShell(e, { kind: def.id, tint: 0xfb923c, speed: 1.0, homing: true, seeksBird: true });
        break;
      case 'missile':
        this.lobShell(e, { kind: def.id, tint: 0xf97316, speed: 0.95, homing: true, seeksBird: false });
        break;
      case 'plasma':
        this.lobShell(e, { kind: def.id, tint: 0x22d3ee, speed: 1.7, homing: false, seeksBird: false });
        break;
      case 'emp':
        this.lobShell(e, { kind: def.id, tint: 0x67e8f9, speed: 1.0, homing: false, seeksBird: false });
        break;
      case 'magnetic':
        this.lobShell(e, { kind: def.id, tint: 0xc084fc, speed: 1.0, homing: false, seeksBird: false });
        break;
      default:
        // MORTAR — the classic counter-battery artillery arc.
        this.lobShell(e, { kind: 'mortar', tint: 0xf43f5e, speed: 1.0, homing: false, seeksBird: false });
    }
  }

  /** Launch a shell, solving a ballistic arc toward the launcher (or the bird). */
  private lobShell(
    e: EnemyEntity,
    opts: { kind: EnemyWeaponId; tint: number; speed: number; homing: boolean; seeksBird: boolean; jitter?: number },
  ) {
    const ox = e.body.position.x;
    const oy = e.body.position.y;
    const g = 940;
    const jitter = opts.jitter ?? (e.aiRole === 'sniper' ? 20 : 46);
    const targetX = this.launcherX + (Math.random() - 0.5) * jitter;
    const dx = targetX - ox;
    const dist = Math.max(120, Math.abs(dx));
    const T = Phaser.Math.Clamp(dist / (560 * opts.speed), 0.6, 1.9);
    const vx = dx / T;
    const vy = (this.launcherY - oy - 0.5 * g * T * T) / T;

    const glow = this.add
      .image(ox, oy, 'fx_glow')
      .setTint(opts.tint)
      .setScale(1.9)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(26);
    const sprite = this.add.image(ox, oy, 'fx_glow').setTint(opts.tint).setScale(0.6).setDepth(27);

    this.shells.push({
      x: ox,
      y: oy,
      vx,
      vy,
      life: 5,
      trail: 0,
      sprite,
      glow,
      kind: opts.kind,
      homing: opts.homing,
      seeksBird: opts.seeksBird,
    });
    this.vfx.hitFlash(ox, oy, opts.tint, 26);
    soundEngine.playAbility('nuclear');
  }

  /** §5 SHIELD GENERATOR — raise a protective aura over nearby allies. */
  private raiseGeneratorShield(e: EnemyEntity) {
    const cx = e.body.position.x;
    const cy = e.body.position.y;
    let shielded = 0;
    for (const o of this.enemies) {
      if (o.defeated || o === e) continue;
      if (Phaser.Math.Distance.Between(cx, cy, o.body.position.x, o.body.position.y) < 300) {
        o.shieldUntil = Math.max(o.shieldUntil, this.timeElapsed + 3);
        shielded++;
      }
    }
    if (shielded > 0) {
      this.vfx.floatingText(cx, cy - 32, 'SHIELD', '#67e8f9', 12);
      this.vfx.hitFlash(cx, cy, 0x38bdf8, 24);
    }
  }

  /** §5 LASER TURRET — a telegraphed beam that punishes a shot in its corridor. */
  private fireLaser(e: EnemyEntity, dmg: number) {
    const gfx = this.add.graphics().setDepth(25);
    this.beams.push({
      ownerId: e.id,
      x1: e.body.position.x,
      y1: e.body.position.y,
      x2: this.launcherX,
      y2: this.launcherY,
      warn: weaponDef('laser').warning,
      fire: 0,
      damage: dmg,
      gfx,
    });
    soundEngine.playAbility('lightning');
  }

  /** §5 SHOCKWAVE GENERATOR — an expanding ring that catches airborne shots. */
  private fireShockwave(e: EnemyEntity, dmg: number) {
    const gfx = this.add.graphics().setDepth(25);
    this.shockwaves.push({
      ownerId: e.id,
      x: e.body.position.x,
      y: e.body.position.y,
      r: 0,
      maxR: 185,
      warn: weaponDef('shockwave').warning,
      damage: dmg,
      hit: false,
      gfx,
    });
  }

  /** §5 MAGNETIC TRAP — a lingering field that drags the airborne bird off line. */
  private spawnMagneticTrap(x: number, y: number) {
    const gfx = this.add.graphics().setDepth(24);
    this.enemyMagneticTraps.push({ x, y, life: 4.5, strength: 900, gfx });
    this.vfx.hitFlash(x, y, 0xc084fc, 22);
    this.vfx.floatingText(x, y - 24, 'MAGNET TRAP', '#c084fc', 12);
  }

  /** Advance incoming shells; they damage the bird's integrity and disrupt the launcher. */
  private updateShells(dt: number) {
    const g = 940;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;

      // Homing projectiles steer toward their quarry instead of arcing.
      if (s.homing) {
        const p = this.activeProj;
        const seekBird = s.seeksBird && p && !p.removed && p.launched;
        const tx = seekBird ? p.body.position.x : this.launcherX;
        const ty = seekBird ? p.body.position.y : this.launcherY;
        const spd = Math.hypot(s.vx, s.vy);
        const cur = Math.atan2(s.vy, s.vx);
        const want = Math.atan2(ty - s.y, tx - s.x);
        const turn = Phaser.Math.Angle.RotateTo(cur, want, 2.8 * dt);
        s.vx = Math.cos(turn) * spd;
        s.vy = Math.sin(turn) * spd;
      } else {
        s.vy += g * dt;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.sprite.setPosition(s.x, s.y);
      s.glow.setPosition(s.x, s.y);
      s.glow.setScale(1.9 + Math.sin(this.timeElapsed * 22) * 0.25);
      s.sprite.setRotation(s.sprite.rotation + 0.32);
      s.trail += dt;

      let dead = false;

      // Direct strike on the bird (in flight or still on the pad) — chips its life.
      // A sitting bird takes glancing damage; an airborne one takes the full hit.
      const p = this.activeProj;
      if (p && !p.removed && Phaser.Math.Distance.Between(s.x, s.y, p.body.position.x, p.body.position.y) < p.radius + 22) {
        const dmg = p.launched ? this.enemyShellDamage : Math.round(this.enemyShellDamage * 0.6);
        this.damageBird(dmg, s.x, s.y);
        dead = true;
      }

      // Reached the launcher? Damage the player's life and kick it offline briefly.
      if (Phaser.Math.Distance.Between(s.x, s.y, this.launcherX, this.launcherY) < 48) {
        if (s.kind === 'emp') {
          // §5 EMP PULSE — a heavier, longer launcher shutdown that also jams abilities.
          this.damageLauncher(Math.round(this.enemyShellDamage * 0.55), s.x, s.y);
          this.launcherDisruptTimer = Math.max(this.launcherDisruptTimer, 2.6);
          this.abilityJamTimer = Math.max(this.abilityJamTimer, 2.2);
          this.vfx.floatingText(this.launcherX, this.launcherY - 66, 'EMP — LAUNCHER OFFLINE', '#67e8f9', 20);
          this.vfx.hitFlash(s.x, s.y, 0x67e8f9, 74);
          soundEngine.playAbility('emp');
        } else {
          this.damageLauncher(Math.round(this.enemyShellDamage * 0.8), s.x, s.y);
          this.disruptLauncher(s.x, s.y);
        }
        dead = true;
      }

      // §5 PROTECT — enemy fire that reaches the friendly core damages it.
      if (
        !dead &&
        this.core &&
        !this.core.destroyed &&
        Phaser.Math.Distance.Between(s.x, s.y, this.core.x, this.core.y) < this.core.radius + 26
      ) {
        this.damageCore(Math.round(this.enemyShellDamage * 0.9));
        dead = true;
      }

      if (!dead && (s.y > GROUND_Y - 4 || s.life <= 0 || s.x < -120 || s.x > WORLD_WIDTH + 120)) {
        if (s.y > GROUND_Y - 4) {
          this.vfx.hitFlash(s.x, GROUND_Y - 8, 0xf43f5e, 24);
          // §5 MAGNETIC TRAP — a ground strike seeds a lingering pull field.
          if (s.kind === 'magnetic') this.spawnMagneticTrap(s.x, GROUND_Y - 22);
        }
        dead = true;
      }

      if (dead) {
        s.sprite.destroy();
        s.glow.destroy();
        this.shells.splice(i, 1);
      }
    }
  }

  /** §5 — advance beams, shockwaves and magnetic traps each frame. */
  private updateEnemyWeapons(dt: number) {
    const p = this.activeProj;
    const birdAirborne = p && !p.removed && p.launched;

    // LASER TURRET beams: a visible warning, then a damaging flash.
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      const { x1, y1, x2, y2 } = b;
      b.gfx.clear();
      if (b.warn > 0) {
        b.warn -= dt;
        const pulse = 0.25 + Math.sin(this.timeElapsed * 18) * 0.18;
        b.gfx.lineStyle(2, 0xf87171, pulse);
        b.gfx.lineBetween(x1, y1, x2, y2);
        // Warning elapsed — the beam actually fires now.
        if (b.warn <= 0) b.fire = 0.18;
      } else {
        b.fire -= dt;
        const alpha = Phaser.Math.Clamp(b.fire / 0.18, 0, 1);
        b.gfx.lineStyle(6, 0xfca5a5, alpha);
        b.gfx.lineBetween(x1, y1, x2, y2);
        if (b.fire > 0.12 && birdAirborne) {
          // Does the shot sit in the beam corridor?
          const dist = this.distanceToSegment(p.body.position.x, p.body.position.y, x1, y1, x2, y2);
          if (dist < p.radius + 16) this.damageBird(Math.round(b.damage), p.body.position.x, p.body.position.y);
        }
        if (b.fire <= 0) {
          b.gfx.destroy();
          this.beams.splice(i, 1);
        }
      }
    }

    // SHOCKWAVE GENERATOR rings: expand and catch a shot that is too low/close.
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.gfx.clear();
      if (w.warn > 0) {
        w.warn -= dt;
        const t = 1 - Phaser.Math.Clamp(w.warn / weaponDef('shockwave').warning, 0, 1);
        w.gfx.lineStyle(1.5, 0xfbbf24, 0.28 + t * 0.35);
        w.gfx.strokeCircle(w.x, w.y, 14 + t * 10);
      } else {
        w.r += (w.maxR - w.r) * Math.min(1, dt * 9) + 40 * dt;
        const alpha = Phaser.Math.Clamp(1 - w.r / w.maxR, 0, 1);
        w.gfx.lineStyle(2.4, 0xfbbf24, alpha * 0.72);
        w.gfx.strokeCircle(w.x, w.y, w.r);
        if (!w.hit && birdAirborne) {
          const d = Phaser.Math.Distance.Between(w.x, w.y, p.body.position.x, p.body.position.y);
          if (Math.abs(d - w.r) < 38) {
            w.hit = true;
            this.damageBird(Math.round(w.damage), p.body.position.x, p.body.position.y);
          }
        }
        if (w.r >= w.maxR - 6) {
          w.gfx.destroy();
          this.shockwaves.splice(i, 1);
        }
      }
    }

    // MAGNETIC TRAPS: pull the airborne shot toward the field centre.
    for (let i = this.enemyMagneticTraps.length - 1; i >= 0; i--) {
      const tz = this.enemyMagneticTraps[i];
      tz.life -= dt;
      tz.gfx.clear();
      const pulse = 0.22 + Math.sin(this.timeElapsed * 7) * 0.1;
      tz.gfx.lineStyle(1.5, 0xc084fc, pulse);
      tz.gfx.strokeCircle(tz.x, tz.y, 180);
      if (birdAirborne) {
        const dx = tz.x - p.body.position.x;
        const dy = tz.y - p.body.position.y;
        const d = Math.hypot(dx, dy);
        if (d < 180 && d > 24) {
          const f = (1 - d / 180) * tz.strength * dt * p.body.mass;
          MatterBody.applyForce(p.body, p.body.position, { x: (dx / d) * f, y: (dy / d) * f });
        }
      }
      if (tz.life <= 0) {
        tz.gfx.destroy();
        this.enemyMagneticTraps.splice(i, 1);
      }
    }
  }

  /** Shortest distance from a point to the segment (x1,y1)-(x2,y2). */
  private distanceToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    const t = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
    return Phaser.Math.Distance.Between(px, py, x1 + t * dx, y1 + t * dy);
  }

  /** Apply damage to the bird's integrity; destroy the shot if it drops to zero. */
  private damageBird(dmg: number, x: number, y: number) {
    const p = this.activeProj;
    if (!p || p.removed) return;
    p.hp = Math.max(0, p.hp - dmg);
    this.vfx.hitFlash(x, y, 0xf43f5e, 34);
    this.vfx.floatingText(x, y - 26, `-${Math.round(dmg)}`, '#fb7185', 16);
    soundEngine.playImpact('glass', 0.7);

    if (p.hp <= 0) {
      const px = p.body.position.x;
      const py = p.body.position.y;
      this.vfx.explosion(px, py, 130, '#f43f5e');
      this.vfx.floatingText(px, py - 22, 'BIRD DOWN!', '#ef4444', 20);
      this.cameras.main.shake(180, 0.006);
      this.retireActiveProjectile();
    }
  }

  /** Draw the bird's integrity bar above it (only shown once it starts taking hits). */
  private renderBirdHp(p: ProjectileEntity, x: number, y: number) {
    p.hpGfx.clear();
    if (p.hp >= p.maxHp) return;
    const w = 48;
    const h = 6;
    const bx = x - w / 2;
    const by = y - p.radius - 20;
    p.hpGfx.fillStyle(0x000000, 0.55);
    p.hpGfx.fillRoundedRect(bx - 1, by - 1, w + 2, h + 2, 2);
    const frac = Phaser.Math.Clamp(p.hp / p.maxHp, 0, 1);
    const col = frac > 0.5 ? 0x22c55e : frac > 0.25 ? 0xf59e0b : 0xef4444;
    p.hpGfx.fillStyle(col, 1);
    p.hpGfx.fillRoundedRect(bx, by, w * frac, h, 2);
  }

  private disruptLauncher(x: number, y: number) {
    // Prevent back-to-back stunlocks from overlapping enemy volleys.
    if (this.launcherDisruptTimer > 0) return;
    this.launcherDisruptTimer = 0.75;
    this.vfx.hitFlash(x, y, 0xf43f5e, 22);
    this.vfx.floatingText(this.launcherX, this.launcherY - 52, 'DISRUPTED', '#fda4af', 13);
    this.cameras.main.shake(200, 0.006);
    soundEngine.playImpact('metal', 0.8);
  }

  /** Enemy shells wear down the player's own life (the launcher/hero on the bow). */
  private damageLauncher(dmg: number, x: number, y: number) {
    if (this.ended) return;
    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.vfx.hitFlash(x, y, 0xf43f5e, 18);
    this.vfx.floatingText(this.launcherX, this.launcherY - 30, `-${dmg}`, '#fb7185', 14);
    soundEngine.playImpact('metal', 0.9);
    this.emitHudSnapshot(true);

    if (this.playerHp <= 0 && !this.modeRules?.noFail) {
      this.vfx.explosion(this.launcherX, this.launcherY, 220, '#f43f5e');
      this.vfx.floatingText(this.launcherX, this.launcherY - 70, 'BOW DESTROYED!', '#ef4444', 26);
      this.cameras.main.shake(360, 0.012);
      soundEngine.playEnemyDefeat(true);
      this.finishLevel(false);
    }
  }

  private renderQueueSprites() {
    for (const s of this.queueSprites) s.destroy();
    this.queueSprites = [];

    this.queue.forEach((pType, idx) => {
      const spec = PROJECTILES[pType];
      const qx = LAUNCHER_X - 66 - idx * 46;
      const qy = GROUND_Y - 22;
      const img = this.add
        .image(qx, qy, `proj_${pType}`)
        .setDisplaySize(spec.radius * 1.85, spec.radius * 1.85)
        .setDepth(15);
      this.tweens.add({
        targets: img,
        y: qy - 6,
        duration: 850 + idx * 120,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.queueSprites.push(img);
    });
  }

  private loadNextProjectile() {
    if (this.ended) return;
    if (this.queue.length === 0) {
      this.activeProj = null;
      this.emitHudSnapshot(true);
      return;
    }

    const pType = this.queue.shift()!;
    this.renderQueueSprites();

    const spec = PROJECTILES[pType];
    const body = this.matter.add.circle(this.launcherX, this.launcherY, spec.radius, {
      density: spec.density,
      restitution: spec.restitution,
      friction: spec.friction,
      frictionAir: 0.0025,
      isStatic: true,
      label: 'projectile',
    }) as unknown as MatterTypes.Body;

    const pColor = Phaser.Display.Color.HexStringToColor(spec.color).color;
    // The cannon core takes on the loaded bird's signature colour.
    this.launcherCore.setTint(pColor);
    const glow = this.add
      .image(this.launcherX, this.launcherY, 'fx_glow')
      .setTint(pColor)
      .setScale((spec.radius * 3.1) / 32)
      .setAlpha(0.4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(19);

    const sprite = this.add
      .image(this.launcherX, this.launcherY, `proj_${pType}`)
      .setDisplaySize(spec.radius * 2.18, spec.radius * 2.18)
      .setDepth(20);

    // Elastic load pop-in
    sprite.setScale(sprite.scaleX * 0.4, sprite.scaleY * 0.4);
    this.tweens.add({
      targets: sprite,
      scaleX: (spec.radius * 2.18) / sprite.width,
      scaleY: (spec.radius * 2.18) / sprite.height,
      duration: 240,
      ease: 'Back.easeOut',
    });

    const birdEnergy = birdMaxEnergy(spec, this.stageOf(pType));
    const projEntity: ProjectileEntity = {
      body,
      sprite,
      glow,
      type: pType,
      radius: spec.radius,
      launched: false,
      abilityUsed: false,
      drillCharges: pType === 'drill' ? 3 : 0,
      impacted: false,
      autoDetonateTimer: 0,
      ageAfterImpact: 0,
      flightTime: 0,
      portalCooldown: 0,
      trailTimer: 0,
      removed: false,
      projUid: this.projUidCounter++,
      touchedRim: false,
      touchedBackboard: false,
      supercharged: false,
      phaseTimer: 0,
      prevX: this.launcherX,
      prevY: this.launcherY,
      hp: birdEnergy,
      maxHp: birdEnergy,
      hpGfx: this.add.graphics().setDepth(22),
    };

    this.activeProj = projEntity;
    (body as unknown as { __entity: ProjectileEntity; __kind: string }).__entity = projEntity;
    (body as unknown as { __kind: string }).__kind = 'projectile';
    this.waitingForNextShot = false;
    this.settleTimer = 0;
    this.currentShotHit = false;
    this.emitHudSnapshot(true);
  }

  private setupInputHandlers() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.paused || this.ended) return;
      soundEngine.unlock();

      const worldPt = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;

      // If projectile is airborne and ability ready, tapping triggers ability immediately!
      if (this.activeProj && this.activeProj.launched && !this.activeProj.abilityUsed && !this.activeProj.removed) {
        this.triggerActiveAbility();
        return;
      }

      // Tap the idle emitter to hot-swap attack sides (dual-front assault)
      const idleEmitterX = this.activeSide === 'left' ? this.emitterRX : LAUNCHER_X;
      if (Phaser.Math.Distance.Between(worldPt.x, worldPt.y, idleEmitterX, this.launcherY) <= 92) {
        this.setActiveSide(this.activeSide === 'left' ? 'right' : 'left');
        return;
      }

      // Check drag on launcher / ready projectile
      if (this.activeProj && !this.activeProj.launched) {
        const dist = Phaser.Math.Distance.Between(worldPt.x, worldPt.y, this.activeProj.body.position.x, this.activeProj.body.position.y);
        if (dist <= 95) {
          this.isDraggingAim = true;
          this.dragVector.set(0, 0);
          return;
        }
      }

      // Otherwise pan camera smoothly
      this.isPanning = true;
      this.panStartX = pointer.x;
      this.panStartScrollX = this.cameras.main.scrollX;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.paused || this.ended) return;

      if (this.isDraggingAim && this.activeProj && !this.activeProj.launched) {
        const worldPt = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
        let dx = worldPt.x - this.launcherX;
        let dy = worldPt.y - this.launcherY;
        const len = Math.hypot(dx, dy);
        if (len > MAX_DRAG_DISTANCE) {
          dx = (dx / len) * MAX_DRAG_DISTANCE;
          dy = (dy / len) * MAX_DRAG_DISTANCE;
        }
        // Keep slightly above ground
        if (this.launcherY + dy > GROUND_Y - 26) {
          dy = GROUND_Y - 26 - this.launcherY;
        }
        this.dragVector.set(dx, dy);
        MatterBody.setPosition(this.activeProj.body, { x: this.launcherX + dx, y: this.launcherY + dy });
        this.activeProj.sprite.setPosition(this.launcherX + dx, this.launcherY + dy);
        this.activeProj.glow.setPosition(this.launcherX + dx, this.launcherY + dy);
        soundEngine.playStretch(Math.min(1, len / MAX_DRAG_DISTANCE));
        return;
      }

      if (this.isPanning) {
        const deltaX = (this.panStartX - pointer.x) / Math.max(0.5, this.cameras.main.zoom);
        this.cameras.main.scrollX = Phaser.Math.Clamp(this.panStartScrollX + deltaX, 0, Math.max(0, WORLD_WIDTH - this.cameras.main.width / this.cameras.main.zoom + 180));
      }
    });

    this.input.on('pointerup', () => {
      if (this.isDraggingAim && this.activeProj && !this.activeProj.launched) {
        this.isDraggingAim = false;
        const stretch = this.dragVector.length();
        if (stretch >= 20) {
          this.launchActiveProjectile();
        } else {
          // Snap back
          MatterBody.setPosition(this.activeProj.body, { x: this.launcherX, y: this.launcherY });
          this.activeProj.sprite.setPosition(this.launcherX, this.launcherY);
          this.activeProj.glow.setPosition(this.launcherX, this.launcherY);
          this.dragVector.set(0, 0);
        }
        this.trajectoryGfx.clear();
      }
      this.isPanning = false;
    });

    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gos: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
      if (this.paused || this.ended) return;
      this.adjustZoom(dy > 0 ? -0.08 : 0.08);
    });
  }

  private launchActiveProjectile() {
    if (!this.activeProj) return;
    if (this.launcherDisruptTimer > 0) {
      // Launcher is scrambled — snap the shot back, clear aim, let the player retry
      MatterBody.setPosition(this.activeProj.body, { x: this.launcherX, y: this.launcherY });
      this.activeProj.sprite.setPosition(this.launcherX, this.launcherY);
      this.activeProj.glow.setPosition(this.launcherX, this.launcherY);
      this.dragVector.set(0, 0);
      this.trajectoryGfx.clear();
      this.vfx.floatingText(this.launcherX, this.launcherY - 40, 'DISRUPTED!', '#ef4444', 18);
      return;
    }
    const p = this.activeProj;
    const spec = PROJECTILES[p.type];
    const tune = birdTuning(spec, this.stageOf(p.type));
    const lx = p.body.position.x;
    const ly = p.body.position.y;
    // Launch force = bird SPEED (speedMultiplier) x bird POWER (STAR stat) x
    // evolution stage, so an evolved bird genuinely flings harder than its base form.
    const vx = -this.dragVector.x * LAUNCH_POWER * spec.speedMultiplier * tune.power;
    const vy = -this.dragVector.y * LAUNCH_POWER * spec.speedMultiplier * tune.power;

    // Kill any load-in tween so sprite renders at exact full scale
    this.tweens.killTweensOf(p.sprite);
    p.sprite.setDisplaySize(spec.radius * 2.18, spec.radius * 2.18);

    // Replace static aiming body with a fresh dynamic body to guarantee zero stale Matter.js state
    this.matter.world.remove(p.body);
    const dynBody = this.matter.add.circle(lx, ly, spec.radius, {
      density: spec.density,
      restitution: spec.restitution,
      friction: spec.friction,
      frictionAir: 0.0025,
      isStatic: false,
      label: 'projectile',
    }) as unknown as MatterTypes.Body;

    MatterBody.setVelocity(dynBody, { x: vx, y: vy });
    MatterBody.setAngularVelocity(dynBody, vx * 0.008);

    p.body = dynBody;
    (dynBody as unknown as { __entity: ProjectileEntity; __kind: string }).__entity = p;
    (dynBody as unknown as { __kind: string }).__kind = 'projectile';

    p.launched = true;
    p.flightTime = 0;
    p.sprite.setPosition(lx, ly);
    p.glow.setPosition(lx, ly);
    this.shotsFired++;
    this.currentShotHit = false;
    this.shotHitIds.clear();
    this.lastHitEnvironmental = false;
    this.shotBlocksDestroyed = 0;
    this.shotEnemiesDefeated = 0;
    this.dragVector.set(0, 0);
    this.trajectoryGfx.clear();

    audioManager.launch(p.type);
    // ENERGY CANNON recoil kick + muzzle flash in the bird's own colour.
    this.launcherRecoil = 1;
    this.launcherCore.setTint(Phaser.Display.Color.HexStringToColor(spec.color).color);
    this.vfx.hitFlash(this.launcherX, this.launcherY, Phaser.Display.Color.HexStringToColor(spec.color).color, 44);
    if (!this.usedProjectileTypes.includes(p.type)) this.usedProjectileTypes.push(p.type);
    this.combatDirector.recordLaunch(p.type);
    gameBridge.emitProjectileFired(p.type);
    this.emitHudSnapshot(true);
  }

  public triggerActiveAbility() {
    if (!this.activeProj || !this.activeProj.launched || this.activeProj.abilityUsed || this.activeProj.removed || this.paused || this.ended) {
      return;
    }
    // SABOTEUR sabotage window — the opponent has scrambled the emitter, so the
    // signature ability is temporarily offline (the shot itself still flies).
    if (this.abilityJamTimer > 0) {
      const px = this.activeProj.body.position.x;
      const py = this.activeProj.body.position.y;
      this.vfx.floatingText(px, py - 34, 'ABILITY JAMMED!', '#f43f5e', 18);
      soundEngine.playImpact('metal', 0.5);
      return;
    }

    const p = this.activeProj;
    p.abilityUsed = true;
    this.combatDirector.recordAbility();
    const { x, y } = p.body.position;
    audioManager.ability(p.type);
    gameBridge.emitAbilityUsed(p.type);

    // Signature abilities scale with the bird's own POWER (damage) + BLAST (area)
    // stats and its evolution stage, so two birds never detonate the same way.
    const tune = birdTuning(PROJECTILES[p.type], this.stageOf(p.type));

    switch (p.type) {
      case 'plasma': {
        // Hyper Dash forward
        const vel = p.body.velocity;
        const speed = Math.max(10, Math.hypot(vel.x, vel.y));
        const nx = vel.x / speed;
        const ny = vel.y / speed;
        MatterBody.setVelocity(p.body, { x: nx * 30 * tune.power, y: ny * 26 * tune.power });
        this.vfx.shockwave(x, y, 120, 0x00f0ff, 280);
        this.vfx.burstParticles(x, y, 0x00f0ff, 20, 120, 380, 'fx_spark', 0);
        this.vfx.floatingText(x, y - 30, abilityShout('plasma'), abilityAccent('plasma'), 22);
        this.vfx.shake(0.008, 160);
        break;
      }

      case 'nuclear': {
        this.detonateExplosion(x, y, 255 * tune.blast, 165 * tune.power, '#84cc16');
        this.vfx.floatingText(x, y - 40, abilityShout('nuclear'), abilityAccent('nuclear'), 26);
        this.retireActiveProjectile();
        break;
      }

      case 'lightning': {
        const targets: Array<{ kind: 'enemy' | 'block'; dist: number; enemy?: EnemyEntity; block?: BlockEntity; x: number; y: number }> = [];
        for (const e of this.enemies) {
          if (e.defeated) continue;
          const d = Phaser.Math.Distance.Between(x, y, e.body.position.x, e.body.position.y);
          if (d <= 360 * tune.blast) targets.push({ kind: 'enemy', dist: d, enemy: e, x: e.body.position.x, y: e.body.position.y });
        }
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          // DESTRUCTION SYSTEM: the bolt only travels through conductive material.
          if (isConductive(b.material)) {
            const d = Phaser.Math.Distance.Between(x, y, b.body.position.x, b.body.position.y);
            if (d <= 320 * tune.blast) targets.push({ kind: 'block', dist: d, block: b, x: b.body.position.x, y: b.body.position.y });
          }
        }
        targets.sort((a, b) => a.dist - b.dist);
        const hits = targets.slice(0, 6);
        let prevX = x;
        let prevY = y;
        for (const t of hits) {
          this.vfx.lightningArc(prevX, prevY, t.x, t.y, 0x60a5fa);
          if (t.kind === 'enemy' && t.enemy) {
            this.damageEnemy(t.enemy, 72 * tune.power, true);
          } else if (t.kind === 'block' && t.block) {
            this.damageBlock(t.block, 95 * tune.power);
          }
          prevX = t.x;
          prevY = t.y;
        }
        this.vfx.shockwave(x, y, 160, 0x60a5fa, 320);
        this.vfx.floatingText(x, y - 35, abilityShout('lightning'), abilityAccent('lightning'), 24);
        this.vfx.shake(0.011, 200);
        break;
      }

      case 'magnetic': {
        this.vfx.shockwave(x, y, 280 * tune.blast, 0xa855f7, 450);
        this.vfx.floatingText(x, y - 35, abilityShout('magnetic'), abilityAccent('magnetic'), 24);
        const range = 330 * tune.blast;
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          const dx = x - b.body.position.x;
          const dy = y - b.body.position.y;
          const d = Math.hypot(dx, dy);
          if (d < range && d > 1) {
            const boost = (MATERIALS[b.material].metallic ? 0.095 : 0.028) * tune.power;
            MatterBody.applyForce(b.body, b.body.position, { x: (dx / d) * boost * b.body.mass, y: (dy / d) * boost * b.body.mass });
            if (MATERIALS[b.material].metallic) this.damageBlock(b, 38 * tune.power);
          }
        }
        for (const e of this.enemies) {
          if (e.defeated || e.body.isStatic) continue;
          const dx = x - e.body.position.x;
          const dy = y - e.body.position.y;
          const d = Math.hypot(dx, dy);
          if (d < range && d > 1) {
            MatterBody.applyForce(e.body, e.body.position, { x: (dx / d) * 0.08 * tune.power * e.body.mass, y: (dy / d) * 0.08 * tune.power * e.body.mass });
            this.damageEnemy(e, 32 * tune.power, true);
          }
        }
        this.vfx.shake(0.01, 200);
        break;
      }

      case 'frost': {
        const range = 275 * tune.blast;
        this.vfx.shockwave(x, y, range, 0x38bdf8, 420);
        this.vfx.burstParticles(x, y, 0xbae6fd, 28, 90, 360, 'fx_shard', 200);
        this.vfx.floatingText(x, y - 35, abilityShout('frost'), abilityAccent('frost'), 24);
        for (const b of this.blocks) {
          if (b.destroyed) continue;
          if (Phaser.Math.Distance.Between(x, y, b.body.position.x, b.body.position.y) <= range) {
            b.frozen = true;
            b.sprite.setTint(0x7dd3fc);
            b.body.friction = 0.04;
            b.hp = Math.max(10, b.hp * 0.52);
            this.damageBlock(b, 26 * tune.power);
          }
        }
        for (const e of this.enemies) {
          if (e.defeated) continue;
          if (Phaser.Math.Distance.Between(x, y, e.body.position.x, e.body.position.y) <= range) {
            e.frozen = true;
            e.sprite.setTint(0x7dd3fc);
            this.damageEnemy(e, 46 * tune.power, true);
          }
        }
        break;
      }

      case 'sonic': {
        const range = 300 * tune.blast;
        this.vfx.shockwave(x, y, range, 0xfb923c, 380);
        this.vfx.shockwave(x, y, range * 0.6, 0xfef08a, 240);
        this.vfx.floatingText(x, y - 35, abilityShout('sonic'), abilityAccent('sonic'), 25);
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          const dx = b.body.position.x - x;
          const dy = b.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < range && d > 1) {
            const strength = (1 - d / range) * 0.095;
            MatterBody.applyForce(b.body, b.body.position, { x: (dx / d) * strength * b.body.mass, y: (dy / d) * strength * b.body.mass - 0.015 * b.body.mass });
            this.damageBlock(b, (1 - d / range) * 78 * tune.power);
          }
        }
        for (const e of this.enemies) {
          if (e.defeated) continue;
          const dx = e.body.position.x - x;
          const dy = e.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < range && d > 1) {
            if (!e.body.isStatic) {
              const s = (1 - d / range) * 0.085;
              MatterBody.applyForce(e.body, e.body.position, { x: (dx / d) * s * e.body.mass, y: (dy / d) * s * e.body.mass });
            }
            this.damageEnemy(e, (1 - d / range) * 82 * tune.power, true);
          }
        }
        this.vfx.shake(0.014, 240);
        break;
      }

      case 'drill': {
        const vel = p.body.velocity;
        const speed = Math.max(10, Math.hypot(vel.x, vel.y));
        MatterBody.setVelocity(p.body, { x: (vel.x / speed) * 28 * tune.power, y: (vel.y / speed) * 22 * tune.power });
        p.drillCharges = 5;
        this.vfx.shockwave(x, y, 100, 0xf59e0b, 260);
        this.vfx.floatingText(x, y - 35, abilityShout('drill'), abilityAccent('drill'), 22);
        this.vfx.shake(0.009, 180);
        break;
      }

      case 'blackhole': {
        this.spawnBlackHole(x, y);
        this.vfx.floatingText(x, y - 40, abilityShout('blackhole'), abilityAccent('blackhole'), 25);
        this.retireActiveProjectile();
        break;
      }

      // === ELITE BIRDS (earned through campaign progression) =================

      case 'phantom': {
        // PHASE CLOAK — the bird turns intangible and glides straight through
        // solid structure and defenders, shredding whatever it overlaps.
        p.phaseTimer = 1.55;
        p.body.collisionFilter.mask = 0;
        p.sprite.setAlpha(0.4);
        p.glow.setAlpha(0.22);
        const pv = p.body.velocity;
        const ps = Math.max(8, Math.hypot(pv.x, pv.y));
        MatterBody.setVelocity(p.body, { x: (pv.x / ps) * 24 * tune.power, y: (pv.y / ps) * 20 * tune.power });
        this.vfx.shockwave(x, y, 150, 0xa5b4fc, 260);
        this.vfx.burstParticles(x, y, 0xc7d2fe, 22, 70, 300, 'fx_spark', 0);
        this.vfx.floatingText(x, y - 34, abilityShout('phantom'), abilityAccent('phantom'), 22);
        this.vfx.shake(0.006, 150);
        break;
      }

      case 'titan': {
        // SEISMIC SLAM — plummet, then shear the ground upward beneath it.
        MatterBody.setVelocity(p.body, { x: p.body.velocity.x * 0.3, y: 22 });
        const tr = 265 * tune.blast;
        this.detonateExplosion(x, y, tr, 125 * tune.power, '#f97316');
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          const d = Phaser.Math.Distance.Between(x, y, b.body.position.x, b.body.position.y);
          if (d < tr) {
            MatterBody.applyForce(b.body, b.body.position, { x: 0, y: -(1 - d / tr) * 0.2 * b.body.mass });
          }
        }
        this.vfx.shockwave(x, y, tr * 1.1, 0xf97316, 460);
        this.vfx.floatingText(x, y - 40, abilityShout('titan'), abilityAccent('titan'), 26);
        this.vfx.shake(0.02, 320);
        soundEngine.playExplosion(1.4);
        break;
      }

      case 'nova': {
        // STAR SPLIT — the core fractures into three staggered stellar blasts.
        const ns = 120 * tune.blast;
        const spots: Array<[number, number]> = [
          [x - ns, y - ns * 0.5],
          [x + ns, y - ns * 0.5],
          [x + ns * 0.4, y + ns * 0.9],
        ];
        this.vfx.shockwave(x, y, 180, 0xfde68a, 320);
        this.vfx.floatingText(x, y - 40, abilityShout('nova'), abilityAccent('nova'), 26);
        spots.forEach(([sx, sy], i) => {
          this.time.delayedCall(i * 110, () => {
            this.detonateExplosion(sx, sy, 175 * tune.blast, 95 * tune.power, '#facc15');
            this.vfx.shockwave(sx, sy, 150 * tune.blast, 0xfde68a, 300);
          });
        });
        this.vfx.shake(0.014, 260);
        break;
      }

      case 'gravity': {
        // SINGULARITY WELL — crush everything inward toward the impact point.
        const gr = 360 * tune.blast;
        this.spawnBlackHole(x, y);
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic) continue;
          const dx = x - b.body.position.x;
          const dy = y - b.body.position.y;
          const d = Math.hypot(dx, dy);
          if (d < gr && d > 24) {
            const pull = (1 - d / gr) * 0.05 * tune.power;
            MatterBody.applyForce(b.body, b.body.position, { x: (dx / d) * pull * b.body.mass, y: (dy / d) * pull * b.body.mass });
            this.damageBlock(b, 30 * tune.power);
          }
        }
        for (const e of this.enemies) {
          if (e.defeated) continue;
          const dx = x - e.body.position.x;
          const dy = y - e.body.position.y;
          const d = Math.hypot(dx, dy);
          if (d < gr && d > 24) {
            if (!e.body.isStatic) {
              MatterBody.applyForce(e.body, e.body.position, { x: (dx / d) * 0.05 * tune.power * e.body.mass, y: (dy / d) * 0.05 * tune.power * e.body.mass });
            }
            this.damageEnemy(e, 40 * tune.power, true);
          }
        }
        this.vfx.floatingText(x, y - 40, abilityShout('gravity'), abilityAccent('gravity'), 26);
        this.vfx.shake(0.015, 300);
        break;
      }

      case 'chrono': {
        // TIME DILATION — slow the whole simulation while the bird surges ahead.
        this.setTimeScale(0.35);
        this.slowMoTimer = Math.max(this.slowMoTimer, 2.4);
        const cv = p.body.velocity;
        const cs = Math.max(8, Math.hypot(cv.x, cv.y));
        MatterBody.setVelocity(p.body, { x: (cv.x / cs) * 26 * tune.power, y: (cv.y / cs) * 22 * tune.power });
        this.vfx.shockwave(x, y, 260, 0x2dd4bf, 400);
        this.vfx.floatingText(x, y - 36, abilityShout('chrono'), abilityAccent('chrono'), 25);
        this.vfx.shake(0.008, 200);
        break;
      }

      case 'mirage': {
        // MIRAGE FIELD — decoys scatter enemy targeting; their guns fall silent.
        const mr = 340 * tune.blast;
        let confused = 0;
        for (const e of this.enemies) {
          if (e.defeated) continue;
          if (Phaser.Math.Distance.Between(x, y, e.body.position.x, e.body.position.y) <= mr) {
            e.turretTimer = Math.max(e.turretTimer, 3.4);
            e.roleTimer = Math.max(e.roleTimer, 3.4);
            if (!e.body.isStatic) {
              const ang = Math.random() * Math.PI * 2;
              MatterBody.applyForce(e.body, e.body.position, { x: Math.cos(ang) * 0.02 * e.body.mass, y: (Math.sin(ang) - 0.4) * 0.02 * e.body.mass });
            }
            confused++;
          }
        }
        this.vfx.shockwave(x, y, mr, 0x60a5fa, 380);
        this.vfx.burstParticles(x, y, 0xbfdbfe, 26, 80, 320, 'fx_spark', 120);
        this.vfx.floatingText(x, y - 36, abilityShout('mirage'), abilityAccent('mirage'), 24);
        if (confused > 0) this.vfx.floatingText(x, y - 62, `${confused} BLINDED`, '#60a5fa', 15);
        p.body.collisionFilter.mask = 0;
        p.phaseTimer = 0.9;
        break;
      }

      case 'emp': {
        // EMP BURST — overload every machine in range: guns dead, servos frozen.
        const er = 330 * tune.blast;
        let disabled = 0;
        for (const e of this.enemies) {
          if (e.defeated) continue;
          if (Phaser.Math.Distance.Between(x, y, e.body.position.x, e.body.position.y) <= er) {
            e.turretTimer = Math.max(e.turretTimer, 4.5);
            e.roleTimer = Math.max(e.roleTimer, 4.5);
            e.frozen = true;
            e.sprite.setTint(0x67e8f9);
            this.damageEnemy(e, 60 * tune.power, true);
            this.vfx.lightningArc(x, y, e.body.position.x, e.body.position.y, 0x22d3ee);
            disabled++;
          }
        }
        this.vfx.shockwave(x, y, er, 0x22d3ee, 420);
        this.vfx.shockwave(x, y, er * 0.55, 0xa5f3fc, 260);
        this.vfx.floatingText(x, y - 36, abilityShout('emp'), abilityAccent('emp'), 25);
        // DESTRUCTION SYSTEM: the overload also races through conductive structure,
        // arcing block-to-block and frying each node it reaches.
        let arcX = x;
        let arcY = y;
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic || !isConductive(b.material)) continue;
          if (Phaser.Math.Distance.Between(x, y, b.body.position.x, b.body.position.y) <= er) {
            this.vfx.lightningArc(arcX, arcY, b.body.position.x, b.body.position.y, 0x22d3ee);
            this.damageBlock(b, 55 * tune.power);
            arcX = b.body.position.x;
            arcY = b.body.position.y;
          }
        }
        if (disabled > 0) this.vfx.floatingText(x, y - 62, `${disabled} OFFLINE`, '#22d3ee', 15);
        this.vfx.shake(0.012, 240);
        break;
      }

      case 'meteor': {
        // METEOR STRIKE — call down a scorching impact with secondary eruptions.
        const mr2 = 300 * tune.blast;
        this.detonateExplosion(x, y, mr2, 165 * tune.power, '#ef4444');
        this.vfx.explosion(x, y, mr2 * 1.15, '#f97316');
        this.vfx.burstParticles(x, y, 0xfca5a5, 40, 140, 540, 'fx_spark', 260);
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI * 2 * i) / 4 + Math.random() * 0.5;
          const d = mr2 * 0.7;
          this.time.delayedCall(70 + i * 60, () => {
            this.detonateExplosion(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 165 * tune.blast, 80 * tune.power, '#fbbf24');
          });
        }
        this.vfx.floatingText(x, y - 44, abilityShout('meteor'), abilityAccent('meteor'), 28);
        this.vfx.shake(0.024, 380);
        soundEngine.playExplosion(1.6);
        this.retireActiveProjectile();
        break;
      }
    }

    // OMEGA FORM ULTIMATE — a fully evolved bird unleashes a second "surge"
    // detonation on top of its signature ability, a real physical power spike.
    if (tune.omega) {
      this.detonateExplosion(x, y, 155 * tune.blast, 72 * tune.power, '#f0abfc');
      this.vfx.shockwave(x, y, 240 * tune.blast, 0xf0abfc, 400);
      this.vfx.floatingText(x, y - 64, 'OMEGA SURGE!', '#f0abfc', 24);
      this.vfx.shake(0.016, 260);
      soundEngine.playExplosion(1.25);
    }

    this.emitHudSnapshot(true);
  }

  private spawnBlackHole(x: number, y: number) {
    const gfx = this.add.graphics().setPosition(x, y).setDepth(32);
    this.blackHoles.push({ x, y, life: 1.75, maxLife: 1.75, gfx });
    this.vfx.shake(0.012, 320);
  }

  private detonateExplosion(x: number, y: number, radius: number, maxDmg: number, colorHex = '#fb923c') {
    soundEngine.playExplosion(radius / 180);
    this.vfx.explosion(x, y, radius, colorHex);
    // §13 — big blasts get a brief cinematic zoom punch (never interferes with aim).
    if (radius >= 190) this.cinematicExplosionZoom(radius);

    for (const b of this.blocks) {
      if (b.destroyed) continue;
      const dx = b.body.position.x - x;
      const dy = b.body.position.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= radius && d > 0) {
        const falloff = 1 - (d / radius) * 0.72;
        if (!b.isStatic) {
          MatterBody.applyForce(b.body, b.body.position, {
            x: (dx / d) * falloff * 0.085 * b.body.mass,
            y: (dy / d) * falloff * 0.085 * b.body.mass - 0.02 * b.body.mass,
          });
        }
        this.damageBlock(b, maxDmg * falloff);
      }
    }

    for (const e of this.enemies) {
      if (e.defeated) continue;
      const dx = e.body.position.x - x;
      const dy = e.body.position.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= radius && d > 0) {
        const falloff = 1 - (d / radius) * 0.65;
        if (!e.body.isStatic) {
          MatterBody.applyForce(e.body, e.body.position, {
            x: (dx / d) * falloff * 0.075 * e.body.mass,
            y: (dy / d) * falloff * 0.075 * e.body.mass,
          });
        }
        // ANTI-AUTO-WIN: stray/self-ignited blasts (e.g. a barrel cracked by a
        // settling collapse) still shove defenders around, but cannot hurt them
        // until the player has fired at least one shot.
        if (this.shotsFired > 0) this.damageEnemy(e, maxDmg * falloff * 0.9, true);
      }
    }
  }

  private setupMatterCollisions() {
    this.matter.world.on('collisionstart', (event: MatterTypes.IEventCollision<MatterTypes.Engine>) => {
      if (this.paused || this.ended) return;
      const graceActive = this.time.now - this.levelStartTime < 550;

      for (const pair of event.pairs) {
        const a = pair.bodyA;
        const b = pair.bodyB;
        const rvx = a.velocity.x - b.velocity.x;
        const rvy = a.velocity.y - b.velocity.y;
        const speed = Math.hypot(rvx, rvy);
        if (speed < 1.35) continue;

        const kindA = (a as unknown as { __kind?: string }).__kind;
        const kindB = (b as unknown as { __kind?: string }).__kind;
        const entA = (a as unknown as { __entity?: unknown }).__entity;
        const entB = (b as unknown as { __entity?: unknown }).__entity;

        const isProjHit = kindA === 'projectile' || kindB === 'projectile';
        if (isProjHit) {
          const proj = (kindA === 'projectile' ? entA : entB) as ProjectileEntity;
          const otherKind = kindA === 'projectile' ? kindB : kindA;

          // Basketball Rim & Backboard physics feedback!
          if (otherKind === 'rim' && proj) {
            proj.touchedRim = true;
            soundEngine.playRimClank();
            const rimBody = kindA === 'rim' ? a : b;
            this.vfx.hitFlash(rimBody.position.x, rimBody.position.y, 0xfacc15, 18);
            this.vfx.burstParticles(rimBody.position.x, rimBody.position.y, 0xfef08a, 5, 40, 140, 'fx_spark', 260);
            continue;
          }
          if (otherKind === 'backboard' && proj) {
            proj.touchedBackboard = true;
            soundEngine.playBackboardBank();
            const bb = kindA === 'backboard' ? a : b;
            this.vfx.hitFlash(proj.body.position.x + 10, proj.body.position.y, 0x00f0ff, 26);
            this.vfx.floatingText(bb.position.x, bb.position.y - 68, 'BANK!', '#67e8f9', 20);
            continue;
          }
          if (otherKind === 'wing' && proj) {
            proj.touchedRim = true;
            soundEngine.playRimClank();
            this.vfx.hitFlash(proj.body.position.x, proj.body.position.y, 0xf43f5e, 26);
            this.vfx.burstParticles(proj.body.position.x, proj.body.position.y, 0xfb7185, 8, 60, 180, 'fx_spark', 280);
            this.vfx.floatingText(proj.body.position.x, proj.body.position.y - 30, 'BLOCKED!', '#fda4af', 18);
            this.vfx.shake(0.005, 90);
            continue;
          }
          if (otherKind === 'generator' && proj) {
            const gen = (kindA === 'generator' ? entA : entB) as GeneratorEntity;
            const dmg = proj.type === 'drill' ? 240 : PROJECTILES[proj.type].damageMultiplier * 95;
            this.damageGenerator(gen, dmg);
            proj.impacted = true;
            this.currentShotHit = true;
            this.shotsHit++;
            this.noteShotTarget(-1 - (gen.cfg.x + gen.cfg.y));
            continue;
          }

          this.currentShotHit = true;
          if (proj && !proj.impacted) {
            proj.impacted = true;
            this.shotsHit++;
          }
        }

        // Ignore spawn settling / pre-shot micro-impacts unless struck by a player projectile
        if ((graceActive || this.shotsFired === 0) && !isProjHit) continue;

        const dmgBase = speed * 3.4;

        // Handle block damage
        if (kindA === 'block' && entA) {
          const blk = entA as BlockEntity;
          const mult = kindB === 'projectile' ? PROJECTILES[(entB as ProjectileEntity).type].damageMultiplier * 2.15 : 1;
          const drillBonus =
            kindB === 'projectile' && (entB as ProjectileEntity).type === 'drill' && (entB as ProjectileEntity).drillCharges > 0;
          if (drillBonus && blk.material !== 'alloy') {
            (entB as ProjectileEntity).drillCharges--;
            this.damageBlock(blk, 999);
          } else {
            this.damageBlock(blk, dmgBase * mult);
          }
          if (speed > 3.2) soundEngine.playImpact(blk.material, speed / 14);
        }
        if (kindB === 'block' && entB) {
          const blk = entB as BlockEntity;
          const mult = kindA === 'projectile' ? PROJECTILES[(entA as ProjectileEntity).type].damageMultiplier * 2.15 : 1;
          const drillBonus =
            kindA === 'projectile' && (entA as ProjectileEntity).type === 'drill' && (entA as ProjectileEntity).drillCharges > 0;
          if (drillBonus && blk.material !== 'alloy') {
            (entA as ProjectileEntity).drillCharges--;
            this.damageBlock(blk, 999);
          } else {
            this.damageBlock(blk, dmgBase * mult);
          }
          if (speed > 3.2) soundEngine.playImpact(blk.material, speed / 14);
        }

        // Handle enemy damage.
        // ANTI-AUTO-WIN RULES:
        //  1. Before the player pulls the trigger for the first time, structural
        //     settling / cave-ins can never harm a defender — so a level simply
        //     cannot clear itself with zero player input.
        //  2. Non-projectile (structural) impacts can only ever *soften* a target;
        //     they can never land the killing blow. Only a real shot finishes it.
        if (kindA === 'enemy' && entA) {
          const en = entA as EnemyEntity;
          const fromProj = kindB === 'projectile';
          if (fromProj || this.shotsFired > 0) {
            if (fromProj) this.noteShotTarget(en.id);
            const isFromLeft = b.position.x < a.position.x - 6;
            const ignoreShield = fromProj && ['nuclear', 'drill', 'sonic'].includes((entB as ProjectileEntity).type);
            const mult = fromProj ? PROJECTILES[(entB as ProjectileEntity).type].damageMultiplier * 2.3 : 1.05;
            let dmg = dmgBase * mult;
            if (!fromProj) dmg = Math.min(dmg, Math.max(0, en.hp - en.maxHp * 0.12));
            if (dmg > 0) this.damageEnemy(en, dmg, ignoreShield, isFromLeft, fromProj ? (entB as ProjectileEntity).type : undefined);
          }
        }
        if (kindB === 'enemy' && entB) {
          const en = entB as EnemyEntity;
          const fromProj = kindA === 'projectile';
          if (fromProj || this.shotsFired > 0) {
            if (fromProj) this.noteShotTarget(en.id);
            const isFromLeft = a.position.x < b.position.x - 6;
            const ignoreShield = fromProj && ['nuclear', 'drill', 'sonic'].includes((entA as ProjectileEntity).type);
            const mult = fromProj ? PROJECTILES[(entA as ProjectileEntity).type].damageMultiplier * 2.3 : 1.05;
            let dmg = dmgBase * mult;
            if (!fromProj) dmg = Math.min(dmg, Math.max(0, en.hp - en.maxHp * 0.12));
            if (dmg > 0) this.damageEnemy(en, dmg, ignoreShield, isFromLeft, fromProj ? (entA as ProjectileEntity).type : undefined);
          }
        }
      }
    });
  }

  private damageBlock(blk: BlockEntity, amount: number) {
    // Static structure is usually indestructible, but breakable props such as
    // bridge planks stay shootable. Never damage blocks before the player fires!
    if (this.shotsFired === 0 || blk.destroyed || (blk.isStatic && !blk.breakable) || amount < 5) return;
    // DESTRUCTION SYSTEM: each material responds to force its own way — wood and
    // glass shatter easily, alloy barely yields, and a cracked block is far more
    // brittle to follow-up hits. Frozen blocks are more fragile still.
    const cracked = blk.hp / blk.maxHp < 0.72;
    blk.hp -= amount * blockDamageScale(blk.material, cracked) * (blk.frozen ? 1.55 : 1);
    this.combatDirector.addDamage(amount);

    if (blk.hp <= 0) {
      this.destroyBlock(blk);
      return;
    }

    // Draw procedural crack lines based on damage ratio
    const ratio = blk.hp / blk.maxHp;
    if (ratio < 0.72) {
      this.drawCracks(blk, ratio < 0.42 ? 2 : 1);
    }
  }

  private drawCracks(blk: BlockEntity, level: number) {
    const g = blk.crackGfx;
    g.clear();
    g.lineStyle(level === 2 ? 2.4 : 1.6, blk.material === 'glass' || blk.material === 'crystal' ? 0xffffff : 0x0f172a, 0.85);
    const hw = blk.w * 0.42;
    const hh = blk.h * 0.42;
    g.lineBetween(-hw * 0.6, -hh * 0.8, 0, 0);
    g.lineBetween(0, 0, hw * 0.7, hh * 0.4);
    if (level >= 2) {
      g.lineBetween(hw * 0.5, -hh * 0.7, -hw * 0.1, hh * 0.1);
      g.lineBetween(-hw * 0.2, hh * 0.2, -hw * 0.7, hh * 0.8);
    }
  }

  private destroyBlock(blk: BlockEntity) {
    if (this.shotsFired === 0 || blk.destroyed) return;
    blk.destroyed = true;
    const { x, y } = blk.body.position;
    const spec = MATERIALS[blk.material];

    this.blocksDestroyed++;
    this.registerCombo();
    const pts = Math.round(spec.score * (1 + Math.min(2.5, this.comboCount * 0.15)));
    this.score += pts;

    // PROJECT CHAOS — a single shot that levels a whole structure earns a call-out.
    this.shotBlocksDestroyed++;
    if (this.shotBlocksDestroyed === 10) this.fireEvent('PERFECT COLLAPSE!', '#fbbf24', 0.55);

    soundEngine.playBreak(blk.material);
    // DESTRUCTION SYSTEM: fragment count is a material property — glass showers
    // far more shards than a slab of alloy.
    const dprof = destructionProfile(blk.material);
    const sizeFactor =
      Math.min(1.6, Math.max(0.75, (blk.w * blk.h) / 3600)) * (0.7 + dprof.fragments / 12);
    this.vfx.materialDestruction(x, y, blk.material, sizeFactor);

    this.matter.world.remove(blk.body);
    blk.sprite.destroy();
    blk.glow?.destroy();
    blk.crackGfx.destroy();

    if (spec.explosive) {
      // Cluster detonation radius is material-driven (barrels reach furthest).
      const chainR = dprof.chainRadius || 195;
      this.time.delayedCall(60, () => {
        this.detonateExplosion(x, y, chainR, 145, '#ff5722');
      });
    }
  }

  private damageEnemy(en: EnemyEntity, amount: number, ignoreShield = false, hitFromLeft = false, sourceType?: ProjectileType) {
    if (en.defeated || amount < 4) return;
    // PROJECT CHAOS HARD RULE — defenders can only be harmed once the player
    // has actually fired. This single gate prevents any auto-win where
    // machinery, collapsing structures or hazards defeat the opposition on
    // their own before the player takes a shot.
    if (this.shotsFired === 0) return;
    // GUARDIAN energy shield — absorbs a big share of incoming damage while up.
    if (this.timeElapsed < en.shieldUntil) {
      amount *= 0.45;
      this.vfx.hitFlash(en.body.position.x, en.body.position.y - en.radius, 0x67e8f9, 16);
    }
    // Scale player attack power smoothly with campaign depth so late levels stay fair.
    const attackScale = 1 + (this.levelPowerScale - 1) * 0.45;
    let finalDmg = amount * (en.frozen ? 1.45 : 1) * (sourceType ? attackScale : 1);

    // Shield Bot resists frontal left impacts
    if (ENEMIES[en.type].shieldedFront && hitFromLeft && !ignoreShield) {
      finalDmg *= 0.32;
      this.vfx.hitFlash(en.body.position.x - en.radius, en.body.position.y, 0x38bdf8, 22);
    }

    // PROJECT CHAOS BOSSES — the controller folds in armour plating, weakness &
    // resistance, live vulnerability windows and adaptive hardening. Structural
    // (non-bird) impacts still chip a boss, but never exploit its weakness.
    const birdSource =
      sourceType ?? (this.activeProj && this.activeProj.launched && !this.activeProj.removed ? this.activeProj.type : null);
    if (en.type === 'boss' && this.bossController) {
      finalDmg *= birdSource
        ? this.bossController.damageMultiplier(birdSource)
        : (this.bossController.armored ? 0.5 : 1) * (this.bossController.vulnerable ? 1.6 : 1);
      if (birdSource) this.bossController.recordHit(birdSource, finalDmg);
      if (birdSource && this.bossController.archetype.weakness === birdSource) {
        this.vfx.hitFlash(en.body.position.x, en.body.position.y, 0xfacc15, 30);
      }
    }

    en.hp -= finalDmg;
    this.combatDirector.addDamage(finalDmg);
    soundEngine.playEnemyHit(en.type === 'boss');

    // Quick hit flash tween
    en.sprite.setTintFill(0xffffff);
    this.time.delayedCall(85, () => {
      if (!en.defeated && en.sprite.active) {
        if (en.frozen) en.sprite.setTint(0x7dd3fc);
        else if (en.type === 'boss' && en.bossStage >= 2) en.sprite.setTint(0xfca5a5);
        else en.sprite.clearTint();
      }
    });

    if (en.hp <= 0) {
      this.defeatEnemy(en);
    }
  }

  private defeatEnemy(en: EnemyEntity) {
    if (en.defeated) return;
    en.defeated = true;
    const { x, y } = en.body.position;
    const spec = ENEMIES[en.type];

    this.enemiesDefeated++;
    this.registerCombo();
    const pts = Math.round(spec.score * (1 + Math.min(2, this.comboCount * 0.12)));
    this.score += pts;

    // PROJECT CHAOS — enemies defeated by the arena itself (crushers, magma,
    // singularities) award bonus chaos and a named call-out.
    this.addChaos(12 + Math.round(spec.score / 40));
    this.shotEnemiesDefeated++;
    if (this.lastHitEnvironmental) this.fireEvent('ENVIRONMENTAL KILL!', '#fbbf24', 0.35);
    if (this.shotEnemiesDefeated === 3) this.fireEvent('TACTICAL GENIUS!', '#a5b4fc', 0.5);

    soundEngine.playEnemyDefeat(spec.isBoss);
    if (spec.isBoss) {
      audioManager.cue('finisher');
      const arch = this.bossController?.archetype;
      this.vfx.explosion(x, y, 280, '#facc15');
      this.time.delayedCall(160, () => this.vfx.explosion(x - 45, y - 30, 180, '#ef4444'));
      this.time.delayedCall(300, () => this.vfx.explosion(x + 45, y + 20, 200, '#00f0ff'));
      this.time.delayedCall(430, () => this.vfx.shockwave(x, y, 420, 0xfacc15, 620));
      this.vfx.floatingText(x, y - 55, `${arch ? arch.defeat : 'BOSS DEFEATED'}! +${pts}`, '#facc15', 30);
      this.slowMoTimer = 0.7;
      this.setTimeScale(0.5);
      this.fireEvent(arch ? arch.defeat : 'BOSS DEFEATED', '#facc15', 0.7);
      this.bossController = null;
      this.bossArmorGfx?.clear();
      // BOSS RUSH: spawning the next tyrant keeps the chain alive; the level only
      // ends once the last boss in the chain has fallen.
      if (this.modeRules?.bossRush) {
        this.bossRushRemaining = Math.max(0, this.bossRushRemaining - 1);
        if (this.bossRushRemaining > 0) {
          this.time.delayedCall(1100, () => this.summonNextBoss());
        }
      }
    } else {
      this.vfx.shockwave(x, y, 88, Phaser.Display.Color.HexStringToColor(spec.color).color, 260);
      this.vfx.burstParticles(x, y, Phaser.Display.Color.HexStringToColor(spec.color).color, 18, 90, 320, 'fx_spark', 220);
      this.vfx.floatingText(x, y - 24, `+${pts}`, '#fef08a', 22);
    }

    this.matter.world.remove(en.body);
    en.sprite.destroy();
    en.glow.destroy();
    en.hpBg.destroy();
    en.hpBar.destroy();
    en.shieldGfx?.destroy();
    en.shieldGfx = undefined;
    en.turretGfx?.destroy();
    en.turretGfx = undefined;

    // Immediately remove any active laser beam or shockwave ring owned by this defeated enemy
    for (let i = this.beams.length - 1; i >= 0; i--) {
      if (this.beams[i].ownerId === en.id) {
        this.beams[i].gfx.destroy();
        this.beams.splice(i, 1);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      if (this.shockwaves[i].ownerId === en.id) {
        this.shockwaves[i].gfx.destroy();
        this.shockwaves.splice(i, 1);
      }
    }

    if (spec.explosiveRadius) {
      this.time.delayedCall(70, () => {
        this.detonateExplosion(x, y, spec.explosiveRadius!, 125, '#fb923c');
      });
    }

    this.emitHudSnapshot(true);
  }

  private registerCombo() {
    this.comboCount++;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboTimer = 1.65;

    // PROJECT CHAOS — every chained hit feeds the chaos meter, and big chains
    // trigger named cinematic call-outs.
    this.addChaos(2 + Math.min(10, this.comboCount));
    if (this.comboCount === 3) {
      this.fireEvent('CHAIN REACTION!', '#fbbf24', 0.5);
      soundEngine.playCombo(1);
    } else if (this.comboCount === 5) {
      this.fireEvent('DEMOLITION FRENZY!', '#f97316', 0.6);
      soundEngine.playCombo(2);
    } else if (this.comboCount === 8) {
      this.fireEvent('TOTAL CARNAGE!', '#f43f5e', 0.75);
      soundEngine.playCombo(3);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  PROJECT CHAOS — SCORE, TOASTS & CINEMATICS
  // ═══════════════════════════════════════════════════════════════════════

  /** Add to the chaos meter and refresh its tier label. */
  private addChaos(points: number, toastLabel?: string) {
    this.chaosScore += points;
    this.chaosLabel = this.chaosScore >= 900 ? 'APOCALYPSE'
      : this.chaosScore >= 500 ? 'DEVASTATION'
      : this.chaosScore >= 250 ? 'RAMPAGE'
      : this.chaosScore >= 100 ? 'UNREST'
      : this.chaosScore >= 30 ? 'CHAOS'
      : 'CALM';
    if (toastLabel) this.fireEvent(toastLabel, '#a7f3d0', 0.35);
  }

  /** Raise a named event: big on-screen toast + optional slow-mo beat. */
  private fireEvent(text: string, color: string, slowMo = 0.4) {
    this.toastBanner = { text, color, life: 1.6 };
    this.toastCooldown = 1.6;
    if (slowMo > 0 && this.slowMoTimer <= 0) {
      this.slowMoTimer = slowMo;
      this.setTimeScale(0.4);
    }
  }

  /** Scale Matter's simulation clock for cinematic slow-mo beats. */
  private setTimeScale(scale: number) {
    const world = this.matter.world as unknown as { engine?: { timing: { timeScale: number } } };
    if (world.engine) world.engine.timing.timeScale = scale;
  }

  /** Record a distinct target struck by the current shot to detect multi-hits. */
  private noteShotTarget(id: number) {
    if (this.shotHitIds.has(id)) return;
    this.shotHitIds.add(id);
    if (this.shotHitIds.size === 2) this.fireEvent('MULTI-TARGET HIT!', '#67e8f9', 0);
  }

  /** Damage from the environment (presses, magma, singularities) — flags env kills. */
  private damageEnemyEnv(e: EnemyEntity, amount: number) {
    this.lastHitEnvironmental = true;
    this.damageEnemy(e, amount, true);
    this.lastHitEnvironmental = false;
  }

  /** Advance + render the named-event toast banner. */
  private updateToast(dt: number) {
    if (this.toastCooldown > 0) this.toastCooldown -= dt;
    if (!this.toast) return;
    if (this.toastBanner) {
      this.toastBanner.life -= dt;
      if (this.toastBanner.life <= 0) {
        this.toastBanner = null;
        this.tweens.add({ targets: this.toast, alpha: 0, duration: 200 });
      } else {
        const t = Phaser.Math.Clamp(this.toastBanner.life / 1.6, 0, 1);
        this.toast.setText(this.toastBanner.text);
        this.toast.setColor(this.toastBanner.color);
        this.toast.setAlpha(Math.min(1, t * 1.8));
        const pop = 1 + (1 - t) * 0.16;
        this.toast.setScale(pop);
      }
    }
  }

  private retireActiveProjectile() {
    if (!this.activeProj || this.activeProj.removed) return;
    const p = this.activeProj;
    p.removed = true;
    this.matter.world.remove(p.body);
    p.sprite.destroy();
    p.glow.destroy();
    p.hpGfx.destroy();
    this.waitingForNextShot = true;
    this.settleTimer = 0;
  }

  update(_time: number, deltaMs: number) {
    if (this.paused || !this.level) return;
    const dt = Math.min(0.05, deltaMs / 1000);

    // Hitstop dramatic micro-freeze on huge swish/dunk
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.timeElapsed += dt;

    // SURVIVE objectives accumulate hold time; a PROTECT objective that carries a
    // survive window also runs on this clock. Arcade mode rules drive timers,
    // reinforcement waves and boss-rush chaining.
    // PROJECT CHAOS HARD RULE — the hold clock only runs once the player has
    // actually fired, so a level can never be survived (or a core defended) by
    // simply idling before the first shot.
    if (
      this.shotsFired > 0 &&
      (this.objective.kind === 'survive' || (this.objective.kind === 'protect' && this.level?.surviveSeconds))
    ) {
      this.surviveTimer += dt;
    }
    this.updateModeRules(dt);
    // ENVIRONMENTAL EVENTS — this world's signature hazard, gated until the
    // player has actually fired so it can never decide a level on its own.
    this.updateEnvironmentalEvents(dt);

    // COMBAT DIRECTOR — watch how the player is doing and pick an enemy tactic.
    this.combatDirector.observe({
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      elapsed: this.timeElapsed,
      levelProgress: this.rampNorm,
    });
    const tactic = this.combatDirector.currentTactic;
    if (tactic !== this.enemyTactic) {
      this.enemyTactic = tactic;
      this.emitHudSnapshot(true);
    }

    // DYNAMIC COMBAT MUSIC — heat the score up as the arena gets crowded.
    if (this.timeElapsed - this.lastMusicHeatAt > 0.25) {
      this.lastMusicHeatAt = this.timeElapsed;
      const aliveEnemies = this.enemies.reduce((n, e) => n + (e.defeated ? 0 : 1), 0);
      soundEngine.setCombatIntensity(Phaser.Math.Clamp(0.15 + aliveEnemies / 12 + this.rampNorm * 0.3, 0, 1));
    }

    // PROJECT CHAOS cinematic slow-mo beat decays back to real time.
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt;
      if (this.slowMoTimer <= 0) this.setTimeScale(1);
    }
    if (this.bossIntroTimer > 0) this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);
    if (this.cinePunchCooldown > 0) this.cinePunchCooldown = Math.max(0, this.cinePunchCooldown - dt);
    // PROJECT CHAOS — keep the arena atmosphere alive (traffic, fog, neon, sparks).
    this.parallax?.update(dt);
    // PROJECT CHAOS BOSSES — drive phases, armour, windows and escorts.
    this.updateBoss(dt);
    this.updateToast(dt);

    // DUAL-FRONT ASSAULT: F hot-swaps the active emitter (left <-> right flank)
    if (this.swapKey && Phaser.Input.Keyboard.JustDown(this.swapKey)) {
      this.setActiveSide(this.activeSide === 'left' ? 'right' : 'left');
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Dynamic Hover Launcher Rail (manual W/S or Arrow Up/Down + subtle hover float)
    this.updateLauncherMovement(dt);

    // Update Moving Basketball Energy Hoops, Bounce Pads & Boost Rings
    this.updateArenaActionProps(dt);

    // PROJECT CHAOS interactive machinery
    this.updateMachinery(dt);

    // Update moving platforms
    for (const mp of this.movingPlatforms) {
      mp.t += dt * mp.cfg.speed;
      const nx = mp.cfg.x + Math.sin(mp.t) * mp.cfg.dx;
      const ny = mp.cfg.y + Math.sin(mp.t) * mp.cfg.dy;
      MatterBody.setPosition(mp.body, { x: nx, y: ny });
      mp.rect.setPosition(nx, ny);
    }

    // Update rotating hazards
    for (const rh of this.rotatingHazards) {
      const nextAngle = rh.body.angle + rh.cfg.speed * dt;
      MatterBody.setAngle(rh.body, nextAngle);
      rh.rect.setRotation(nextAngle);
    }

    // Sync blocks + cracks + lava/zone physics
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      b.sprite.setPosition(b.body.position.x, b.body.position.y);
      b.sprite.setRotation(b.body.angle);
      b.crackGfx.setPosition(b.body.position.x, b.body.position.y);
      b.crackGfx.setRotation(b.body.angle);
      if (b.glow) {
        b.glow.setPosition(b.body.position.x, b.body.position.y);
        b.glow.setRotation(b.body.angle);
      }

      if (!b.isStatic) {
        this.applyFieldForces(b.body, MATERIALS[b.material].metallic === true, dt);
        // Lava only bites once the player has engaged, so a level can never
        // demolish its own structure before the first shot is taken.
        if (this.shotsFired > 0) {
          for (const lv of this.lavaHazards) {
            if (Math.abs(b.body.position.x - lv.x) < lv.w / 2 && b.body.position.y + b.h / 2 > lv.y - lv.h / 2) {
              this.damageBlock(b, 85 * dt);
            }
          }
        }
        if (b.body.position.y > WORLD_HEIGHT + 120 || b.body.position.x < -250 || b.body.position.x > WORLD_WIDTH + 250) {
          this.destroyBlock(b);
        }
      }
    }

    // Sync enemies + AI hover / cloak / HP bars
    this.aiOverlayGfx.clear();
    for (const e of this.enemies) {
      if (e.defeated) continue;
      const spec = ENEMIES[e.type];

      // PROJECT CHAOS — combat personalities change how a defender behaves.
      if (e.aiRole && !this.ended) {
        e.roleTimer -= dt;
        const ex = e.body.position.x;
        const ey = e.body.position.y;
        const proj = this.activeProj;
        const airborne = Boolean(proj && proj.launched && !proj.removed && !proj.impacted);
        const cfg = roleConfig(e.aiRole);

        if (e.aiRole === 'scout' && !spec.flying && this.shotsFired > 0) {
          // Scouts prowl the lane, applying a small push back toward the fortress
          // so they never wander into the launch zone.
          const away = ex < cfg.detect ? 1 : Math.sin(this.timeElapsed * 1.3 + e.phaseOffset) >= 0 ? 1 : -1;
          MatterBody.applyForce(e.body, e.body.position, { x: away * cfg.force * e.body.mass, y: 0 });
          // §4 — on spotting an incoming shot a scout WARNS nearby allies, who
          // pre-charge their return fire for one coordinated volley.
          if (airborne && proj && e.roleTimer <= 0 &&
            Phaser.Math.Distance.Between(ex, ey, proj.body.position.x, proj.body.position.y) < cfg.detect) {
            e.roleTimer = 3.2;
            let warned = 0;
            for (const o of this.enemies) {
              if (o.defeated || o === e || !o.isTurret) continue;
              if (Phaser.Math.Distance.Between(ex, ey, o.body.position.x, o.body.position.y) < 420) {
                o.turretTimer = Math.min(o.turretTimer, this.turretFireInterval * 0.35);
                warned++;
              }
            }
            this.aiOverlayGfx.lineStyle(1.4, 0xfacc15, 0.45);
            this.aiOverlayGfx.strokeCircle(ex, ey, e.radius + 3);
            if (warned > 0) this.vfx.floatingText(ex, ey - e.radius - 14, 'ALERT', '#facc15', 11);
          }
        } else if (e.aiRole === 'hunter') {
          // HUNTER — chases the airborne bird and intercepts predictable arcs.
          if (airborne && proj && !e.body.isStatic) {
            const detect = this.enemyTactic === 'INTERCEPT' ? cfg.detectPressure : cfg.detect;
            const dx = proj.body.position.x - ex;
            const dy = proj.body.position.y - ey;
            const d = Math.hypot(dx, dy);
            if (d < detect && d > 1) {
              MatterBody.applyForce(e.body, e.body.position, { x: (dx / d) * cfg.force * e.body.mass, y: (dy / d) * cfg.forceY * e.body.mass });
            }
          }
          if (airborne && proj && e.roleTimer <= 0 &&
            Phaser.Math.Distance.Between(ex, ey, proj.body.position.x, proj.body.position.y) < e.radius + proj.radius + 8) {
            e.roleTimer = cfg.cooldown;
            this.damageBird(Math.round(this.enemyShellDamage * cfg.factor), proj.body.position.x, proj.body.position.y);
            this.vfx.floatingText(proj.body.position.x, proj.body.position.y - 26, 'INTERCEPTED', '#fb923c', 12);
            this.vfx.hitFlash(ex, ey, 0xfb923c, 22);
          }
        } else if (e.aiRole === 'guardian' && e.roleTimer <= 0) {
          e.roleTimer = roleCooldown('guardian', this.enemyTactic === 'ADAPT');
          // GUARDIAN — raises a temporary energy shield over nearby allies.
          let shielded = 0;
          for (const o of this.enemies) {
            if (o.defeated || o === e) continue;
            if (Phaser.Math.Distance.Between(ex, ey, o.body.position.x, o.body.position.y) < cfg.radius) {
              o.shieldUntil = this.timeElapsed + cfg.duration;
              shielded++;
            }
          }
          this.vfx.shockwave(ex, ey, 110, 0x67e8f9, 300);
          if (shielded > 0) this.vfx.floatingText(ex, ey - e.radius - 14, 'SHIELD', '#67e8f9', 11);
        } else if (e.aiRole === 'saboteur' && e.roleTimer <= 0) {
          e.roleTimer = roleCooldown('saboteur', this.enemyTactic === 'SUPPRESS');
          // SABOTEUR — jams the player's signature ability for a short window.
          const wasJammed = this.abilityJamTimer > 0.2;
          this.abilityJamTimer = Math.max(this.abilityJamTimer, cfg.duration);
          if (!wasJammed) this.vfx.floatingText(this.launcherX, this.launcherY - 48, 'JAMMED', '#fda4af', 12);
          this.vfx.hitFlash(ex, ey, 0xf43f5e, 18);
          this.vfx.shake(0.004, 120);
          soundEngine.playImpact('metal', 0.6);
        } else if (e.aiRole === 'commander' && e.roleTimer <= 0) {
          e.roleTimer = cfg.cooldown;
          // COMMANDER — rallies nearby allies to open coordinated focus-fire.
          let rallied = 0;
          for (const o of this.enemies) {
            if (o.defeated || o === e) continue;
            if (Phaser.Math.Distance.Between(ex, ey, o.body.position.x, o.body.position.y) < cfg.radius) {
              o.turretTimer = Math.min(o.turretTimer, this.turretFireInterval * cfg.factor);
              rallied++;
            }
          }
          this.vfx.shockwave(ex, ey, 120, 0xfacc15, 280);
          if (rallied > 0) this.vfx.floatingText(ex, ey - e.radius - 14, 'FOCUS FIRE', '#facc15', 11);
        } else if (e.aiRole === 'sniper') {
          // Snipers hold their post and paint the launcher (handled in the turret block).
        } else if (e.aiRole === 'engineer' && e.roleTimer <= 0) {
          e.roleTimer = cfg.cooldown;
          // Patch up the nearest wounded structure piece.
          let best: BlockEntity | null = null;
          let bestD = Infinity;
          for (const b of this.blocks) {
            if (b.destroyed || b.isStatic || b.hp >= b.maxHp) continue;
            const d = Phaser.Math.Distance.Between(ex, ey, b.body.position.x, b.body.position.y);
            if (d < cfg.radius && d < bestD) { bestD = d; best = b; }
          }
          if (best) {
            best.hp = Math.min(best.maxHp, best.hp + best.maxHp * cfg.factor);
            this.vfx.hitFlash(best.body.position.x, best.body.position.y, 0x34d399, 14);
            this.vfx.floatingText(best.body.position.x, best.body.position.y - 16, 'REPAIRED', '#6ee7b7', 11);
          }
        }

        // Live role visuals — compact guardian shield ring & subtle hunter lock marker.
        if (this.timeElapsed < e.shieldUntil) {
          this.aiOverlayGfx.lineStyle(1.5, 0x67e8f9, 0.44 + Math.sin(this.timeElapsed * 8) * 0.14);
          this.aiOverlayGfx.strokeCircle(ex, ey, e.radius + 3);
        }
        if (e.aiRole === 'hunter' && airborne && proj && e.roleTimer <= 0.35) {
          this.aiOverlayGfx.lineStyle(1, 0xfb923c, 0.4);
          this.aiOverlayGfx.lineBetween(ex, ey, proj.body.position.x, proj.body.position.y);
        }
      }

      // Smooth lively bobbing on every enemy so targets feel alive!
      if (spec.flying) {
        const hy = e.baseY + Math.sin(this.timeElapsed * 2.5 + e.phaseOffset) * 34;
        const hx = e.baseX + Math.sin(this.timeElapsed * 1.45 + e.phaseOffset) * 42;
        MatterBody.setPosition(e.body, { x: hx, y: hy });
      } else {
        // Zone fields (gravity wells / magnetic pull) stay dormant until the
        // player engages, so they can never drag a defender off the map.
        if (this.shotsFired > 0) this.applyFieldForces(e.body, spec.magnetic === true, dt);
      }

      if (spec.phaseShift) {
        const alpha = Math.sin(this.timeElapsed * 1.7 + e.phaseOffset) > 0.25 ? 0.28 : 0.96;
        e.sprite.setAlpha(alpha);
      }

      e.sprite.setPosition(e.body.position.x, e.body.position.y);
      e.sprite.setRotation(e.body.angle * 0.45);
      e.glow.setPosition(e.body.position.x, e.body.position.y);

      // COUNTER-BATTERY turret: compact charge ring around active turret enemies only.
      if (e.turretGfx) {
        if (!e.isTurret || this.turretDisabled || this.ended || this.shotsFired === 0) {
          e.turretGfx.clear();
        } else {
          const ready = 1 - Phaser.Math.Clamp(e.turretTimer / this.turretFireInterval, 0, 1);
          const cx = e.body.position.x;
          const cy = e.body.position.y;
          const ringR = e.radius + 3;
          e.turretGfx.clear();
          if (e.aiRole === 'sniper') {
            e.turretGfx.lineStyle(1, 0xff9a9a, 0.24 + ready * 0.28);
            e.turretGfx.lineBetween(cx, cy, this.launcherX, this.launcherY);
          }
          e.turretGfx.lineStyle(1, 0xf43f5e, 0.3);
          e.turretGfx.strokeCircle(cx, cy, ringR);
          e.turretGfx.lineStyle(1.8, 0xfca5a5, 0.78);
          e.turretGfx.beginPath();
          e.turretGfx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ready);
          e.turretGfx.strokePath();
          e.turretTimer -= dt;
          if (e.turretTimer <= 0) {
            this.fireEnemyWeapon(e);
            e.turretTimer = this.turretFireInterval * (e.aiRole === 'sniper' ? 0.7 : 1) * this.combatDirector.fireRateMultiplier;
          }
        }
      }

      // Shield graphic
      if (e.shieldGfx) {
        e.shieldGfx.clear();
        if (!this.ended) {
          e.shieldGfx.lineStyle(2.5, 0x38bdf8, 0.75);
          e.shieldGfx.beginPath();
          e.shieldGfx.arc(e.body.position.x, e.body.position.y, e.radius + 4, Math.PI * 0.68, Math.PI * 1.32);
          e.shieldGfx.strokePath();
        }
      }

      // Lava hazard damage (only once the player has engaged — nothing dies automatically before shot 1)
      if (this.shotsFired > 0) {
        for (const lv of this.lavaHazards) {
          if (Math.abs(e.body.position.x - lv.x) < lv.w / 2 && e.body.position.y + e.radius > lv.y - lv.h / 2) {
            this.damageEnemyEnv(e, 95 * dt);
          }
        }
      }

      // Off-screen kill — only credited once the player has engaged, so a
      // defender can never self-destruct on its own before the first shot.
      if (
        this.shotsFired > 0 &&
        (e.body.position.y > WORLD_HEIGHT + 90 || e.body.position.x < -220 || e.body.position.x > WORLD_WIDTH + 220)
      ) {
        this.defeatEnemy(e);
        continue;
      }

      // Health bar if damaged or boss
      e.hpBg.clear();
      e.hpBar.clear();
      if (e.hp < e.maxHp || spec.isBoss) {
        const bw = spec.isBoss ? 92 : 44;
        const bh = spec.isBoss ? 9 : 5;
        const bx = e.body.position.x - bw / 2;
        const by = e.body.position.y - e.radius - (spec.isBoss ? 22 : 14);
        e.hpBg.fillStyle(0x040712, 0.85);
        e.hpBg.fillRoundedRect(bx - 1, by - 1, bw + 2, bh + 2, 3);
        const pct = Math.max(0, e.hp / e.maxHp);
        const barCol = pct > 0.55 ? 0x34d399 : pct > 0.25 ? 0xfacc15 : 0xef4444;
        e.hpBar.fillStyle(barCol, 1);
        e.hpBar.fillRoundedRect(bx, by, bw * pct, bh, 2);
      }
    }

    // Update Black Hole vortices
    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      const pullRadius = 310;

      bh.gfx.clear();
      bh.gfx.fillStyle(0x090016, 0.92);
      bh.gfx.fillCircle(0, 0, 26 + Math.sin(this.timeElapsed * 18) * 3);
      bh.gfx.lineStyle(4, 0xc084fc, 0.85);
      bh.gfx.strokeCircle(0, 0, 42 + Math.sin(this.timeElapsed * 12) * 8);
      bh.gfx.lineStyle(2, 0xf43f5e, 0.65);
      bh.gfx.strokeCircle(0, 0, 68 + Math.cos(this.timeElapsed * 10) * 14);

      for (const b of this.blocks) {
        if (b.destroyed || b.isStatic) continue;
        const dx = bh.x - b.body.position.x;
        const dy = bh.y - b.body.position.y;
        const d = Math.hypot(dx, dy);
        if (d < pullRadius && d > 18) {
          const pull = (1 - d / pullRadius) * 0.015 * b.body.mass;
          MatterBody.applyForce(b.body, b.body.position, { x: (dx / d) * pull, y: (dy / d) * pull });
          this.damageBlock(b, 28 * dt);
        }
      }
      for (const e of this.enemies) {
        if (e.defeated) continue;
        const dx = bh.x - e.body.position.x;
        const dy = bh.y - e.body.position.y;
        const d = Math.hypot(dx, dy);
        if (d < pullRadius && d > 18) {
          if (!e.body.isStatic) {
            const pull = (1 - d / pullRadius) * 0.014 * e.body.mass;
            MatterBody.applyForce(e.body, e.body.position, { x: (dx / d) * pull, y: (dy / d) * pull });
          }
          this.damageEnemyEnv(e, 34 * dt);
        }
      }

      if (bh.life <= 0) {
        this.detonateExplosion(bh.x, bh.y, 210, 110, '#c084fc');
        bh.gfx.destroy();
        this.blackHoles.splice(i, 1);
      }
    }

    if (this.launcherDisruptTimer > 0) this.launcherDisruptTimer = Math.max(0, this.launcherDisruptTimer - dt);
    if (this.abilityJamTimer > 0) this.abilityJamTimer = Math.max(0, this.abilityJamTimer - dt);

    // Update incoming enemy shells & weapon effects only while match is active
    if (!this.ended) {
      this.updateShells(dt);
      this.updateEnemyWeapons(dt);
    }

    // Update active projectile
    this.updateActiveProjectile(dt);

    // Draw slingshot energy bands & trajectory preview
    this.drawBandsAndTrajectory();

    // Check win / lose conditions
    this.checkMatchState(dt);

    // Throttled HUD updates
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHudSnapshot(false);
    }
  }

  /**
   * True when gravity pushes a shot UPWARD at a point — either inside a reversed
   * gravity zone (REV-G) or on a level whose own gravity is negative. Used so the
   * basket can be scored from whichever side the shot actually falls toward.
   */
  private gravityIsUpAt(x: number, y: number): boolean {
    for (const gz of this.gravityZones) {
      if (Math.abs(x - gz.x) <= gz.w / 2 && Math.abs(y - gz.y) <= gz.h / 2) {
        return gz.gravityScale < 0;
      }
    }
    return this.baseGravityY < 0;
  }

  private applyFieldForces(body: MatterTypes.Body, isMetallic: boolean, dt: number) {
    // Gravity zones override default gravity subtly
    const { x, y } = body.position;
    for (const gz of this.gravityZones) {
      if (Math.abs(x - gz.x) <= gz.w / 2 && Math.abs(y - gz.y) <= gz.h / 2) {
        const diffG = gz.gravityScale - (this.level?.gravityScale ?? WORLDS[this.level!.worldId].gravityY);
        MatterBody.applyForce(body, body.position, { x: 0, y: diffG * 0.00115 * body.mass });
      }
    }

    // Magnetic zones attract metallic objects
    if (isMetallic) {
      for (const mz of this.magneticZones) {
        const dx = mz.x - x;
        const dy = mz.y - y;
        const d = Math.hypot(dx, dy);
        if (d < mz.radius && d > 22) {
          const force = (1 - d / mz.radius) * 0.0045 * mz.strength * body.mass;
          MatterBody.applyForce(body, body.position, { x: (dx / d) * force, y: (dy / d) * force });
        }
      }
    }
    void dt;
  }

  private updateActiveProjectile(dt: number) {
    if (!this.activeProj || this.activeProj.removed) return;
    const p = this.activeProj;

    if (!p.launched) {
      p.sprite.setPosition(p.body.position.x, p.body.position.y);
      p.glow.setPosition(p.body.position.x, p.body.position.y);
      this.renderBirdHp(p, p.body.position.x, p.body.position.y);
      return;
    }

    p.flightTime += dt;
    const { x, y } = p.body.position;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      this.retireActiveProjectile();
      return;
    }
    p.sprite.setPosition(x, y);
    p.sprite.setRotation(p.body.angle);
    p.glow.setPosition(x, y);
    this.renderBirdHp(p, x, y);

    // Apply zone forces + progressive cross-wind force on airborne projectiles (Levels 15+).
    // A bird's CONTROL stat decides how much wind/fields can bend its flight line.
    const projTune = birdTuning(PROJECTILES[p.type], this.stageOf(p.type));
    this.applyFieldForces(p.body, p.type === 'magnetic' || p.type === 'drill', dt);
    if (this.windForce !== 0) {
      MatterBody.applyForce(p.body, p.body.position, {
        x: this.windForce * 0.00052 * projTune.drift * p.body.mass,
        y: 0,
      });
    }
    // ENV EVENT — CROSSWIND GUST: a sudden, temporary blast that shoves every
    // airborne shot off its line until it dies down again.
    if (this.gustTimer > 0) {
      MatterBody.applyForce(p.body, p.body.position, {
        x: this.gustForce * 0.00092 * projTune.drift * p.body.mass,
        y: 0,
      });
    }

    // CROSSWIND ZONES: localized currents that bend the shot's direction
    for (const wz of this.windZones) {
      if (Math.abs(x - wz.x) <= wz.w / 2 && Math.abs(y - wz.y) <= wz.h / 2) {
        MatterBody.applyForce(p.body, p.body.position, {
          x: wz.vx * 0.0011 * projTune.drift * p.body.mass,
          y: wz.vy * 0.0011 * p.body.mass,
        });
      }
    }

    // PHANTOM PHASE CLOAK — while intangible the bird glides through solid
    // structure and defenders, shredding whatever it overlaps.
    if (p.phaseTimer > 0) {
      p.phaseTimer -= dt;
      for (const b of this.blocks) {
        if (b.destroyed || b.isStatic) continue;
        if (Phaser.Math.Distance.Between(x, y, b.body.position.x, b.body.position.y) <= p.radius + Math.max(b.w, b.h) * 0.5) {
          this.damageBlock(b, 42 * projTune.power * dt * 6);
        }
      }
      for (const e of this.enemies) {
        if (e.defeated) continue;
        if (Phaser.Math.Distance.Between(x, y, e.body.position.x, e.body.position.y) <= p.radius + e.radius + 6) {
          this.damageEnemy(e, 46 * projTune.power * dt * 6, true);
        }
      }
      if (p.phaseTimer <= 0) {
        p.body.collisionFilter.mask = 0xffffffff;
        p.sprite.setAlpha(1);
        p.glow.setAlpha(0.4);
        this.vfx.shockwave(x, y, 130, 0xc7d2fe, 240);
      }
    }

    // Check Basketball Hoop SWISH, Bounce Pads, and Boost Speed Rings!
    this.checkProjectileArenaInteractions(p, x, y, dt);
    p.prevX = x;
    p.prevY = y;

    // Collect bonus crystals
    for (const c of this.crystals) {
      if (c.collected) continue;
      if (Phaser.Math.Distance.Between(x, y, c.x, c.y) <= p.radius + 26) {
        c.collected = true;
        this.bonusCollected++;
        this.score += 6500;
        soundEngine.playCrystalCollect();
        this.vfx.hitFlash(c.x, c.y, 0x22d3ee, 44);
        this.vfx.floatingText(c.x, c.y - 20, '+6500 RELIC!', '#67e8f9', 22);
        c.sprite.destroy();
      }
    }

    // §5/§6 EXIT PORTAL — striking the portal with the bird charges it (portal objective).
    if (this.exitPortal && !this.exitPortal.activated) {
      if (Phaser.Math.Distance.Between(x, y, this.exitPortal.x, this.exitPortal.y) <= p.radius + this.exitPortal.radius) {
        this.exitPortal.activated = true;
        soundEngine.playPortalWarp();
        this.vfx.shockwave(this.exitPortal.x, this.exitPortal.y, 150, 0x34d399, 360);
        this.vfx.floatingText(this.exitPortal.x, this.exitPortal.y - 44, 'PORTAL CHARGED!', '#6ee7b7', 22);
        this.addChaos(220);
      }
    }

    // Portals teleportation
    if (p.portalCooldown > 0) p.portalCooldown -= dt;
    if (p.portalCooldown <= 0) {
      for (const pt of this.portals) {
        const dA = Phaser.Math.Distance.Between(x, y, pt.ax, pt.ay);
        const dB = Phaser.Math.Distance.Between(x, y, pt.bx, pt.by);
        if (dA < 42) {
          MatterBody.setPosition(p.body, { x: pt.bx, y: pt.by });
          p.portalCooldown = 0.65;
          soundEngine.playPortalWarp();
          this.vfx.shockwave(pt.bx, pt.by, 80, Phaser.Display.Color.HexStringToColor(pt.color).color, 260);
          break;
        } else if (dB < 42) {
          MatterBody.setPosition(p.body, { x: pt.ax, y: pt.ay });
          p.portalCooldown = 0.65;
          soundEngine.playPortalWarp();
          this.vfx.shockwave(pt.ax, pt.ay, 80, Phaser.Display.Color.HexStringToColor(pt.color).color, 260);
          break;
        }
      }
    }

    // Trail particles (blazing fiery gold trail when ON FIRE / Supercharged!)
    p.trailTimer += dt;
    if (p.trailTimer >= (p.supercharged ? 0.022 : 0.032)) {
      p.trailTimer = 0;
      const col = p.supercharged || this.onFire
        ? Math.random() > 0.4 ? 0xf97316 : 0xfef08a
        : Phaser.Display.Color.HexStringToColor(PROJECTILES[p.type].color).color;
      this.vfx.trailDot(x, y, col, p.supercharged ? 14 : p.abilityUsed ? 12 : 8);
    }

    // Abilities are strictly player-triggered — never auto-detonate without user input.
    p.autoDetonateTimer = 0;

    // Out of bounds or settled
    const speed = Math.hypot(p.body.velocity.x, p.body.velocity.y);
    if (p.impacted || speed < 1.1) {
      p.ageAfterImpact += dt;
    }
    const outOfBounds = x > WORLD_WIDTH + 220 || x < -220 || y > WORLD_HEIGHT + 160;
    if (outOfBounds || p.flightTime > 7.5 || p.ageAfterImpact > 2.35 || (speed < 0.7 && p.ageAfterImpact > 0.75)) {
      this.retireActiveProjectile();
    }
  }

  private drawBandsAndTrajectory() {
    this.bandBackGfx.clear();
    this.bandFrontGfx.clear();
    this.trajectoryGfx.clear();

    const anchorBack = { x: this.launcherX - 18, y: this.launcherY + 2 };
    const anchorFront = { x: this.launcherX + 18, y: this.launcherY + 2 };
    const defaultBandColor = Phaser.Display.Color.HexStringToColor(WORLDS[this.level!.worldId].themeColor).color;

    if (this.activeProj && !this.activeProj.launched) {
      const px = this.activeProj.body.position.x;
      const py = this.activeProj.body.position.y;
      const width = this.isDraggingAim ? 6 : 4;

      // Trajectory preview dots — turns blazing GOLD when lined up with a Hoop swish!
      for (const h of this.hoops) h.aimHighlighted = false;
      let bandColor = this.onFire ? 0xf97316 : defaultBandColor;
      let aimedAtHoop = false;

      if (this.isDraggingAim && this.dragVector.length() >= 18) {
        const spec = PROJECTILES[this.activeProj.type];
        const tune = birdTuning(spec, this.stageOf(this.activeProj.type));
        const vx = -this.dragVector.x * LAUNCH_POWER * spec.speedMultiplier * tune.power;
        const vy = -this.dragVector.y * LAUNCH_POWER * spec.speedMultiplier * tune.power;
        const gScale = this.level!.gravityScale ?? WORLDS[this.level!.worldId].gravityY;
        const gAcc = 0.001 * (1.15 * gScale) * 16.6667 * 16.6667;

        const pts: Array<{ x: number; y: number }> = [];
        let tx = px;
        let ty = py;
        let tvx = vx;
        let tvy = vy;
        // Include a live crosswind gust in the aim preview so the player can react.
        const effWind = this.windForce + (this.gustTimer > 0 ? this.gustForce : 0);
        for (let i = 0; i < this.trajectoryLength; i++) {
          const prevTy = ty;
          for (let s = 0; s < 3; s++) {
            tvx += effWind * 0.00052 * tune.drift * 16.6667 * 16.6667;
            tvy += gAcc;
            tvx *= 0.9975;
            tvy *= 0.9975;
            tx += tvx;
            ty += tvy;
          }
          if (ty > GROUND_Y || tx > WORLD_WIDTH || tx < 0) break;
          pts.push({ x: tx, y: ty });
          for (const h of this.hoops) {
            // Match the ring's own scoring direction so the trajectory lights up
            // gold only when the shot will actually pass the way gravity pulls.
            const crossesPlane = h.gravityUp
              ? prevTy >= h.y - 12 && ty <= h.y + 12
              : prevTy <= h.y + 12 && ty >= h.y - 12;
            if (Math.abs(tx - h.x) <= h.radius * 0.88 && crossesPlane) {
              aimedAtHoop = true;
              h.aimHighlighted = true;
            }
          }
        }

        const dotColor = aimedAtHoop ? 0xfacc15 : bandColor;
        bandColor = dotColor;
        pts.forEach((pt, i) => {
          const alpha = Math.max(0.14, 1 - i / this.trajectoryLength);
          const dotR = Math.max(2.8, (aimedAtHoop ? 7.2 : 6.2) - i * 0.14);
          this.trajectoryGfx.fillStyle(dotColor, alpha * 0.48);
          this.trajectoryGfx.fillCircle(pt.x, pt.y, dotR * 1.8);
          this.trajectoryGfx.fillStyle(0xffffff, alpha);
          this.trajectoryGfx.fillCircle(pt.x, pt.y, dotR);
        });
      }

      this.bandBackGfx.lineStyle(width, bandColor, 0.9);
      this.bandBackGfx.lineBetween(anchorBack.x, anchorBack.y, px, py);
      this.bandFrontGfx.lineStyle(width, 0xffffff, 0.65);
      this.bandFrontGfx.lineBetween(anchorFront.x, anchorFront.y, px, py);
    } else {
      this.bandBackGfx.lineStyle(3, defaultBandColor, 0.4);
      this.bandBackGfx.lineBetween(anchorBack.x, anchorBack.y, anchorFront.x, anchorFront.y);
    }
  }

  /**
   * PROJECT CHAOS win condition. The level's rotating objective is the primary
   * goal, but a full enemy wipe always counts as a win too — so no objective can
   * ever make a level impossible to finish.
   */
  private isObjectiveMet(): boolean {
    // PROJECT CHAOS HARD RULE — nothing counts as cleared until the player has
    // actually fired. Hazards, machinery or structural settling at level start
    // must never complete an objective for the player.
    if (this.shotsFired === 0) return false;
    // MANDATORY BASKET GATE — the arena ring must be threaded before ANY clear
    // counts. A level can never be passed without a swish through the basket,
    // no matter how many enemies are wiped or how much is demolished.
    if (this.hoops.length > 0 && this.swishCount === 0) return false;
    // BOSS RUSH: the chain is only cleared once every boss has fallen.
    if (this.modeRules?.bossRush) return this.bossRushRemaining <= 0;
    // PROTECT: a destroyed friendly core is never a win, even if the arena is clear.
    if (this.objective.kind === 'protect' && this.core?.destroyed) return false;
    // Objectives that can be satisfied by simply wiping the defenders out fall back
    // to that wipe so a level can never soft-lock. Objectives with their OWN hard
    // condition (survive / rescue / portal / generator / protect) must meet it.
    const wipeWins =
      this.objective.kind === 'eliminate' ||
      this.objective.kind === 'boss' ||
      this.objective.kind === 'demolish' ||
      this.objective.kind === 'crystals';
    if (wipeWins && this.enemiesTotal > 0 && this.enemies.every((e) => e.defeated)) return true;
    switch (this.objective.kind) {
      case 'boss': {
        return !this.enemies.some((e) => e.type === 'boss' && !e.defeated);
      }
      case 'demolish': {
        const pct = this.objective.demolishPct ?? 60;
        return this.blocksTotal > 0 && (this.blocksDestroyed / this.blocksTotal) * 100 >= pct;
      }
      case 'crystals':
        return this.crystals.length > 0 && this.crystals.every((c) => c.collected);
      case 'generator':
        // §5 — every power node must be shut down.
        return this.generators.length > 0 && this.generators.every((g) => g.destroyed);
      case 'portal':
        // §5 — the exit portal must be charged by a projectile strike.
        return Boolean(this.exitPortal?.activated);
      case 'rescue':
        // §5 — the captive ally must be freed from its cage.
        return Boolean(this.ally?.freed);
      case 'protect':
        // §5 — keep the core alive and, when the level sets a window, hold out.
        if (!this.core || this.core.destroyed) return false;
        if (this.level?.surviveSeconds) return this.surviveTimer >= this.level.surviveSeconds;
        return this.enemiesTotal === 0 || this.enemies.every((e) => e.defeated);
      case 'survive':
        return this.surviveTimer >= (this.level?.surviveSeconds ?? 60);
      default:
        return false;
    }
  }

  private objectiveProgress(): number {
    switch (this.objective.kind) {
      case 'boss': {
        const boss = this.enemies.find((e) => e.type === 'boss' && !e.defeated);
        if (!boss) return this.modeRules?.bossRush && this.bossRushRemaining > 0 ? 0.5 : 0;
        return Phaser.Math.Clamp(1 - Math.max(0, boss.hp) / Math.max(1, boss.maxHp), 0, 1);
      }
      case 'demolish':
        return this.blocksTotal > 0 ? Phaser.Math.Clamp(this.blocksDestroyed / this.blocksTotal, 0, 1) : 1;
      case 'crystals':
        return this.crystals.length > 0 ? Phaser.Math.Clamp(this.bonusCollected / this.crystals.length, 0, 1) : 1;
      case 'generator': {
        if (this.generators.length === 0) return 1;
        return Phaser.Math.Clamp(this.generators.filter((g) => g.destroyed).length / this.generators.length, 0, 1);
      }
      case 'portal':
        return this.exitPortal?.activated ? 1 : 0;
      case 'rescue':
        return this.ally?.freed ? 1 : 0;
      case 'protect':
        if (!this.core || this.core.destroyed) return 0;
        if (this.level?.surviveSeconds) return Phaser.Math.Clamp(this.surviveTimer / this.level.surviveSeconds, 0, 1);
        return this.enemiesTotal > 0
          ? Phaser.Math.Clamp(1 - this.enemies.filter((e) => !e.defeated).length / this.enemiesTotal, 0, 1)
          : 1;
      case 'survive':
        return Phaser.Math.Clamp(this.surviveTimer / (this.level?.surviveSeconds ?? 60), 0, 1);
      default:
        return this.enemiesTotal > 0
          ? Phaser.Math.Clamp(1 - this.enemies.filter((e) => !e.defeated).length / this.enemiesTotal, 0, 1)
          : 1;
    }
  }

  /**
   * PROJECT CHAOS ENVIRONMENTAL EVENTS — tick this world's signature hazard
   * scheduler, decay any transient modifiers and advance falling meteorites.
   */
  private updateEnvironmentalEvents(dt: number) {
    // Gravity surge expires back to the arena's baseline gravity.
    if (this.gravitySurgeTimer > 0) {
      this.gravitySurgeTimer -= dt;
      if (this.gravitySurgeTimer <= 0) this.matter.world.setGravity(0, this.baseGravityY);
    }
    // Crosswind gust bleeds off smoothly.
    if (this.gustTimer > 0) {
      this.gustTimer -= dt;
      this.gustForce *= Math.max(0, 1 - dt * 0.7);
      if (this.gustTimer <= 0) this.gustForce = 0;
    }

    // Falling meteorites — ballistic bodies that detonate the moment they land.
    for (let i = this.envMeteors.length - 1; i >= 0; i--) {
      const m = this.envMeteors[i];
      m.vy += 1500 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.sprite.setPosition(m.x, m.y);
      m.sprite.setRotation(m.sprite.rotation + dt * 6);
      m.glow.setPosition(m.x, m.y);

      const hit =
        m.y >= GROUND_Y - 24 ||
        this.blocks.some(
          (b) =>
            !b.destroyed &&
            Phaser.Math.Distance.Between(m.x, m.y, b.body.position.x, b.body.position.y) <=
              m.radius + Math.max(b.w, b.h) * 0.5
        ) ||
        this.enemies.some(
          (e) =>
            !e.defeated &&
            Phaser.Math.Distance.Between(m.x, m.y, e.body.position.x, e.body.position.y) <= m.radius + e.radius
        );

      if (hit) {
        this.detonateExplosion(m.x, m.y, 220, 150, '#fb923c');
        m.sprite.destroy();
        m.glow.destroy();
        this.envMeteors.splice(i, 1);
      }
    }

    const evt = this.envEvents?.update(dt, this.shotsFired > 0 && !this.ended);
    if (evt) this.applyEnvEvent(evt);
  }

  /** Apply a scheduled environmental event with real physics + a named call-out. */
  private applyEnvEvent(def: EnvEventDef) {
    this.fireEvent(def.label, def.color, 0.32);

    switch (def.kind) {
      case 'windGust': {
        this.gustTimer = 3.4;
        const mag = 0.16 + this.rampNorm * 0.1;
        this.gustForce = (Math.random() < 0.5 ? -1 : 1) * mag;
        this.vfx.shake(0.006, 340);
        break;
      }
      case 'gravitySurge': {
        soundEngine.playMechSlam();
        this.gravitySurgeTimer = 3.0;
        this.matter.world.setGravity(0, this.baseGravityY * 1.85);
        this.vfx.shake(0.008, 300);
        break;
      }
      case 'magneticPulse': {
        soundEngine.playElectric();
        // Drag conductive structure + defenders toward a focal point.
        const alive = this.enemies.filter((e) => !e.defeated);
        const cx = alive.length
          ? alive.reduce((s, e) => s + e.body.position.x, 0) / alive.length
          : WORLD_WIDTH * 0.6;
        const cy = 360;
        const pull = 0.00016;
        for (const b of this.blocks) {
          if (b.destroyed || b.isStatic || !isConductive(b.material)) continue;
          MatterBody.applyForce(b.body, b.body.position, {
            x: (cx - b.body.position.x) * pull * b.body.mass,
            y: (cy - b.body.position.y) * pull * b.body.mass,
          });
        }
        for (const e of alive) {
          if (e.body.isStatic) continue;
          MatterBody.applyForce(e.body, e.body.position, {
            x: (cx - e.body.position.x) * pull * 0.8 * e.body.mass,
            y: (cy - e.body.position.y) * pull * 0.8 * e.body.mass,
          });
        }
        this.vfx.shockwave(cx, cy, 340, 0xf472b6, 460);
        break;
      }
      case 'ionStorm': {
        soundEngine.playElectric();
        const alive = this.enemies.filter((e) => !e.defeated);
        const strikes = Math.min(alive.length, 1 + Math.floor(this.rampNorm * 3));
        for (let i = 0; i < strikes; i++) {
          const e = alive[Math.floor(Math.random() * alive.length)];
          if (!e || e.defeated) continue;
          this.vfx.lightningArc(e.body.position.x, 0, e.body.position.x, e.body.position.y, 0x22d3ee);
          this.damageEnemyEnv(e, 46 + this.rampNorm * 40);
        }
        this.vfx.shake(0.007, 280);
        break;
      }
      case 'meteor': {
        soundEngine.playExplosion(0.9);
        this.spawnEnvMeteor();
        break;
      }
    }
  }

  /** Launch a single meteorite from the sky toward the defenders' side. */
  private spawnEnvMeteor() {
    const x = WORLD_WIDTH * 0.5 + (Math.random() - 0.5) * WORLD_WIDTH * 0.5;
    const y = -40;
    const targetX = 500 + Math.random() * (WORLD_WIDTH - 900);
    const sprite = this.add.image(x, y, 'fx_glow').setTint(0xfb923c).setScale(1.1).setDepth(28);
    const glow = this.add
      .image(x, y, 'fx_glow')
      .setTint(0xf97316)
      .setScale(2.4)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(27);
    this.envMeteors.push({ x, y, vx: (targetX - x) * 0.0016, vy: 180, radius: 22, sprite, glow });
  }

  /**
   * PROJECT CHAOS ARCADE MODE RULES — the physics layer reads the mode's rules
   * every frame and drives countdowns, reinforcement waves and endless
   * escalation. The arena itself is generated by `buildModeLevel`.
   */
  private updateModeRules(dt: number) {
    if (this.ended || !this.modeRules) return;
    const rules = this.modeRules;

    // Timed modes: run the clock down and fail when it expires (unless no-fail).
    if (rules.timeLimit && rules.timeLimit > 0) {
      this.modeTimer = Math.max(0, this.modeTimer - dt);
      if (this.modeTimer <= 0 && !rules.noFail) {
        this.fireEvent('TIME EXPIRED', '#f43f5e', 0.6);
        this.finishLevel(false);
        return;
      }
    }

    // Wave modes: reinforce on an interval while respecting the simultaneous cap.
    const waves = rules.waves;
    if (waves && waves.interval > 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.waveTimer = waves.interval;
        this.spawnModeWave(waves);
      }
    }
  }

  /** Spawn one reinforcement wave from a mode's pool, honouring the alive cap. */
  private spawnModeWave(waves: NonNullable<ModeRules['waves']>) {
    const alive = this.enemies.reduce((n, e) => n + (e.defeated ? 0 : 1), 0);
    const room = Math.max(0, waves.maxAlive - alive);
    if (room <= 0) return;

    this.modeWave++;
    // ENDLESS ESCALATION: each wave makes subsequent arrivals tougher.
    if (waves.hpScalePerWave) this.enemyHpScale *= 1 + waves.hpScalePerWave;

    const count = Math.min(room, 2 + Math.floor(this.modeWave / 2));
    for (let i = 0; i < count; i++) {
      const type = waves.pool[Math.floor(Math.random() * waves.pool.length)];
      const spec = ENEMIES[type];
      const x = Phaser.Math.Clamp(WORLD_WIDTH - 120 - Math.random() * 520, 680, WORLD_WIDTH - 60);
      const y = Phaser.Math.Clamp(GROUND_Y - spec.radius - 20 - Math.random() * 240, 90, GROUND_Y - spec.radius - 20);
      this.spawnEnemy({ x, y, type, scale: 0.92 });
      this.vfx.hitFlash(x, y, 0x34d399, 26);
    }
    this.enemiesTotal = this.enemies.length;
    this.fireEvent(`WAVE ${this.modeWave}`, '#34d399', 0.25);
    this.emitHudSnapshot(true);
  }

  /** Boss Rush: summon the next tyrant in the chain where the last one fell. */
  private summonNextBoss() {
    if (this.ended || !this.level) return;
    const arch = bossArchetypeFor(this.level.worldId);
    const summonIdx = 4 - this.bossRushRemaining + 1; // 2..4 within the chain
    const x = WORLD_WIDTH - 420;
    const y = GROUND_Y - 190;
    const hpOverride = 900 * (1 + (summonIdx - 1) * 0.55);
    this.spawnEnemy({
      x,
      y,
      type: 'boss',
      scale: 1.04,
      hpOverride,
      bossName: `${arch.name} ${'I'.repeat(summonIdx)}`,
    });
    const bossEntity = this.enemies[this.enemies.length - 1];
    this.enemiesTotal = this.enemies.length;
    this.bossController = new BossController(arch, bossEntity.maxHp);
    if (!this.bossArmorGfx) this.bossArmorGfx = this.add.graphics().setDepth(24);
    this.playBossIntro(bossEntity);
  }

  private checkMatchState(dt: number) {
    if (this.ended || !this.level) return;

    // §5 PROTECT — losing the friendly core fails the mission outright.
    if (this.objective.kind === 'protect' && this.core?.destroyed) {
      this.finishLevel(false);
      return;
    }

    if (this.isObjectiveMet()) {
      this.settleTimer += dt;
      if (this.settleTimer >= 1.15) {
        this.finishLevel(true);
      }
      return;
    }

    // Load next projectile after previous retires
    if (this.waitingForNextShot) {
      this.settleTimer += dt;
      if (this.settleTimer >= 0.85) {
        if (this.queue.length > 0) {
          this.loadNextProjectile();
        } else {
          // Wait briefly for remaining chain reactions/black holes to settle
          if (this.blackHoles.length === 0 && this.settleTimer >= 2.2) {
            // NO-FAIL SANDBOX (Destruction Lab) never ends on a loss, and SURVIVE
            // modes keep running on empty ammo — you only lose by being destroyed.
            if (!this.modeRules?.noFail && this.objective.kind !== 'survive') this.finishLevel(false);
          }
        }
      }
    }
  }

  private finishLevel(won: boolean) {
    if (this.ended || !this.level) return;
    this.ended = true;
    this.launcherDisruptTimer = 0;
    this.abilityJamTimer = 0;
    this.clearEnemyEffects();
    this.vfx?.clearAll();

    const projLeft = this.queue.length + (this.activeProj && !this.activeProj.launched ? 1 : 0);
    const projectilesLeftBonus = won ? projLeft * 10000 : 0;
    // ARCADE SCORE: a mode's multiplier is applied to the whole run, so arcade
    // clears bank far more than the equivalent campaign arena.
    const scoreMult = this.modeRules?.scoreMultiplier ?? 1;
    const finalScore = Math.round((this.score + projectilesLeftBonus) * scoreMult);
    const stars = won ? calculateStars(finalScore, this.level.starThresholds) : 0;
    const destructionPct = this.blocksTotal > 0 ? Math.min(100, Math.round((this.blocksDestroyed / this.blocksTotal) * 100)) : 100;
    const accuracy = this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0;
    const bonusObjectiveMet = won && (this.bonusCollected > 0 || destructionPct >= 75 || this.level.isBossLevel === true || this.objective.kind !== 'eliminate');

    audioManager.cue(won ? 'victory' : 'defeat');

    // §13 — a victory / defeat camera moment. Aiming is over, so a cinematic
    // push-in (win) or a jarring shake-and-punch (loss) reads without risk.
    const endCam = this.cameras.main;
    this.tweens.killTweensOf(endCam);
    if (won) {
      this.tweens.add({ targets: endCam, zoom: this.targetZoom * 0.9, duration: 1100, ease: 'Sine.easeInOut' });
    } else {
      endCam.shake(460, 0.014);
      this.tweens.add({ targets: endCam, zoom: this.targetZoom * 1.1, duration: 650, ease: 'Cubic.easeOut' });
    }

    // PROJECT CHAOS — celebratory named events on a flawless clear.
    if (won) {
      if (this.shotsFired === 1) this.fireEvent('ONE-SHOT CLEAR!', '#a7f3d0', 0);
      else if (destructionPct >= 90) this.fireEvent('TOTAL DEMOLITION!', '#fbbf24', 0);
      else if (this.queue.length === 0 && this.shotsFired === this.level.projectiles.length)
        this.fireEvent('NO AMMO WASTED!', '#a7f3d0', 0);
    }

    gameBridge.emitResult({
      levelId: this.level.id,
      won,
      score: finalScore,
      stars,
      accuracy,
      destructionPct,
      projectilesUsed: this.shotsFired,
      projectilesTotal: this.level.projectiles.length,
      projectilesLeftBonus,
      bonusObjectiveMet,
      bonusCollected: this.bonusCollected,
      bonusTotal: this.crystals.length,
      isNewBest: false,
      maxCombo: this.maxCombo,
      enemiesDefeated: this.enemiesDefeated,
      enemiesTotal: this.enemiesTotal,
      chaosScore: this.chaosScore,
      isDaily: this.level.isDaily,
      isArcade: this.level.id >= 90000,
      projectileTypes: [...this.usedProjectileTypes],
      objectiveKind: this.objective.kind,
      demolishPct: this.objective.demolishPct,
      swishCount: this.swishCount,
    });
  }

  private emitHudSnapshot(force: boolean) {
    void force;
    if (!this.level) return;
    const worldCfg = WORLDS[this.level.worldId];
    const boss = this.enemies.find((e) => e.type === 'boss' && !e.defeated);
    const remainingList: ProjectileType[] = [];
    if (this.activeProj && !this.activeProj.launched) remainingList.push(this.activeProj.type);
    remainingList.push(...this.queue);

    const snap: GameHudSnapshot = {
      levelId: this.level.id,
      levelCode: this.level.code,
      levelName: this.level.name,
      worldId: this.level.worldId,
      worldName: worldCfg.name,
      worldColor: worldCfg.themeColor,
      score: this.score,
      enemiesTotal: this.enemiesTotal,
      enemiesRemaining: this.enemies.filter((e) => !e.defeated).length,
      blocksTotal: this.blocksTotal,
      blocksDestroyed: this.blocksDestroyed,
      projectilesRemaining: remainingList,
      activeProjectile: this.activeProj && this.activeProj.launched && !this.activeProj.removed ? this.activeProj.type : null,
      abilityReady: Boolean(this.activeProj && this.activeProj.launched && !this.activeProj.abilityUsed && !this.activeProj.removed) && this.abilityJamTimer <= 0,
      comboCount: this.comboCount,
      bonusCollected: this.bonusCollected,
      bonusTotal: this.crystals.length,
      starThresholds: this.level.starThresholds,
      currentStars: this.score >= this.level.starThresholds[2] ? 3 : this.score >= this.level.starThresholds[1] ? 2 : 1,
      isBossLevel: Boolean(this.level.isBossLevel),
      bossName: boss?.bossName,
      bossHp: boss && !boss.defeated ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss?.maxHp ?? 0,
      bossPhase: boss?.bossStage ?? 1,
      bossPhaseCount: this.bossController?.phaseCount ?? 1,
      bossPhaseName: this.bossController?.phaseName,
      bossArmor: this.bossController?.armorRatio ?? 0,
      bossVulnerable: this.bossController?.vulnerable ?? false,
      bossWeakness: this.bossController ? PROJECTILES[this.bossController.archetype.weakness].shortName : undefined,
      paused: this.paused,
      zoom: this.targetZoom,
      tip: this.level.tip,
      bonusObjective: this.level.bonusObjective,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      swishCount: this.swishCount,
      swishStreak: this.swishStreak,
      onFire: this.onFire,
      bankShots: this.bankShots,
      hoopScoreMultiplier: this.hoopScoreMultiplier,
      difficulty: this.level.difficulty,
      ringCount: this.hoops.length,
      basketCleared: this.hoops.length === 0 || this.swishCount > 0,
      windForce: this.windForce,
      levelPowerScale: Number(this.levelPowerScale.toFixed(2)),
      playerHp: Math.max(0, Math.round(this.playerHp)),
      playerMaxHp: this.playerMaxHp,
      objectiveKind: this.objective.kind,
      objectiveLabel: this.objective.label,
      objectiveProgress: this.objectiveProgress(),
      objectiveComplete: this.isObjectiveMet(),
      chaosScore: this.chaosScore,
      chaosLabel: this.chaosLabel,
      activeBirdStage: this.activeProj ? this.stageOf(this.activeProj.type) : 1,
      activeBirdEnergy: this.activeProj && !this.activeProj.removed ? Math.max(0, Math.round(this.activeProj.hp)) : 0,
      activeBirdMaxEnergy: this.activeProj && !this.activeProj.removed ? Math.round(this.activeProj.maxHp) : 0,
      activeBirdType: this.activeProj && !this.activeProj.removed ? this.activeProj.type : null,
      enemyTactic: this.enemyTactic,
      modeLabel:
        this.level.mode && this.level.mode !== 'campaign' && this.level.mode !== 'daily'
          ? gameModeDef(this.level.mode).name
          : undefined,
      modeTimer: this.modeRules?.timeLimit ? Math.max(0, Math.ceil(this.modeTimer)) : undefined,
      modeWave: this.modeRules?.waves ? this.modeWave : undefined,
      levelIdentity: this.identity
        ? {
            code: this.identity.code,
            title: this.identity.title,
            primary: this.identity.primary,
            secondary: this.identity.secondary,
            visual: this.identity.visual,
          }
        : undefined,
    };

    gameBridge.emitHud(snap);
  }

  private updateLauncherMovement(dt: number) {
    this.launcherBobPhase += dt * 2.4;
    const moveSpeed = 210;
    if (this.keys) {
      if (this.keys.up.isDown || this.keys.w.isDown) {
        this.launcherBaseY -= moveSpeed * dt;
      } else if (this.keys.down.isDown || this.keys.s.isDown) {
        this.launcherBaseY += moveSpeed * dt;
      }
    }
    this.launcherBaseY = Phaser.Math.Clamp(this.launcherBaseY, GROUND_Y - 295, LAUNCHER_Y + 30);
    // Subtle alive hover oscillation
    this.launcherY = this.launcherBaseY + Math.sin(this.launcherBobPhase) * 6;

    const leftActive = this.activeSide === 'left';

    // ENERGY CANNON charge + recoil. Drag distance feeds the barrel core; a launch
    // kicks the barrel back and the offset springs home.
    const charging = this.isDraggingAim && !!this.activeProj && !this.activeProj.launched;
    const targetCharge = charging ? Phaser.Math.Clamp(this.dragVector.length() / MAX_DRAG_DISTANCE, 0, 1) : 0;
    this.launcherCharge += (targetCharge - this.launcherCharge) * Math.min(1, dt * 12);
    this.launcherRecoil += (0 - this.launcherRecoil) * Math.min(1, dt * 7);
    const recoilDir = leftActive ? -1 : 1;
    const recoilX = recoilDir * this.launcherRecoil * 16;
    const charge = this.launcherCharge;

    // Both emitters render at all times; only the active one is powered up.
    this.launcherSprite.setPosition(LAUNCHER_X + (leftActive ? recoilX : 0), this.launcherY + 60);
    this.launcherGlow.setPosition(LAUNCHER_X + (leftActive ? recoilX : 0), this.launcherY + 62);
    this.emitterRSprite.setPosition(this.emitterRX + (leftActive ? 0 : recoilX), this.launcherY + 60);
    this.emitterRGlow.setPosition(this.emitterRX + (leftActive ? 0 : recoilX), this.launcherY + 62);
    this.launcherSprite.setAlpha(leftActive ? 1 : 0.34);
    this.launcherGlow.setAlpha(leftActive ? 0.32 : 0.09);
    this.emitterRSprite.setAlpha(leftActive ? 0.34 : 1);
    this.emitterRGlow.setAlpha(leftActive ? 0.09 : 0.32);

    // Charging core pulses and swells with stored energy; dims when the level is disrupted.
    const corePulse = 1 + Math.sin(this.timeElapsed * 9) * 0.08 * charge;
    const coreScale = (0.85 + charge * 1.7 + this.launcherRecoil * 1.2) * corePulse;
    this.launcherCore.setPosition(this.launcherX + recoilX, this.launcherY + 2);
    this.launcherCore.setScale(coreScale);
    this.launcherCore.setAlpha(this.launcherDisruptTimer > 0 ? 0.12 : 0.34 + charge * 0.55 + this.launcherRecoil * 0.3);

    // Draw sleek vertical hover-rail tracks; the active side glows brighter
    const rg = this.launcherRailGfx;
    rg.clear();
    const glowCol = this.onFire ? 0xf97316 : Phaser.Display.Color.HexStringToColor(WORLDS[this.level!.worldId].themeColor).color;
    rg.lineStyle(6, 0x1e293b, 0.9);
    rg.lineBetween(LAUNCHER_X, GROUND_Y, LAUNCHER_X, GROUND_Y - 300);
    rg.lineBetween(this.emitterRX, GROUND_Y, this.emitterRX, GROUND_Y - 300);
    rg.lineStyle(2, glowCol, (leftActive ? 0.7 : 0.16) + charge * 0.3);
    rg.lineBetween(LAUNCHER_X, GROUND_Y, LAUNCHER_X, GROUND_Y - 300);
    rg.lineStyle(2, glowCol, (leftActive ? 0.16 : 0.7) + charge * 0.3);
    rg.lineBetween(this.emitterRX, GROUND_Y, this.emitterRX, GROUND_Y - 300);
    // Glowing thruster flame under the ACTIVE emitter base — flares on charge and recoil.
    const flameH = 14 + Math.sin(this.timeElapsed * 28) * 5 + charge * 22 + this.launcherRecoil * 26;
    rg.fillStyle(glowCol, 0.72 + charge * 0.2);
    rg.fillTriangle(this.launcherX + recoilX - 24, this.launcherY + 126, this.launcherX + recoilX + 24, this.launcherY + 126, this.launcherX + recoilX, this.launcherY + 126 + flameH);

    // Sync loaded unlaunched projectile if not dragging
    if (this.activeProj && !this.activeProj.launched && !this.isDraggingAim) {
      MatterBody.setPosition(this.activeProj.body, { x: this.launcherX, y: this.launcherY });
      this.activeProj.sprite.setPosition(this.launcherX, this.launcherY);
      this.activeProj.glow.setPosition(this.launcherX, this.launcherY);
    }
  }

  /**
   * DUAL-FRONT ASSAULT — hot-swap between the home (left) and mirror flank
   * (right) emitters. Attack the fortress from either side: the collapse that
   * used to happen on its own now needs YOUR shot, from whichever front you pick.
   */
  private setActiveSide(side: 'left' | 'right') {
    if (this.ended || this.paused || this.isDraggingAim || side === this.activeSide) return;
    // Reposition only between shots, never mid-flight.
    if (this.activeProj && this.activeProj.launched) return;

    this.activeSide = side;
    this.launcherX = side === 'left' ? LAUNCHER_X : this.emitterRX;
    this.isPanning = false;
    this.dragVector.set(0, 0);
    this.trajectoryGfx.clear();

    if (this.activeProj && !this.activeProj.launched) {
      MatterBody.setPosition(this.activeProj.body, { x: this.launcherX, y: this.launcherY });
      this.activeProj.sprite.setPosition(this.launcherX, this.launcherY);
      this.activeProj.glow.setPosition(this.launcherX, this.launcherY);
    }

    // Frame the newly powered emitter
    const cam = this.cameras.main;
    const view = cam.width / cam.zoom;
    const maxScroll = Math.max(0, WORLD_WIDTH - view);
    this.tweens.add({
      targets: cam,
      scrollX: Phaser.Math.Clamp(this.launcherX - view / 2, 0, maxScroll),
      duration: 360,
      ease: 'Cubic.easeOut',
    });

    this.vfx.hitFlash(this.launcherX, this.launcherY, 0x67e8f9, 40);
    this.vfx.floatingText(this.launcherX, this.launcherY - 74, side === 'right' ? 'FLANK EMITTER ONLINE!' : 'HOME EMITTER ONLINE!', '#67e8f9', 20);
    soundEngine.playStretch(0.5);
  }

  private updateArenaActionProps(dt: number) {
    // 1. Update Horizontal Obstacle Rings (gliding left-to-right across the arena)
    for (const h of this.hoops) {
      const t = this.timeElapsed * h.moveSpeed + h.phase;
      h.x = h.baseX + Math.sin(t) * h.moveAmpX;
      h.y = h.baseY + Math.sin(t * 2) * h.moveAmpY;
      if (h.scoredCooldown > 0) h.scoredCooldown -= dt;
      if (h.flashTimer > 0) h.flashTimer -= dt;
      h.netRipple = Math.max(0, h.netRipple - dt * 2.2);

      MatterBody.setPosition(h.leftRim, { x: h.x - h.radius, y: h.y });
      MatterBody.setPosition(h.rightRim, { x: h.x + h.radius, y: h.y });
      if (h.leftWing) {
        MatterBody.setPosition(h.leftWing, { x: h.x - h.radius - h.wingWidth / 2 - 4, y: h.y });
      }
      if (h.rightWing) {
        MatterBody.setPosition(h.rightWing, { x: h.x + h.radius + h.wingWidth / 2 + 4, y: h.y });
      }

      this.drawEnergyHoop(h);
    }

    // 1b. Update Alley-Oop Lock-On Reticle over locked enemy!
    this.lockReticleGfx.clear();
    if (this.lockedEnemy && !this.lockedEnemy.defeated && this.activeProj && !this.activeProj.removed) {
      const lx = this.lockedEnemy.body.position.x;
      const ly = this.lockedEnemy.body.position.y;
      const rr = this.lockedEnemy.radius + 6 + Math.sin(this.timeElapsed * 12) * 2;
      this.lockReticleGfx.lineStyle(1.6, 0xfacc15, 0.82);
      this.lockReticleGfx.strokeCircle(lx, ly, rr);
      this.lockReticleGfx.lineBetween(lx - rr - 4, ly, lx - rr + 3, ly);
      this.lockReticleGfx.lineBetween(lx + rr - 3, ly, lx + rr + 4, ly);
      this.lockReticleGfx.lineBetween(lx, ly - rr - 4, lx, ly - rr + 3);
      this.lockReticleGfx.lineBetween(lx, ly + rr - 3, lx, ly + rr + 4);
    } else {
      this.lockedEnemy = null;
    }

    // 2. Update Bounce Pads
    for (const bp of this.bouncePads) {
      bp.x = bp.baseX + Math.sin(this.timeElapsed * bp.moveSpeed + bp.phase) * bp.moveAmpX;
      bp.bounceAnim = Math.max(0, bp.bounceAnim - dt * 4.5);
      if (bp.cooldown > 0) bp.cooldown -= dt;
      this.drawBouncePad(bp);
    }

    // 3. Update Boost Speed Rings
    for (const br of this.boostRings) {
      br.y = br.baseY + Math.sin(this.timeElapsed * br.moveSpeed + br.phase) * br.moveAmpY;
      br.angle += dt * 2.4;
      if (br.cooldown > 0) br.cooldown -= dt;
      this.drawBoostRing(br);
    }
  }

  private drawEnergyHoop(h: EnergyHoopEntity) {
    const bg = h.backGfx;
    const fg = h.gfx;
    bg.clear();
    fg.clear();

    const isHot = h.flashTimer > 0;
    const isLockedAim = h.aimHighlighted;
    const primary = isHot ? 0xffffff : isLockedAim ? 0x34d399 : h.isBonus ? 0xfacc15 : 0xff5722;
    const secondary = isHot ? 0xfef08a : isLockedAim ? 0xfef08a : h.isBonus ? 0xfef08a : 0x00f0ff;
    const ry = 18; // vertical perspective radius for a flat horizontal 3D ring

    // ----- PASS 0: SOLID HORIZONTAL DEFLECTOR WINGS & ANTI-GRAV THRUSTERS -----
    if (h.wingWidth > 0) {
      for (const side of [-1, 1]) {
        const wx = side === -1 ? h.x - h.radius - h.wingWidth - 4 : h.x + h.radius + 4;
        bg.fillStyle(0x1e293b, 0.96);
        bg.fillRoundedRect(wx, h.y - 8, h.wingWidth, 16, 4);
        bg.lineStyle(2.5, 0xf43f5e, 0.92);
        bg.strokeRoundedRect(wx, h.y - 8, h.wingWidth, 16, 4);
        // Glowing hazard stripe beam across deflector barrier
        bg.fillStyle(0xf43f5e, 0.85);
        bg.fillRect(wx + 4, h.y - 2, h.wingWidth - 8, 4);
        // Hover thruster pod flame underneath outer wing tip
        const tx = side === -1 ? wx + 8 : wx + h.wingWidth - 8;
        const fl = 9 + Math.sin(this.timeElapsed * 24 + h.phase) * 4;
        bg.fillStyle(0x38bdf8, 0.8);
        bg.fillTriangle(tx - 6, h.y + 8, tx + 6, h.y + 8, tx, h.y + 8 + fl);
      }
    }

    // ----- PASS 1: BACK HALF OF HORIZONTAL RING (behind ball) -----
    bg.fillStyle(primary, isHot ? 0.28 : 0.11);
    bg.fillEllipse(h.x, h.y, h.radius * 2.04, ry * 2.05);

    // Back semicircular arc (top half of horizontal oval: π -> 2π)
    bg.lineStyle(9, primary, 0.72);
    bg.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI + (Math.PI * i) / 20;
      const px = h.x + Math.cos(a) * h.radius;
      const py = h.y + Math.sin(a) * ry;
      if (i === 0) bg.moveTo(px, py);
      else bg.lineTo(px, py);
    }
    bg.strokePath();

    // Inner bright rim guide on back half
    bg.lineStyle(2.5, secondary, 0.7);
    bg.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI + (Math.PI * i) / 20;
      const px = h.x + Math.cos(a) * (h.radius - 4);
      const py = h.y + Math.sin(a) * (ry - 3);
      if (i === 0) bg.moveTo(px, py);
      else bg.lineTo(px, py);
    }
    bg.strokePath();

    // ANIMATED ENERGY RIM — an energised bead continuously sweeps the back lip,
    // proving the ring is a live device rather than a static graphic.
    const backSweep = (this.timeElapsed * 0.9 + h.phase) % 1;
    const bsA = Math.PI + backSweep * Math.PI;
    const bsx = h.x + Math.cos(bsA) * h.radius;
    const bsy = h.y + Math.sin(bsA) * ry;
    bg.fillStyle(secondary, 0.34);
    bg.fillCircle(bsx, bsy, 8);
    bg.fillStyle(0xffffff, 0.8);
    bg.fillCircle(bsx, bsy, 3.2);

    // Back horizontal rail guide subtle track line showing patrol path
    if (h.moveAmpX > 0) {
      bg.lineStyle(2, secondary, 0.22);
      bg.lineBetween(h.baseX - h.moveAmpX - h.radius * 0.4, h.baseY, h.baseX + h.moveAmpX + h.radius * 0.4, h.baseY);
    }

    // Back net mesh strands (hanging straight down from back half)
    const netDepth = 48 + h.netRipple * 18;
    const sway = Math.sin(this.timeElapsed * 5.2 + h.phase) * 4 + Math.sin(this.timeElapsed * 24) * h.netRipple * 11;
    const botY = h.y + netDepth;
    bg.lineStyle(1.6, secondary, 0.42);
    for (let i = 1; i <= 5; i++) {
      const a = Math.PI + (Math.PI * i) / 6;
      const tx = h.x + Math.cos(a) * (h.radius - 3);
      const ty = h.y + Math.sin(a) * (ry - 2);
      const bx = h.x + Math.cos(a) * (h.radius * 0.6) + sway;
      bg.lineBetween(tx, ty, bx, botY);
    }

    // ----- PASS 2: FRONT HALF OF HORIZONTAL RING + FRONT NET (in front of ball) -----
    fg.lineStyle(2.1, secondary, 0.8);
    for (let i = 0; i <= 6; i++) {
      const a = (Math.PI * i) / 6;
      const tx = h.x + Math.cos(a) * (h.radius - 3);
      const ty = h.y + Math.sin(a) * (ry - 2);
      const bx = h.x + Math.cos(a) * (h.radius * 0.6) + sway;
      fg.lineBetween(tx, ty, bx, botY);
    }
    // Horizontal diamond net rings
    for (let r = 1; r <= 3; r++) {
      const rt = r / 4;
      const curY = Phaser.Math.Linear(h.y + 4, botY, rt);
      const curRx = Phaser.Math.Linear(h.radius - 3, h.radius * 0.6, rt);
      const curRy = Phaser.Math.Linear(ry - 2, ry * 0.55, rt);
      const curSway = sway * rt;
      fg.lineStyle(1.4, 0xffffff, 0.52);
      fg.beginPath();
      for (let s = 0; s <= 16; s++) {
        const a = (Math.PI * s) / 16;
        const px = h.x + curSway + Math.cos(a) * curRx;
        const py = curY + Math.sin(a) * curRy;
        if (s === 0) fg.moveTo(px, py);
        else fg.lineTo(px, py);
      }
      fg.strokePath();
    }

    // Bold front semicircular horizontal rim (0 -> π)
    fg.lineStyle(10, primary, 1);
    fg.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = (Math.PI * i) / 20;
      const px = h.x + Math.cos(a) * h.radius;
      const py = h.y + Math.sin(a) * ry;
      if (i === 0) fg.moveTo(px, py);
      else fg.lineTo(px, py);
    }
    fg.strokePath();

    // Crisp glowing white core highlight on front rim
    fg.lineStyle(3.2, 0xffffff, 0.9);
    fg.beginPath();
    for (let i = 1; i < 20; i++) {
      const a = (Math.PI * i) / 20;
      const px = h.x + Math.cos(a) * h.radius;
      const py = h.y + Math.sin(a) * ry - 2;
      if (i === 1) fg.moveTo(px, py);
      else fg.lineTo(px, py);
    }
    fg.strokePath();

    // Solid metallic left & right rim bumper caps matching Matter.js bodies
    for (const side of [-1, 1]) {
      const rx = h.x + side * h.radius;
      fg.fillStyle(0x0f172a, 1);
      fg.fillCircle(rx, h.y, 10);
      fg.fillStyle(0xffffff, 1);
      fg.fillCircle(rx, h.y, 5.5);
      fg.lineStyle(3, primary, 1);
      fg.strokeCircle(rx, h.y, 10);
    }

    // Directional drop-in cue — shows the side the shot must enter from: it
    // sits ABOVE the ring pointing down normally, and BELOW it pointing up on
    // reversed-gravity (REV-G) rings where the shot floats upward through it.
    const arrowPulse = Math.sin(this.timeElapsed * 5 + h.phase) * 5;
    fg.lineStyle(2.5, h.isBonus ? 0xfacc15 : secondary, 0.78);
    if (h.gravityUp) {
      const ay = h.y + 34 + arrowPulse;
      fg.lineBetween(h.x - 10, ay + 6, h.x, ay - 4);
      fg.lineBetween(h.x, ay - 4, h.x + 10, ay + 6);
    } else {
      const ay = h.y - 34 + arrowPulse;
      fg.lineBetween(h.x - 10, ay - 6, h.x, ay + 4);
      fg.lineBetween(h.x, ay + 4, h.x + 10, ay - 6);
    }

    // ANIMATED ENERGY RIM — mirror bead sweeping the FRONT lip, brighter when hot.
    const frontSweep = (this.timeElapsed * 1.35 + h.phase) % 1;
    const fsA = frontSweep * Math.PI;
    const fsx = h.x + Math.cos(fsA) * h.radius;
    const fsy = h.y + Math.sin(fsA) * ry;
    fg.fillStyle(isHot ? 0xfef08a : secondary, isHot ? 0.55 : 0.4);
    fg.fillCircle(fsx, fsy, 9);
    fg.fillStyle(0xffffff, 0.95);
    fg.fillCircle(fsx, fsy, 4);

    // COMBO STREAK pips above the rim — one lit puck per consecutive swish in
    // the current rally, so the multiplier reads at the basket, not just the HUD.
    if (this.swishStreak >= 2) {
      const n = Math.min(4, this.swishStreak);
      const pipY = h.y - 50 + Math.sin(this.timeElapsed * 6 + h.phase) * 2.5;
      const startX = h.x - ((n - 1) * 13) / 2;
      for (let i = 0; i < n; i++) {
        const px = startX + i * 13;
        const lit = i < this.hoopScoreMultiplier;
        fg.fillStyle(lit ? (this.onFire ? 0xf97316 : 0xfdba74) : 0x334155, 0.95);
        fg.fillCircle(px, pipY, lit ? 4.2 : 3.2);
        if (lit) {
          fg.fillStyle(0xffffff, 0.9);
          fg.fillCircle(px, pipY, 1.7);
        }
      }
    }
  }

  private drawBouncePad(bp: BouncePadEntity) {
    const g = bp.gfx;
    g.clear();
    const lift = bp.bounceAnim * 14;
    const hw = bp.w / 2;
    g.fillStyle(0x0f172a, 0.92);
    g.fillRoundedRect(bp.x - hw, bp.y - 6, bp.w, 16, 6);
    g.fillStyle(0x34d399, 0.95);
    g.fillRoundedRect(bp.x - hw + 6, bp.y - 10 - lift, bp.w - 12, 8, 4);
    // Animated upward chevron arrows
    const chevY = bp.y - 22 - lift - ((this.timeElapsed * 32) % 14);
    g.lineStyle(2.5, 0x67e8f9, 0.85);
    g.lineBetween(bp.x - 16, chevY + 8, bp.x, chevY);
    g.lineBetween(bp.x, chevY, bp.x + 16, chevY + 8);
  }

  private drawBoostRing(br: BoostRingEntity) {
    const g = br.gfx;
    g.clear();
    // Sleek horizontal floating speed ring
    g.fillStyle(0x00f0ff, 0.14);
    g.fillEllipse(br.x, br.y, br.radius * 2.15, br.radius * 0.85);
    g.lineStyle(5, 0x00f0ff, 0.9);
    g.strokeEllipse(br.x, br.y, br.radius * 2.0, br.radius * 0.72);
    g.lineStyle(2.5, 0xfef08a, 0.85);
    g.strokeEllipse(br.x, br.y, br.radius * 1.48, br.radius * 0.48);
    // Animated upward/forward chevron
    const cy = br.y + Math.sin(this.timeElapsed * 8) * 4;
    g.lineStyle(3, 0xffffff, 0.92);
    g.lineBetween(br.x - 11, cy + 5, br.x, cy - 6);
    g.lineBetween(br.x, cy - 6, br.x + 11, cy + 5);
  }

  private checkProjectileArenaInteractions(p: ProjectileEntity, x: number, y: number, dt: number) {
    void dt;
    // 1. HORIZONTAL OBSTACLE RING SWISH DETECTION — the shot must pass cleanly
    // through the opening ALONG THE DIRECTION OF GRAVITY AT THE RING. On REV-G
    // rings the net is entered from below, so a downward-only test would make
    // the mandatory basket gate impossible to clear.
    for (const h of this.hoops) {
      if (h.scoredCooldown > 0 || h.lastPassedByProj === p.projUid) continue;
      const inHorizOpening = inHoopOpening(x, h.x, h.radius);
      const droppedThrough = crossedHoopOpening(p.prevY, y, p.body.velocity.y, h.y, h.gravityUp);

      if (inHorizOpening && droppedThrough) {
        h.scoredCooldown = 0.45;
        h.lastPassedByProj = p.projUid;
        h.netRipple = 1.0;
        h.flashTimer = 0.42;

        this.swishCount++;
        this.swishStreak++;
        if (this.swishCount === 1) this.fireEvent('BASKET CLEARED — GATE OPEN!', '#6ee7b7', 0);
        if (p.touchedBackboard) this.bankShots++;
        this.hoopScoreMultiplier = Math.min(4, 1 + this.swishStreak);
        const justIgnited = !this.onFire && this.swishStreak >= 2;
        if (this.swishStreak >= 2) this.onFire = true;

        const isClean = !p.touchedRim && !p.touchedBackboard;
        const basePts = h.isBonus ? 8500 : isClean ? 6500 : p.touchedBackboard ? 7500 : 4500;
        const totalPts = basePts * Math.max(1, this.hoopScoreMultiplier - 1);
        this.score += totalPts;
        this.registerCombo();

        const label = p.touchedBackboard
          ? `BANK SWISH! +${totalPts}`
          : h.isBonus
          ? `GOLD DUNK! +${totalPts}`
          : isClean
          ? `PERFECT SWISH! +${totalPts}`
          : `SWISH! +${totalPts}`;

        soundEngine.playSwish(this.swishStreak);
        if (justIgnited) soundEngine.playOnFire();

        // Hitstop micro-punch + golden firework burst!
        this.hitstopTimer = 0.065;
        this.vfx.shockwave(h.x, h.y, h.isBonus ? 200 : 155, this.onFire ? 0xf97316 : 0xfacc15, 360);
        this.vfx.burstParticles(h.x, h.y, 0xfef08a, 24, 110, 390, 'fx_spark', 200);
        this.vfx.floatingText(h.x, h.y - 42, this.onFire ? `🔥 ${label}` : `🏀 ${label}`, this.onFire ? '#fdba74' : '#fef08a', 26);
        this.vfx.shake(0.011, 200);

        // Refund +1 Plasma Orb on a clean swish so great shooters keep their rally!
        if (isClean && this.queue.length < 4) {
          this.queue.push('plasma');
          this.renderQueueSprites();
          this.vfx.floatingText(LAUNCHER_X, this.launcherY - 56, '+1 BONUS ORB!', '#67e8f9', 20);
        }

        // SUPERCHARGE boost along the player's own shot trajectory (no auto-homing / auto-steering!)
        p.supercharged = true;
        p.sprite.setTint(0xfde047);
        this.vfx.shockwave(x, y, h.isBonus ? 175 : 135, 0x34d399, 320);
        this.vfx.burstParticles(x, y, 0x34d399, 16, 150, 330, 'fx_spark', 220);
        this.vfx.floatingText(x, y + 28, this.swishStreak >= 2 ? `SUPERCHARGED x${this.hoopScoreMultiplier}!` : 'SUPERCHARGED!', '#6ee7b7', 20);
        this.lockedEnemy = null;
        const curSpeed = Math.max(14, Math.hypot(p.body.velocity.x, p.body.velocity.y));
        const boostSpeed = Math.min(31, curSpeed * 1.38);
        const nx = p.body.velocity.x / Math.max(1, curSpeed);
        const ny = p.body.velocity.y / Math.max(1, curSpeed);
        MatterBody.setVelocity(p.body, { x: nx * boostSpeed, y: ny * boostSpeed });

        this.emitHudSnapshot(true);
      }
    }

    // 2. TURBO BOUNCE PAD launch!
    for (const bp of this.bouncePads) {
      if (bp.cooldown > 0) continue;
      if (Math.abs(x - bp.x) <= bp.w / 2 + 8 && y + p.radius >= bp.y - 14 && p.body.velocity.y >= -1) {
        bp.cooldown = 0.35;
        bp.bounceAnim = 1.0;
        MatterBody.setVelocity(p.body, { x: Math.max(11, p.body.velocity.x * 1.15), y: -21 });
        soundEngine.playBouncePad();
        this.vfx.shockwave(bp.x, bp.y - 8, 95, 0x34d399, 250);
        this.vfx.floatingText(bp.x, bp.y - 42, 'BOUNCE BOOST!', '#6ee7b7', 20);
        this.score += 1500;
      }
    }

    // 3. FLOATING SPEED RING whoosh!
    for (const br of this.boostRings) {
      if (br.cooldown > 0) continue;
      if (Math.hypot(x - br.x, y - br.y) <= br.radius + p.radius * 0.5) {
        br.cooldown = 0.55;
        const speed = Math.max(14, Math.hypot(p.body.velocity.x, p.body.velocity.y)) * 1.32;
        const ang = Math.atan2(p.body.velocity.y, p.body.velocity.x);
        MatterBody.setVelocity(p.body, { x: Math.cos(ang) * Math.min(30, speed), y: Math.sin(ang) * Math.min(30, speed) });
        p.supercharged = true;
        soundEngine.playBoostRing();
        this.vfx.shockwave(br.x, br.y, 110, 0x00f0ff, 260);
        this.vfx.floatingText(br.x, br.y - 36, 'TURBO +2500!', '#67e8f9', 22);
        this.score += 2500;
      }
    }
  }
}
