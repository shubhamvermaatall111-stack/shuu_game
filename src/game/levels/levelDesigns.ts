import type { EnemyType, ObjectiveKind, WorldId } from '../types';
import type { EnvEventKind } from '../systems/environmentalEvents';

/**
 * PROJECT CHAOS — UNIQUE LEVEL DESIGN SYSTEM (Spec §1 / §2 / §6)
 *
 * One hand-authored record per campaign level. Nothing here is "just a seed
 * change": every level declares a distinct STRUCTURE, ENEMY FORMATION, PRIMARY
 * MECHANIC, HAZARD SET, MACHINERY, OBJECTIVE, HOOP CONFIGURATION, AMMUNITION and
 * BRIEFING. The generators (LevelStructureBuilder, EnemyFormationController,
 * DynamicHazardController, MissionObjectiveController) read these records and
 * assemble a real arena, so the gameplay — not the background — is what changes.
 */

export type StructureLayout =
  | 'outpost'
  | 'glassSpire'
  | 'bastion'
  | 'pyramid'
  | 'ziggurat'
  | 'skyDeck'
  | 'reactor'
  | 'gatehouse'
  | 'domino'
  | 'citadel'
  | 'tripleRow'
  | 'verticalTower'
  | 'suspension'
  | 'circularFortress'
  | 'undergroundBunker'
  | 'labFloors'
  | 'floatingPlatforms'
  | 'rotatingFortress'
  | 'elevatorShaft'
  | 'mechGate'
  | 'pipeline'
  | 'spaceStation'
  | 'transportConvoy';

export type EnemyFormation =
  | 'basic'
  | 'protectedCommander'
  | 'artilleryLine'
  | 'hunterSquad'
  | 'repairNetwork'
  | 'flyingSwarm'
  | 'armouredFortress'
  | 'ambush'
  | 'mobileArmy'
  | 'bossEscort'
  | 'multiDirectional';

export type HoopMode = 'wide' | 'standard' | 'tiny' | 'high' | 'low' | 'static' | 'dual' | 'erratic';

export type HazardKind = 'movingPlatform' | 'rotatingHazard' | 'gravityWell' | 'magneticField' | 'portal' | 'lava';

export type MachineKind =
  | 'crusher'
  | 'conveyor'
  | 'generator'
  | 'laserGate'
  | 'fuelTank'
  | 'steamPipe'
  | 'hook'
  | 'elevator'
  | 'gear'
  | 'magnetRail'
  | 'bridge';

export interface LevelDesign {
  /** Display code, e.g. "3-2". */
  code: string;
  /** Level title shown in the briefing, e.g. "GLASS CATHEDRAL". */
  name: string;
  /** Unique battlefield geometry. */
  layout: StructureLayout;
  /** Unique defender formation + behaviour. */
  formation: EnemyFormation;
  /** Primary gameplay mechanic (one line). */
  primary: string;
  /** Secondary tactical challenge (one line). */
  secondary: string;
  /** Primary win condition. */
  objective: ObjectiveKind;
  /** Enemy composition (types only — positions come from the formation). */
  mix: EnemyType[];
  /** Hoop configuration — keeps the basket a real mechanic without repeating it. */
  hoop: HoopMode;
  /** Starting ammunition count. */
  ammo: number;
  /** Environmental hazards. */
  hazards: HazardKind[];
  /** Interactive machinery. */
  machines: MachineKind[];
  /** Override the world's signature environmental event table. */
  env?: EnvEventKind[];
  /** Gravity multiplier override (low-g / reverse-g arenas). */
  gravityMult?: number;
  /** Crosswind override (signed, px/s^2-ish). */
  wind?: number;
  /** Required destruction % for 'demolish' objectives. */
  demolishPct?: number;
  /** Seconds required for 'survive' objectives. */
  surviveSeconds?: number;
  /** Optional countdown for "destroy within a time limit" missions. */
  timeLimit?: number;
  /** Optional reinforcement waves (transport drops). */
  reinforce?: { interval: number; pool: EnemyType[]; maxAlive: number };
  /** Briefing — main danger. */
  danger: string;
  /** Briefing — enemy intelligence warning. */
  intel: string;
  /** Briefing — mission objective summary. */
  reward: string;
}

/** Compact authoring row: [name, layout, formation, objective, hoop, ammo, mix, primary, secondary, danger, hazards, machines, extra?] */
type Row = [
  string,
  StructureLayout,
  EnemyFormation,
  ObjectiveKind,
  HoopMode,
  number,
  EnemyType[],
  string,
  string,
  string,
  HazardKind[],
  MachineKind[],
  Partial<LevelDesign>?
];

const WORLD_1: Row[] = [
  ['FIRST CONTACT', 'outpost', 'basic', 'eliminate', 'wide', 5, ['robo', 'robo', 'iron'], 'Basic aiming & destruction', 'Learn the slingshot arc', 'Light patrol', [], []],
  ['GLASS CATHEDRAL', 'glassSpire', 'armouredFortress', 'demolish', 'standard', 5, ['robo', 'iron', 'robo'], 'Glass fragmentation', 'Chain-reactive collapses', 'Brittle vertigo', [], [], { demolishPct: 60 }],
  ['MOVING TARGETS', 'floatingPlatforms', 'mobileArmy', 'eliminate', 'standard', 5, ['robo', 'iron', 'drone'], 'Patrolling defenders', 'No fixed firing angle', 'Erratic movement', ['movingPlatform'], []],
  ['EXPLOSIVE FACTORY', 'pipeline', 'artilleryLine', 'demolish', 'standard', 5, ['robo', 'explosive', 'iron'], 'Chain explosions', 'Interlinked fuel tanks', 'Volatile caches', [], ['fuelTank', 'fuelTank'], { demolishPct: 55 }],
  ['THE DEFENDER', 'bastion', 'protectedCommander', 'eliminate', 'standard', 5, ['shield', 'robo', 'robo', 'iron'], 'Shield-breaking strategy', 'A commander guarded by shields', 'Plated commander', [], []],
  ['PISTON BRIDGE', 'suspension', 'armouredFortress', 'eliminate', 'static', 5, ['iron', 'robo', 'shield'], 'Timing the moving pistons', 'A collapsible span', 'Crushing pistons', [], ['crusher', 'bridge']],
  ['TURRET SIEGE', 'gatehouse', 'artilleryLine', 'eliminate', 'standard', 5, ['iron', 'iron', 'robo', 'explosive'], 'Active enemy artillery', 'Counter-battery fire', 'Layered turrets', [], ['generator']],
  ['COLLAPSING TOWER', 'verticalTower', 'repairNetwork', 'demolish', 'standard', 6, ['iron', 'robo', 'shield', 'robo'], 'Structural collapse', 'Engineers repair the tower', 'Interconnected spans', [], ['bridge'], { demolishPct: 65 }],
  ['REACTOR BREACH', 'reactor', 'multiDirectional', 'generator', 'standard', 6, ['iron', 'shield', 'robo', 'explosive'], 'Generator dependency', 'Cut the power grid', 'Shielded nodes', [], ['generator', 'generator']],
  ['NEON OVERLORD', 'citadel', 'bossEscort', 'boss', 'standard', 6, ['iron', 'shield', 'robo', 'explosive'], 'Boss phase transitions', 'Escorted tyrant', 'Overlord armour', [], ['fuelTank'], { danger: 'NEON OVERLORD' }],
];

const WORLD_2: Row[] = [
  ['ZERO GRAVITY', 'floatingPlatforms', 'flyingSwarm', 'eliminate', 'low', 5, ['drone', 'drone', 'robo', 'shield'], 'Zero-gravity physics', 'Floating debris', 'Weightless swarm', ['gravityWell'], [], { gravityMult: 0.14 }],
  ['GRAVITY FLIP', 'verticalTower', 'armouredFortress', 'eliminate', 'high', 5, ['shield', 'iron', 'robo', 'shield'], 'Reversed gravity', 'Shots fall upward', 'Inverted fortress', ['gravityWell'], [], { gravityMult: -0.34 }],
  ['ROTATING FORTRESS', 'rotatingFortress', 'armouredFortress', 'demolish', 'standard', 5, ['iron', 'shield', 'robo', 'drone'], 'Rotating structure', 'A turning firing line', 'Spinning plates', ['rotatingHazard'], [], { demolishPct: 60 }],
  ['ORBITAL DEFENCE', 'circularFortress', 'multiDirectional', 'protect', 'standard', 6, ['shield', 'robo', 'drone', 'iron'], 'Defend the station core', 'Attack from every side', 'Orbiting guards', ['movingPlatform'], [], { surviveSeconds: 40 }],
  ['FALLING ASTEROIDS', 'spaceStation', 'flyingSwarm', 'survive', 'high', 4, ['drone', 'robo', 'shield', 'explosive'], 'Meteor shower', 'Hold the station', 'Falling debris', ['movingPlatform'], [], { env: ['meteor'], surviveSeconds: 45 }],
  ['MAGNETIC GRAVITY', 'floatingPlatforms', 'armouredFortress', 'eliminate', 'standard', 5, ['shield', 'iron', 'robo', 'drone'], 'Magnetic deflection', 'Metal shots bend mid-air', 'Ion wells', ['magneticField'], []],
  ['SPACE ELEVATOR', 'elevatorShaft', 'artilleryLine', 'eliminate', 'low', 5, ['iron', 'shield', 'robo', 'drone'], 'Moving elevators', 'Changing firing angles', 'Lift turrets', ['movingPlatform'], []],
  ['THE VOID TRAP', 'undergroundBunker', 'ambush', 'rescue', 'standard', 5, ['shield', 'robo', 'iron', 'explosive'], 'Free the captive ally', 'Pulled into the void', 'Hidden bunker', ['gravityWell', 'gravityWell'], [], { gravityMult: 0.5 }],
  ['COLLISION COURSE', 'pipeline', 'mobileArmy', 'demolish', 'standard', 5, ['robo', 'iron', 'shield', 'drone'], 'Colliding structures', 'Time the moving masses', 'Interlinked rails', ['movingPlatform', 'movingPlatform'], [], { demolishPct: 55 }],
  ['GRAVITY EMPEROR', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['shield', 'robo', 'drone', 'explosive'], 'Gravity manipulation', 'Multi-stage tyrant', 'GRAVITY EMPEROR', ['gravityWell'], [], { gravityMult: 0.7 }],
];

const WORLD_3: Row[] = [
  ['HIDDEN HUNTERS', 'circularFortress', 'ambush', 'eliminate', 'standard', 5, ['iron', 'robo', 'shield', 'drone'], 'Cloaked enemies', 'They reveal when they strike', 'Phase-shifters', ['movingPlatform'], []],
  ['REPAIR FACTORY', 'labFloors', 'repairNetwork', 'demolish', 'standard', 5, ['iron', 'shield', 'robo', 'robo'], 'Engineer repairs', 'Out-damage the fixers', 'Self-healing floors', [], ['bridge'], { demolishPct: 60 }],
  ['DRONE SWARM', 'skyDeck', 'flyingSwarm', 'eliminate', 'high', 5, ['drone', 'drone', 'iron', 'shield'], 'Aerial assault', 'Attack from above', 'Sky swarm', [], []],
  ['LIVING WALLS', 'mechGate', 'armouredFortress', 'eliminate', 'standard', 5, ['iron', 'shield', 'iron', 'robo'], 'Reconfiguring walls', 'Gaps open and close', 'Moving barricades', ['movingPlatform', 'movingPlatform'], []],
  ['HUNTER PROTOCOL', 'bastion', 'hunterSquad', 'eliminate', 'tiny', 5, ['robo', 'iron', 'robo', 'shield'], 'Projectile interception', 'Fast hunters chase your shot', 'Interceptors', [], []],
  ['POISONED ENERGY', 'undergroundBunker', 'artilleryLine', 'survive', 'low', 5, ['iron', 'shield', 'robo', 'explosive'], 'Toxic energy zones', 'Hold out against the leak', 'Corrosive ground', ['lava'], [], { surviveSeconds: 50 }],
  ['MECHANICAL ROOTS', 'pipeline', 'armouredFortress', 'demolish', 'standard', 6, ['iron', 'shield', 'robo', 'drone'], 'Interfering arms', 'Hooks & gears deflect shots', 'Grabbing roots', [], ['hook', 'gear'], { demolishPct: 60 }],
  ['REINFORCEMENT', 'gatehouse', 'multiDirectional', 'eliminate', 'standard', 6, ['iron', 'shield', 'robo', 'explosive', 'drone'], 'Transport drops', 'Endless reinforcements', 'Wave carriers', [], [], { reinforce: { interval: 12, pool: ['robo', 'iron'], maxAlive: 7 } }],
  ['CYBER STORM', 'spaceStation', 'flyingSwarm', 'eliminate', 'erratic', 6, ['drone', 'iron', 'shield', 'robo', 'explosive'], 'Multiple hazards at once', 'Storm + magma + ion', 'Chaotic skies', ['lava', 'magneticField'], [], { env: ['ionStorm', 'meteor'] }],
  ['JUNGLE TITAN', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['titan', 'shield', 'drone', 'explosive'], 'Regenerating armour', 'Enormous robotic titan', 'JUNGLE TITAN', ['lava'], []],
];

const WORLD_4: Row[] = [
  ['GLACIER GATE', 'outpost', 'basic', 'eliminate', 'wide', 5, ['ice', 'robo', 'ice'], 'Ice physics', 'Frozen ground', 'Cold open', [], []],
  ['CRYO OUTPOST', 'glassSpire', 'armouredFortress', 'demolish', 'standard', 5, ['ice', 'robo', 'iron'], 'Brittle freezing', 'Shatter the freeze', 'Frozen lattice', [], [], { demolishPct: 60 }],
  ['ICE SLIDEWAY', 'floatingPlatforms', 'mobileArmy', 'eliminate', 'standard', 5, ['ice', 'robo', 'drone', 'shield'], 'Slippery structures', 'Sliding defenders', 'Frost drift', ['movingPlatform'], []],
  ['PERMAFROST ARCH', 'undergroundBunker', 'ambush', 'eliminate', 'low', 5, ['ice', 'shield', 'robo', 'ice'], 'Freezing storms', 'Hidden frost guards', 'Permafrost', ['gravityWell'], []],
  ['FROST DOMINOES', 'verticalTower', 'repairNetwork', 'demolish', 'high', 6, ['ice', 'iron', 'shield', 'robo'], 'Ice-bridge collapse', 'Engineers rebuild', 'Frozen tower', [], ['bridge'], { demolishPct: 65 }],
  ['AURORA SPIRE', 'suspension', 'armouredFortress', 'eliminate', 'standard', 5, ['iron', 'ice', 'shield', 'robo'], 'Frozen machinery', 'Creaking spans', 'Aurora span', [], ['crusher', 'bridge']],
  ['SHIVER VAULT', 'elevatorShaft', 'artilleryLine', 'eliminate', 'low', 5, ['ice', 'iron', 'shield', 'drone'], 'Temperature drops', 'Lifts freeze mid-cycle', 'Cold vault', ['movingPlatform'], []],
  ['POLAR BRIDGE', 'spaceStation', 'flyingSwarm', 'survive', 'high', 5, ['drone', 'ice', 'robo', 'shield'], 'Freezing storm', 'Survive the blizzard', 'Whiteout', ['gravityWell'], [], { surviveSeconds: 50 }],
  ['SUBZERO KEEP', 'rotatingFortress', 'multiDirectional', 'eliminate', 'standard', 6, ['ice', 'iron', 'shield', 'drone', 'robo'], 'Rotating ice fortress', 'Attack every face', 'Glacial spin', ['rotatingHazard'], []],
  ['CRYO VALKYRIE', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['ice', 'shield', 'drone', 'iron'], 'Frozen armour', 'Ice queen tyrant', 'CRYO VALKYRIE', ['gravityWell'], []],
];

const WORLD_5: Row[] = [
  ['FLUX PERIMETER', 'outpost', 'artilleryLine', 'eliminate', 'wide', 5, ['magnetic', 'iron', 'robo'], 'Magnetic attraction', 'Shots curve inward', 'Flux field', ['magneticField'], []],
  ['COIL ARRAY', 'circularFortress', 'armouredFortress', 'eliminate', 'standard', 5, ['magnetic', 'shield', 'iron', 'robo'], 'Magnetic repulsion', 'Shots are shoved away', 'Polar coils', ['magneticField'], []],
  ['DIPOLE BRIDGE', 'pipeline', 'multiDirectional', 'demolish', 'standard', 5, ['magnetic', 'iron', 'shield', 'robo'], 'Metal deflection', 'Rails drag your shot', 'Mag-rails', [], ['magnetRail', 'gear'], { demolishPct: 55 }],
  ['ARC TOWER', 'floatingPlatforms', 'mobileArmy', 'eliminate', 'standard', 5, ['magnetic', 'robo', 'shield', 'drone'], 'Moving metal structures', 'Platforms drift in fields', 'Arc conduits', ['magneticField', 'movingPlatform'], []],
  ['POLAR DOMINOES', 'verticalTower', 'repairNetwork', 'eliminate', 'high', 6, ['magnetic', 'iron', 'shield', 'robo'], 'Magnetic shields', 'Rail-pulled debris', 'Polar tower', [], ['magnetRail']],
  ['INDUCTION HALL', 'gatehouse', 'hunterSquad', 'eliminate', 'tiny', 5, ['magnetic', 'iron', 'robo', 'shield'], 'Electromagnetic traps', 'Fast hunting coils', 'Induction trap', [], []],
  ['STORM SPIRE', 'reactor', 'artilleryLine', 'generator', 'dual', 6, ['magnetic', 'iron', 'shield', 'drone'], 'Metal storm', 'Powered turrets', 'Storm grid', [], ['generator', 'generator']],
  ['TESLA VAULT', 'spaceStation', 'flyingSwarm', 'eliminate', 'high', 6, ['magnetic', 'drone', 'shield', 'iron', 'robo'], 'Magnetic enemy shields', 'Deflect or be deflected', 'Tesla vault', ['magneticField'], []],
  ['MAG-RAIL KEEP', 'mechGate', 'armouredFortress', 'survive', 'standard', 6, ['magnetic', 'iron', 'shield', 'titan'], 'Electromagnetic siege', 'Hold the keep', 'Mag-rail keep', ['magneticField'], [], { surviveSeconds: 55 }],
  ['ION TEMPEST', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['magnetic', 'shield', 'iron', 'drone'], 'Magnetic armour', 'Storm tyrant', 'ION TEMPEST', ['magneticField'], []],
];

const WORLD_6: Row[] = [
  ['MAGMA RIM', 'outpost', 'artilleryLine', 'eliminate', 'wide', 5, ['explosive', 'robo', 'iron'], 'Lava pools', 'Molten ground', 'Magma rim', ['lava'], ['fuelTank']],
  ['CINDER GATE', 'pipeline', 'armouredFortress', 'demolish', 'standard', 5, ['explosive', 'iron', 'robo', 'shield'], 'Explosive fuel systems', 'Chain detonations', 'Cinder gate', ['lava'], ['fuelTank', 'fuelTank'], { demolishPct: 55 }],
  ['BLAST FURNACE', 'verticalTower', 'repairNetwork', 'eliminate', 'high', 6, ['explosive', 'iron', 'robo', 'titan'], 'Spreading fire', 'Steam-pressure hazards', 'Blast furnace', ['lava'], ['steamPipe']],
  ['OBSIDIAN ARCH', 'undergroundBunker', 'ambush', 'eliminate', 'low', 5, ['explosive', 'iron', 'shield', 'robo'], 'Thermal instability', 'Watch the seams', 'Obsidian arch', ['lava'], ['fuelTank']],
  ['FUEL CASCADE', 'glassSpire', 'armouredFortress', 'demolish', 'standard', 6, ['explosive', 'titan', 'iron', 'robo'], 'Melting structures', 'Cascading containment', 'Fuel cascade', [], ['fuelTank'], { demolishPct: 65 }],
  ['CALDERA BRIDGE', 'suspension', 'mobileArmy', 'eliminate', 'standard', 5, ['explosive', 'robo', 'iron', 'drone'], 'Dangerous machinery', 'Pistons over magma', 'Caldera span', ['lava'], ['crusher']],
  ['EMBER SPIRE', 'elevatorShaft', 'artilleryLine', 'survive', 'low', 5, ['explosive', 'iron', 'shield', 'titan'], 'Timed reactor explosions', 'Survive the meltdown', 'Ember spire', ['lava'], [], { surviveSeconds: 50, env: ['meteor'] }],
  ['BASALT FORTRESS', 'reactor', 'multiDirectional', 'generator', 'standard', 6, ['explosive', 'iron', 'titan', 'robo'], 'Fuel-node dependency', 'Cut the fuel lines', 'Basalt fortress', [], ['generator', 'fuelTank']],
  ['PYRO REACTOR', 'spaceStation', 'flyingSwarm', 'eliminate', 'high', 6, ['drone', 'explosive', 'titan', 'iron', 'shield'], 'Multiple thermal hazards', 'Storm of fire', 'Pyro reactor', ['lava'], [], { env: ['meteor', 'gravitySurge'] }],
  ['CORE BEHEMOTH', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['titan', 'explosive', 'iron', 'drone'], 'Fire-based armour', 'Molten tyrant', 'CORE BEHEMOTH', ['lava'], ['fuelTank']],
];

const WORLD_7: Row[] = [
  ['NEON OVERPASS', 'outpost', 'basic', 'portal', 'wide', 5, ['drone', 'robo', 'invisible'], 'Charge the exit portal', 'Warp your shot', 'Neon overpass', ['portal'], []],
  ['SKYLINE STACK', 'circularFortress', 'armouredFortress', 'eliminate', 'standard', 5, ['invisible', 'shield', 'drone', 'robo'], 'Teleporting defenders', 'Phase-shifting walls', 'Skyline stack', ['portal', 'movingPlatform'], []],
  ['HOLOGRAM COURT', 'labFloors', 'repairNetwork', 'demolish', 'standard', 6, ['invisible', 'robo', 'shield', 'drone'], 'Projectile duplication', 'Mirrored arena', 'Hologram court', ['portal'], ['bridge'], { demolishPct: 60 }],
  ['DRONE NEST', 'mechGate', 'armouredFortress', 'eliminate', 'standard', 5, ['invisible', 'shield', 'iron', 'robo'], 'Phase-shifting gates', 'Blinking barricades', 'Drone nest', ['movingPlatform', 'movingPlatform'], []],
  ['DATA DOMINOES', 'verticalTower', 'hunterSquad', 'eliminate', 'tiny', 5, ['invisible', 'robo', 'drone', 'shield'], 'Time distortion', 'Fast quantum hunters', 'Data dominoes', ['portal'], []],
  ['APEX ELEVATOR', 'spaceStation', 'flyingSwarm', 'survive', 'high', 5, ['drone', 'invisible', 'shield', 'robo'], 'Alternate gravity', 'Ride the distortion', 'Apex elevator', ['portal'], [], { surviveSeconds: 55, env: ['gravitySurge'] }],
  ['CYBER SPIRE', 'pipeline', 'multiDirectional', 'eliminate', 'standard', 6, ['invisible', 'shield', 'robo', 'drone'], 'Dimensional switches', 'Attack every layer', 'Cyber spire', ['portal', 'magneticField'], []],
  ['SYNTH ATRIUM', 'reactor', 'artilleryLine', 'generator', 'standard', 6, ['invisible', 'shield', 'drone', 'robo'], 'Quantum power nodes', 'Cut the grid', 'Synth atrium', [], ['generator', 'generator']],
  ['PENTHOUSE GRID', 'floatingPlatforms', 'mobileArmy', 'eliminate', 'standard', 6, ['invisible', 'drone', 'shield', 'robo', 'titan'], 'Mirrored gravity', 'Drifting platforms', 'Penthouse grid', ['portal', 'gravityWell'], []],
  ['MAINFRAME PEAK', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['invisible', 'shield', 'drone', 'robo'], 'Quantum armour', 'Reality-bending tyrant', 'MAINFRAME PEAK', ['portal'], []],
];

const WORLD_8: Row[] = [
  ['ORBIT DOCK', 'verticalTower', 'armouredFortress', 'eliminate', 'wide', 6, ['titan', 'iron', 'shield'], 'Giant structures', 'Towering fortresses', 'Orbit dock', [], []],
  ['ZERO-G BAY', 'mechGate', 'armouredFortress', 'eliminate', 'high', 6, ['titan', 'iron', 'shield', 'robo'], 'Armoured enemies', 'Massive gates', 'Zero-G bay', ['movingPlatform'], []],
  ['BUOYANCY WELL', 'gatehouse', 'artilleryLine', 'eliminate', 'standard', 6, ['titan', 'iron', 'shield', 'explosive'], 'Heavy artillery', 'Reinforced gatehouse', 'Buoyancy well', [], ['generator']],
  ['INVERTED ARCH', 'circularFortress', 'armouredFortress', 'demolish', 'standard', 6, ['titan', 'iron', 'shield', 'robo'], 'Mobile fortresses', 'Multi-layer defence', 'Inverted arch', [], [], { demolishPct: 65 }],
  ['VECTOR CASCADE', 'bastion', 'hunterSquad', 'eliminate', 'tiny', 6, ['titan', 'iron', 'robo', 'shield'], 'Titan brawlers', 'Close-quarters hunters', 'Vector cascade', [], []],
  ['INERTIA CHAMBER', 'pipeline', 'multiDirectional', 'eliminate', 'standard', 6, ['titan', 'iron', 'shield', 'drone'], 'Formation assaults', 'Pincer attack', 'Inertia chamber', ['movingPlatform'], []],
  ['QUANTUM SPIRE', 'reactor', 'repairNetwork', 'generator', 'standard', 6, ['titan', 'iron', 'shield', 'robo'], 'Destructible armour', 'Repair crews', 'Quantum spire', [], ['generator', 'generator']],
  ['PENDULUM VAULT', 'spaceStation', 'flyingSwarm', 'survive', 'high', 6, ['titan', 'drone', 'iron', 'shield'], 'Siege waves', 'Hold the vault', 'Pendulum vault', ['movingPlatform'], [], { surviveSeconds: 60, env: ['meteor'] }],
  ['TENSOR CITADEL', 'mechGate', 'armouredFortress', 'eliminate', 'standard', 6, ['titan', 'iron', 'shield', 'invisible', 'explosive'], 'Immense mechanical bosses', 'Titan command', 'Tensor citadel', ['movingPlatform', 'movingPlatform'], []],
  ['GRAVITY WARDEN', 'circularFortress', 'bossEscort', 'boss', 'standard', 6, ['titan', 'iron', 'shield', 'drone'], 'Enormous boss', 'Titan warden', 'GRAVITY WARDEN', [], ['fuelTank']],
];

const WORLD_9: Row[] = [
  ['RIFT CROSSING', 'outpost', 'basic', 'eliminate', 'wide', 6, ['invisible', 'magnetic', 'robo'], 'Black holes', 'Gravity pulls shots', 'Rift crossing', ['gravityWell'], []],
  ['PHASE GATE', 'circularFortress', 'armouredFortress', 'eliminate', 'standard', 6, ['invisible', 'titan', 'shield', 'magnetic'], 'Gravitational anomalies', 'Warping fields', 'Phase gate', ['gravityWell'], []],
  ['SHADOW ATRIUM', 'floatingPlatforms', 'mobileArmy', 'crystals', 'standard', 6, ['invisible', 'magnetic', 'drone', 'robo'], 'Recover all energy relics', 'Drifting platforms', 'Shadow atrium', ['gravityWell', 'movingPlatform'], []],
  ['VOID BRIDGE', 'spaceStation', 'flyingSwarm', 'eliminate', 'high', 6, ['drone', 'invisible', 'magnetic', 'titan'], 'Asteroid movement', 'Meteor storm', 'Void bridge', [], [], { env: ['meteor'] }],
  ['ECLIPSE COLUMNS', 'verticalTower', 'repairNetwork', 'demolish', 'high', 6, ['titan', 'invisible', 'magnetic', 'shield'], 'Collapsing platforms', 'Repair drones', 'Eclipse columns', ['gravityWell'], ['bridge'], { demolishPct: 65 }],
  ['WARP CONDUIT', 'undergroundBunker', 'ambush', 'eliminate', 'low', 6, ['invisible', 'magnetic', 'explosive', 'shield'], 'Cosmic energy fields', 'Hidden ambush', 'Warp conduit', ['gravityWell'], []],
  ['PHANTOM SPIRE', 'pipeline', 'multiDirectional', 'eliminate', 'standard', 6, ['invisible', 'titan', 'magnetic', 'drone'], 'Orbital combat', 'Drifting masses', 'Phantom spire', ['movingPlatform', 'magneticField'], []],
  ['ABYSSAL VAULT', 'reactor', 'artilleryLine', 'generator', 'standard', 6, ['invisible', 'magnetic', 'titan', 'shield'], 'Advanced enemy AI', 'Coordinated grid', 'Abyssal vault', [], ['generator', 'generator']],
  ['EVENT HORIZON', 'mechGate', 'armouredFortress', 'survive', 'erratic', 6, ['titan', 'invisible', 'magnetic', 'explosive'], 'Gravitational collapse', 'Hold the horizon', 'Event horizon', ['gravityWell'], [], { surviveSeconds: 60 }],
  ['SINGULARITY SANCTUM', 'circularFortress', 'bossEscort', 'boss', 'standard', 7, ['invisible', 'magnetic', 'titan', 'drone'], 'Singularity armour', 'Void tyrant', 'SINGULARITY', ['gravityWell'], []],
];

const WORLD_10: Row[] = [
  ['OMEGA ENTRY', 'outpost', 'armouredFortress', 'eliminate', 'wide', 6, ['titan', 'iron', 'shield'], 'Combined mechanics', 'Elite vanguard', 'Omega entry', [], []],
  ['FINAL RAMPART', 'mechGate', 'multiDirectional', 'eliminate', 'standard', 6, ['titan', 'iron', 'shield', 'drone'], 'Multi-directional assault', 'Moving barricades', 'Final rampart', ['movingPlatform', 'movingPlatform'], []],
  ['APEX JUNCTION', 'pipeline', 'armouredFortress', 'eliminate', 'standard', 6, ['titan', 'iron', 'shield', 'explosive'], 'Fuel node defence', 'Cascading pipelines', 'Apex junction', [], ['fuelTank', 'generator']],
  ['SYNTHESIS CORE', 'reactor', 'repairNetwork', 'generator', 'standard', 6, ['titan', 'iron', 'shield', 'invisible'], 'Coordinated repairs', 'Cut the core', 'Synthesis core', [], ['generator', 'generator']],
  ['TITAN GAUNTLET', 'circularFortress', 'hunterSquad', 'eliminate', 'tiny', 6, ['titan', 'invisible', 'iron', 'shield'], 'Elite interception', 'Hunter gauntlet', 'Titan gauntlet', ['gravityWell'], []],
  ['HYPER CONDUIT', 'verticalTower', 'artilleryLine', 'eliminate', 'high', 6, ['titan', 'iron', 'shield', 'drone'], 'Heavy artillery line', 'Crushing pistons', 'Hyper conduit', [], ['crusher']],
  ['SOVEREIGN GATE', 'spaceStation', 'flyingSwarm', 'survive', 'high', 6, ['titan', 'drone', 'iron', 'invisible'], 'Unexpected reinforcements', 'Hold the gate', 'Sovereign gate', ['magneticField'], [], { surviveSeconds: 60, env: ['meteor', 'ionStorm'] }],
  ['ULTIMA SPIRE', 'mechGate', 'ambush', 'eliminate', 'standard', 6, ['titan', 'invisible', 'explosive', 'shield', 'magnetic'], 'Ambush protocol', 'Concealed defenders', 'Ultima spire', ['movingPlatform'], []],
  ['DOOMSDAY ARRAY', 'bastion', 'multiDirectional', 'eliminate', 'standard', 7, ['titan', 'iron', 'shield', 'invisible', 'explosive', 'drone'], 'Battlefield transformation', 'Total tactical assault', 'Doomsday array', ['magneticField'], []],
  ['OMEGA COMMAND', 'circularFortress', 'bossEscort', 'boss', 'standard', 7, ['titan', 'invisible', 'magnetic', 'drone'], 'Multi-stage boss', 'Omega commander', 'OMEGA COMMANDER', ['gravityWell'], ['fuelTank'], { env: ['meteor', 'gravitySurge'] }],
];

const WORLD_ROWS: Row[][] = [WORLD_1, WORLD_2, WORLD_3, WORLD_4, WORLD_5, WORLD_6, WORLD_7, WORLD_8, WORLD_9, WORLD_10];

function buildWorld(worldId: WorldId, rows: Row[]): LevelDesign[] {
  return rows.map((r, i) => {
    const [name, layout, formation, objective, hoop, ammo, mix, primary, secondary, danger, hazards, machines, extra] = r;
    return {
      code: `${worldId}-${i + 1}`,
      name,
      layout,
      formation,
      objective,
      hoop,
      ammo,
      mix,
      primary,
      secondary,
      hazards: [...hazards],
      machines: [...machines],
      danger,
      intel: extra?.intel ?? danger,
      reward: extra?.reward ?? 'Earn stars & bird XP',
      ...extra,
    } as LevelDesign;
  });
}

/** The 100 hand-authored campaign designs, indexed by (worldId - 1) then local 0..9. */
export const WORLD_DESIGNS: LevelDesign[][] = WORLD_ROWS.map((rows, i) => buildWorld((i + 1) as WorldId, rows));

/** All 100 designs flattened in campaign order (level id - 1 === index). */
export const ALL_DESIGNS: LevelDesign[] = WORLD_DESIGNS.flat();

export function designForLevelId(levelId: number): LevelDesign {
  const idx = Math.max(0, Math.min(ALL_DESIGNS.length - 1, levelId - 1));
  return ALL_DESIGNS[idx];
}
