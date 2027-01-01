import {
  BonusCrystal,
  BridgeDef,
  ConveyorDef,
  CrusherDef,
  ElevatorDef,
  EnemyType,
  FuelTankDef,
  GearDef,
  GeneratorDef,
  GravityZone,
  HookDef,
  LaserGateDef,
  LavaHazard,
  LevelBlock,
  LevelDefinition,
  LevelEnemy,
  MagnetRailDef,
  MagneticZone,
  MaterialType,
  MovingPlatform,
  PortalPair,
  ProjectileType,
  RotatingHazard,
  SteamPipeDef,
  WorldId,
} from '../types';
import { ENEMIES, GROUND_Y, MATERIALS } from '../config/constants';

export interface BlueprintContext {
  id: number;
  worldId: WorldId;
  localIdx: number; // 1..10 within world
  primary: MaterialType;
  secondary: MaterialType;
  accent: MaterialType;
  enemyPool: EnemyType[];
  seed: number;
  rampT?: number; // 0..1 campaign-wide difficulty ramp (later levels reinforce defenders)
}

// Deterministic pseudo-random generator for reproducible unique layouts
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function enemyOnSurface(x: number, surfaceY: number, type: EnemyType, scale = 1, extra?: Partial<LevelEnemy>): LevelEnemy {
  const r = ENEMIES[type].radius * scale;
  return {
    x: Math.round(x),
    y: Math.round(surfaceY - r - 1),
    type,
    scale,
    ...extra,
  };
}

function blockAtBottom(x: number, bottomY: number, w: number, h: number, material: MaterialType, isStatic = false): LevelBlock {
  return {
    x: Math.round(x),
    y: Math.round(bottomY - h / 2),
    w: Math.round(w),
    h: Math.round(h),
    material,
    ...(isStatic ? { isStatic: true } : {}),
  };
}

function buildBay(
  blocks: LevelBlock[],
  enemies: LevelEnemy[],
  cx: number,
  baseY: number,
  span: number,
  pillarH: number,
  pillarW: number,
  beamH: number,
  pillarMat: MaterialType,
  beamMat: MaterialType,
  insideEnemy?: EnemyType
): number {
  const leftX = cx - span / 2 + pillarW / 2;
  const rightX = cx + span / 2 - pillarW / 2;
  blocks.push(blockAtBottom(leftX, baseY, pillarW, pillarH, pillarMat));
  blocks.push(blockAtBottom(rightX, baseY, pillarW, pillarH, pillarMat));
  const beamBottom = baseY - pillarH;
  blocks.push(blockAtBottom(cx, beamBottom, span + 10, beamH, beamMat));
  if (insideEnemy) {
    enemies.push(enemyOnSurface(cx, baseY, insideEnemy));
  }
  return beamBottom - beamH;
}

export interface StructureResult {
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
}

export function buildBlueprint(pattern: number, ctx: BlueprintContext): StructureResult {
  const rand = mulberry32(ctx.seed);
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  const bonusCrystals: BonusCrystal[] = [];
  const movingPlatforms: MovingPlatform[] = [];
  const rotatingHazards: RotatingHazard[] = [];
  const gravityZones: GravityZone[] = [];
  const magneticZones: MagneticZone[] = [];
  const portals: PortalPair[] = [];
  const lavaHazards: LavaHazard[] = [];
  const crushers: CrusherDef[] = [];
  const conveyors: ConveyorDef[] = [];
  const generators: GeneratorDef[] = [];
  const laserGates: LaserGateDef[] = [];
  const fuelTanks: FuelTankDef[] = [];
  const steamPipes: SteamPipeDef[] = [];
  const hooks: HookDef[] = [];
  const elevators: ElevatorDef[] = [];
  const gears: GearDef[] = [];
  const magnetRails: MagnetRailDef[] = [];
  const bridges: BridgeDef[] = [];

  const pickEnemy = (idx = 0): EnemyType => ctx.enemyPool[(idx + Math.floor(rand() * ctx.enemyPool.length)) % ctx.enemyPool.length];
  const baseX = 960 + Math.round((rand() - 0.5) * 90);
  const hasBarrels = ctx.worldId === 6 || rand() > 0.55;
  const rampT = Math.max(0, Math.min(1, ctx.rampT ?? 0.5));

  switch (pattern % 12) {
    case 0: {
      // Twin-Story Outpost Tower
      const span = 128 + (ctx.localIdx % 3) * 14;
      const pH = 92 + (ctx.localIdx % 2) * 14;
      const top1 = buildBay(blocks, enemies, baseX, GROUND_Y, span, pH, 20, 20, ctx.primary, ctx.secondary, pickEnemy(0));
      const top2 = buildBay(blocks, enemies, baseX, top1, span - 16, 78, 18, 18, ctx.secondary, ctx.primary, pickEnemy(1));
      enemies.push(enemyOnSurface(baseX, top2, pickEnemy(2)));
      if (hasBarrels) {
        blocks.push(blockAtBottom(baseX - span / 2 - 42, GROUND_Y, 34, 42, 'barrel'));
      } else {
        blocks.push(blockAtBottom(baseX + span / 2 + 44, GROUND_Y, 24, 92, ctx.accent));
        enemies.push(enemyOnSurface(baseX + span / 2 + 44, GROUND_Y - 92, pickEnemy(3)));
      }
      bonusCrystals.push({ x: baseX, y: top2 - 96 });
      break;
    }

    case 1: {
      // Double Bastion + Sky Bridge
      const gap = 175 + (ctx.localIdx % 3) * 16;
      const leftX = baseX - gap / 2;
      const rightX = baseX + gap / 2;
      const tL = buildBay(blocks, enemies, leftX, GROUND_Y, 108, 96, 18, 18, ctx.primary, ctx.secondary, pickEnemy(0));
      const tR = buildBay(blocks, enemies, rightX, GROUND_Y, 108, 96, 18, 18, ctx.primary, ctx.secondary, pickEnemy(1));
      blocks.push(blockAtBottom(baseX, tL, gap + 22, 18, ctx.accent));
      const bridgeTop = tL - 18;
      enemies.push(enemyOnSurface(baseX, bridgeTop, pickEnemy(2)));
      const upperTop = buildBay(blocks, enemies, baseX, bridgeTop, 104, 72, 16, 16, ctx.secondary, ctx.accent, hasBarrels ? undefined : pickEnemy(3));
      if (hasBarrels) {
        blocks.push(blockAtBottom(baseX, bridgeTop, 32, 40, 'barrel'));
      }
      enemies.push(enemyOnSurface(leftX, tL, ctx.worldId >= 3 ? 'drone' : pickEnemy(4)));
      if (ctx.localIdx >= 5) {
        enemies.push(enemyOnSurface(rightX, tR - 60, 'drone'));
      }
      bonusCrystals.push({ x: baseX, y: upperTop - 68 });
      break;
    }

    case 2: {
      // Pyramid Vault
      const x1 = baseX - 115;
      const x2 = baseX;
      const x3 = baseX + 115;
      const t1 = buildBay(blocks, enemies, x1, GROUND_Y, 96, 84, 18, 18, ctx.primary, ctx.secondary, pickEnemy(0));
      buildBay(blocks, enemies, x2, GROUND_Y, 96, 84, 18, 18, ctx.accent, ctx.primary, hasBarrels ? undefined : pickEnemy(1));
      if (hasBarrels) {
        blocks.push(blockAtBottom(x2, GROUND_Y, 34, 42, 'barrel'));
      }
      buildBay(blocks, enemies, x3, GROUND_Y, 96, 84, 18, 18, ctx.primary, ctx.secondary, pickEnemy(2));
      const topMid = buildBay(blocks, enemies, baseX - 56, t1, 98, 76, 16, 16, ctx.secondary, ctx.accent, pickEnemy(3));
      buildBay(blocks, enemies, baseX + 56, t1, 98, 76, 16, 16, ctx.secondary, ctx.accent, pickEnemy(4));
      blocks.push(blockAtBottom(baseX, topMid, 128, 16, ctx.primary));
      enemies.push(enemyOnSurface(baseX, topMid - 16, pickEnemy(5)));
      bonusCrystals.push({ x: baseX, y: topMid - 108 });
      break;
    }

    case 3: {
      // Armored Front Bunker + Rear Spire
      const wallX = baseX - 145;
      blocks.push(blockAtBottom(wallX, GROUND_Y, 26, 120, ctx.worldId >= 3 ? 'metal' : 'stone'));
      blocks.push(blockAtBottom(wallX, GROUND_Y - 120, 26, 92, ctx.accent));
      const bayTop = buildBay(blocks, enemies, baseX, GROUND_Y, 134, 96, 20, 20, ctx.primary, ctx.secondary, pickEnemy(0));
      enemies.push(enemyOnSurface(baseX, bayTop, pickEnemy(1)));
      const spireX = baseX + 165;
      const s1 = buildBay(blocks, enemies, spireX, GROUND_Y, 102, 86, 18, 16, ctx.secondary, ctx.primary, pickEnemy(2));
      const s2 = buildBay(blocks, enemies, spireX, s1, 88, 76, 16, 16, ctx.accent, ctx.secondary, pickEnemy(3));
      enemies.push(enemyOnSurface(spireX, s2, pickEnemy(4)));
      if (hasBarrels) {
        blocks.push(blockAtBottom(wallX + 46, GROUND_Y, 34, 42, 'barrel'));
      }
      bonusCrystals.push({ x: spireX, y: s2 - 90 });
      break;
    }

    case 4: {
      // Domino Cascade Columns
      const count = 4 + (ctx.localIdx % 2);
      const spacing = 74;
      const startX = baseX - ((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i++) {
        const cx = startX + i * spacing;
        const h = 110 + (i % 2) * 28;
        const mat = i === 0 ? ctx.accent : i % 2 === 0 ? ctx.primary : ctx.secondary;
        blocks.push(blockAtBottom(cx, GROUND_Y, 22, h, mat));
        if (i < count - 1) {
          if (i === 1 && hasBarrels) {
            blocks.push(blockAtBottom(cx + spacing / 2, GROUND_Y, 32, 40, 'barrel'));
          } else {
            enemies.push(enemyOnSurface(cx + spacing / 2, GROUND_Y, pickEnemy(i)));
          }
        }
        if (i === count - 1 || i === 1) {
          enemies.push(enemyOnSurface(cx, GROUND_Y - h, pickEnemy(i + 2)));
        }
      }
      bonusCrystals.push({ x: baseX, y: GROUND_Y - 220 });
      break;
    }

    case 5: {
      // Stepped Ziggurat Fortress
      const leftBase = baseX - 110;
      const rightBase = baseX + 110;
      const t1 = buildBay(blocks, enemies, leftBase, GROUND_Y, 130, 88, 18, 18, ctx.primary, ctx.secondary, pickEnemy(0));
      buildBay(blocks, enemies, rightBase, GROUND_Y, 130, 88, 18, 18, ctx.primary, ctx.secondary, pickEnemy(1));
      const t2 = buildBay(blocks, enemies, baseX, t1, 146, 86, 18, 18, ctx.secondary, ctx.accent, pickEnemy(2));
      const t3 = buildBay(blocks, enemies, baseX, t2, 100, 74, 16, 16, ctx.accent, ctx.primary, pickEnemy(3));
      enemies.push(enemyOnSurface(baseX, t3, pickEnemy(4)));
      blocks.push(blockAtBottom(baseX - 195, GROUND_Y, 34, 42, 'barrel'));
      blocks.push(blockAtBottom(baseX + 195, GROUND_Y, 34, 42, 'barrel'));
      bonusCrystals.push({ x: baseX, y: t3 - 92 });
      break;
    }

    case 6: {
      // Elevated Sky-Deck Garrison
      const deckY = 530 - (ctx.localIdx % 3) * 28;
      blocks.push({ x: baseX, y: deckY, w: 300, h: 22, material: 'alloy', isStatic: true });
      const upperTop = buildBay(blocks, enemies, baseX - 74, deckY - 11, 104, 82, 16, 16, ctx.primary, ctx.accent, pickEnemy(0));
      buildBay(blocks, enemies, baseX + 74, deckY - 11, 104, 82, 16, 16, ctx.secondary, ctx.primary, pickEnemy(1));
      enemies.push(enemyOnSurface(baseX, deckY - 11, 'drone'));
      enemies.push(enemyOnSurface(baseX - 74, upperTop, pickEnemy(2)));
      // Ground vault underneath
      buildBay(blocks, enemies, baseX, GROUND_Y, 148, 92, 20, 18, ctx.primary, ctx.secondary, pickEnemy(3));
      if (hasBarrels) {
        blocks.push(blockAtBottom(baseX + 115, GROUND_Y, 34, 42, 'barrel'));
      }
      bonusCrystals.push({ x: baseX, y: upperTop - 75 });
      break;
    }

    case 7: {
      // Twin-Spire Reactor Core
      const sep = 210;
      const tL1 = buildBay(blocks, enemies, baseX - sep / 2, GROUND_Y, 96, 90, 18, 16, ctx.primary, ctx.secondary, pickEnemy(0));
      const tL2 = buildBay(blocks, enemies, baseX - sep / 2, tL1, 86, 78, 16, 16, ctx.accent, ctx.primary, pickEnemy(1));
      const tR1 = buildBay(blocks, enemies, baseX + sep / 2, GROUND_Y, 96, 90, 18, 16, ctx.primary, ctx.secondary, pickEnemy(2));
      const tR2 = buildBay(blocks, enemies, baseX + sep / 2, tR1, 86, 78, 16, 16, ctx.accent, ctx.primary, pickEnemy(3));
      blocks.push(blockAtBottom(baseX, GROUND_Y, 36, 44, 'barrel'));
      blocks.push(blockAtBottom(baseX, GROUND_Y - 44, 56, 16, ctx.secondary));
      enemies.push(enemyOnSurface(baseX, GROUND_Y - 60, pickEnemy(4)));
      enemies.push(enemyOnSurface(baseX - sep / 2, tL2, pickEnemy(5)));
      enemies.push(enemyOnSurface(baseX + sep / 2, tR2, pickEnemy(0)));
      bonusCrystals.push({ x: baseX, y: tL2 - 30 });
      break;
    }

    case 8: {
      // Fortress Gatehouse + Flying Escort
      const tA = buildBay(blocks, enemies, baseX - 135, GROUND_Y, 102, 102, 20, 18, ctx.secondary, ctx.primary, pickEnemy(0));
      const tB = buildBay(blocks, enemies, baseX + 135, GROUND_Y, 102, 102, 20, 18, ctx.secondary, ctx.primary, pickEnemy(1));
      blocks.push(blockAtBottom(baseX, tA, 224, 20, ctx.accent));
      const topGate = tA - 20;
      enemies.push(enemyOnSurface(baseX, GROUND_Y, ctx.worldId >= 2 ? 'iron' : pickEnemy(2)));
      blocks.push(blockAtBottom(baseX - 48, GROUND_Y, 24, 48, 'barrel'));
      enemies.push(enemyOnSurface(baseX, topGate, pickEnemy(3)));
      enemies.push(enemyOnSurface(baseX - 135, tA, pickEnemy(4)));
      enemies.push({ x: baseX + 135, y: tB - 115, type: 'drone' });
      bonusCrystals.push({ x: baseX, y: topGate - 112 });
      break;
    }

    case 9: {
      // Fragile Glass-Crystal Atrium
      const c1 = buildBay(blocks, enemies, baseX - 95, GROUND_Y, 108, 86, 16, 16, 'glass', 'crystal', pickEnemy(0));
      buildBay(blocks, enemies, baseX + 95, GROUND_Y, 108, 86, 16, 16, 'glass', 'crystal', pickEnemy(1));
      const c2 = buildBay(blocks, enemies, baseX, c1, 152, 82, 16, 16, 'crystal', ctx.secondary, pickEnemy(2));
      const c3 = buildBay(blocks, enemies, baseX, c2, 100, 74, 16, 16, 'energy', 'glass', pickEnemy(3));
      enemies.push(enemyOnSurface(baseX, c3, pickEnemy(4)));
      blocks.push(blockAtBottom(baseX, GROUND_Y, 34, 42, 'barrel'));
      bonusCrystals.push({ x: baseX, y: c3 - 92 });
      break;
    }

    case 10: {
      // Triple Tiered Bunker Row
      for (let i = 0; i < 3; i++) {
        const bx = baseX - 160 + i * 160;
        const h = 84 + (i === 1 ? 30 : 0);
        const top = buildBay(blocks, enemies, bx, GROUND_Y, 114, h, 18, 18, i === 1 ? ctx.accent : ctx.primary, ctx.secondary, pickEnemy(i));
        if (i === 1) {
          const t2 = buildBay(blocks, enemies, bx, top, 94, 72, 16, 16, ctx.secondary, ctx.accent, pickEnemy(3));
          enemies.push(enemyOnSurface(bx, t2, pickEnemy(4)));
        } else {
          enemies.push(enemyOnSurface(bx, top, pickEnemy(i + 2)));
        }
      }
      blocks.push(blockAtBottom(baseX - 80, GROUND_Y, 30, 38, 'barrel'));
      blocks.push(blockAtBottom(baseX + 80, GROUND_Y, 30, 38, 'barrel'));
      bonusCrystals.push({ x: baseX, y: GROUND_Y - 290 });
      break;
    }

    default: {
      // Citadel Crown
      const g1 = buildBay(blocks, enemies, baseX - 125, GROUND_Y, 118, 92, 20, 18, ctx.primary, ctx.secondary, pickEnemy(0));
      const g2 = buildBay(blocks, enemies, baseX, GROUND_Y, 118, 92, 20, 18, ctx.secondary, ctx.accent, hasBarrels ? undefined : pickEnemy(1));
      if (hasBarrels) blocks.push(blockAtBottom(baseX, GROUND_Y, 36, 44, 'barrel'));
      buildBay(blocks, enemies, baseX + 125, GROUND_Y, 118, 92, 20, 18, ctx.primary, ctx.secondary, pickEnemy(2));
      const mid1 = buildBay(blocks, enemies, baseX - 62, g1, 108, 78, 16, 16, ctx.accent, ctx.primary, pickEnemy(3));
      buildBay(blocks, enemies, baseX + 62, g2, 108, 78, 16, 16, ctx.accent, ctx.primary, pickEnemy(4));
      blocks.push(blockAtBottom(baseX, mid1, 140, 18, ctx.secondary));
      enemies.push(enemyOnSurface(baseX, mid1 - 18, ctx.worldId >= 4 ? 'titan' : pickEnemy(5)));
      bonusCrystals.push({ x: baseX, y: mid1 - 115 });
      break;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  BIOME HAZARD GAUNTLET  (single, purposeful hazard per sector)
  //  Each sector fields exactly ONE signature obstacle, anchored mid-field in
  //  the approach corridor (x≈460-620) and kept clear of enemy footings, so the
  //  launcher→fortress line of fire stays open and every level stays winnable.
  //  Deliberately uncluttered — no rings/pads/deflector spam to dodge.
  // ═══════════════════════════════════════════════════════════════════════
  const heat = Math.max((ctx.localIdx - 1) / 9, rampT); // 0..1 hazard intensity
  const omega = ctx.worldId === 10;    // Final Frontier — two signature hazards

  // (1) Signature biome hazards — each sector's identity obstacle. World 10
  //     uses just two of them (buoyancy wells, then magma) so it stays readable.
  const mpOn = ctx.worldId === 3 || ctx.worldId === 7; // elevator decks
  const mzOn = ctx.worldId === 5; // ion fields
  const lvOn = ctx.worldId === 6 || (omega && ctx.localIdx >= 7); // magma fissures
  const gzOn = ctx.worldId === 8 || (omega && ctx.localIdx >= 5); // buoyancy wells
  const ptOn = ctx.worldId === 9; // phase portals

  if (mpOn) {
    // Moving machinery (3) / vertical elevator decks (7)
    movingPlatforms.push({
      x: 590,
      y: ctx.worldId === 7 || omega ? 372 : 452,
      w: 118,
      h: 22,
      dx: ctx.worldId === 7 || omega ? 0 : 60,
      dy: ctx.worldId === 7 || omega ? 92 : 0,
      speed: 1.35 + heat * 0.85,
      material: ctx.worldId === 7 || omega ? 'energy' : 'alloy',
    });
  }

  if (mzOn) {
    // Ion fields yank metallic shots off-course
    magneticZones.push({
      x: 590 + (ctx.localIdx % 3) * 30,
      y: 448 - (ctx.localIdx % 2) * 40,
      radius: Math.round(158 + heat * 46),
      strength: ctx.localIdx % 2 === 0 ? 1.0 : 0.78,
    });
  }

  if (lvOn) {
    // Molten fissures on the approach lane (never over enemy footings)
    lavaHazards.push({ x: 470, y: GROUND_Y - 8, w: Math.round(112 + heat * 42), h: 24 });
    if (ctx.localIdx >= 6) {
      lavaHazards.push({ x: 540, y: GROUND_Y - 8, w: 80, h: 24 });
    }
  }

  if (gzOn) {
    // Buoyancy wells masquerade as mid-field anomalies: they live in the flight
    // corridor (never over a defender's footing) so REV-G/LOW-G warps YOUR shot
    // instead of flinging enemies around for a free, do-nothing win.
    gravityZones.push({
      x: Math.round(560 + (ctx.localIdx % 3) * 30),
      y: 408,
      w: 300,
      h: 300,
      gravityScale: ctx.localIdx % 3 === 0 ? -0.34 : 0.28,
      label: ctx.localIdx % 3 === 0 ? 'REV-G' : 'LOW-G',
    });
  }

  if (ptOn) {
    // Phase portal: warp a shot past the front wall to flank the rear
    portals.push({
      id: `p_${ctx.id}`,
      ax: 520,
      ay: 400 + (ctx.localIdx % 3) * 44,
      bx: baseX + 250,
      by: 290 + (ctx.localIdx % 2) * 55,
      color: ctx.localIdx % 2 === 0 ? '#a855f7' : '#00f0ff',
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  INTERACTIVE MACHINERY  (PROJECT CHAOS)
  //  Each sector can field a signature mechanism placed in the approach
  //  corridor (x≈500-660) so it bends aim & timing without sealing the
  //  launcher→fortress firing line. Heavier sectors add a second machine.
  // ═══════════════════════════════════════════════════════════════════════
  const crOn = ctx.worldId === 3 || ctx.worldId === 6; // hydraulic presses
  const cvOn = ctx.worldId === 3 || ctx.worldId === 7; // powered belts
  const gnOn = ctx.worldId === 5 || ctx.worldId === 9 || (omega && ctx.localIdx >= 8); // power nodes
  const lgOn = ctx.worldId === 4 || ctx.worldId === 8 || (omega && ctx.localIdx >= 6); // phase beams

  if (crOn) {
    crushers.push({
      x: 545,
      y: 250,
      w: 66,
      h: 46,
      drop: Math.round(430 + heat * 90),
      period: Number((3.5 - heat * 1.0).toFixed(2)),
      phase: (ctx.localIdx % 5) * 0.55,
    });
  }

  if (cvOn) {
    conveyors.push({
      x: 560,
      y: GROUND_Y - 8,
      w: Math.round(190 + heat * 80),
      h: 16,
      speed: Math.round(42 + heat * 48),
      dir: ctx.localIdx % 2 === 0 ? 1 : -1,
    });
  }

  if (gnOn) {
    generators.push({
      x: 512,
      y: GROUND_Y - 46,
      radius: 34,
      hp: Math.round(140 + heat * 170),
    });
  }

  if (lgOn) {
    laserGates.push({
      x: 565,
      y: 420 - (ctx.localIdx % 3) * 30,
      w: Math.round(190 + heat * 90),
      period: Number((3.6 - heat * 1.1).toFixed(2)),
      phase: (ctx.localIdx % 4) * 0.5,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  EXPANDED MACHINERY  (PROJECT CHAOS)
  //  Distinct per-biome mechanisms — explosive caches, steam jets, swinging
  //  hooks, hydraulic lifts, gears, mag-rails and breakable bridges. All are
  //  anchored in the approach corridor (x≈470-725) and cleared of enemy
  //  footings, so they bend aim & timing without sealing the firing line.
  //  Nothing here can harm a defender until the player takes the first shot.
  // ═══════════════════════════════════════════════════════════════════════
  const ftOn = ctx.worldId === 3 || ctx.worldId === 6 || (omega && ctx.localIdx >= 3); // explosive caches
  const spOn = ctx.worldId === 3 || ctx.worldId === 7 || (omega && ctx.localIdx >= 2); // steam jets
  const hkOn = ctx.worldId === 3 || ctx.worldId === 6 || (omega && ctx.localIdx >= 4); // swinging hooks
  const elOn = ctx.worldId === 7 || (omega && ctx.localIdx >= 5);                       // hydraulic lifts
  const grOn = ctx.worldId === 3 || ctx.worldId === 5 || (omega && ctx.localIdx >= 6);  // rotating gears
  const mrOn = ctx.worldId === 5 || (omega && ctx.localIdx >= 7);                       // magnetic rails
  const brOn = ctx.worldId === 1 || ctx.worldId === 2 || ctx.worldId === 4 || ctx.worldId === 9; // breakable bridges

  if (ftOn) {
    fuelTanks.push({ x: 470, y: GROUND_Y - 24, w: 38, h: 48, hp: Math.round(80 + heat * 60) });
    if (heat > 0.45) fuelTanks.push({ x: 522, y: GROUND_Y - 24, w: 38, h: 48, hp: Math.round(80 + heat * 60) });
  }

  if (spOn) {
    steamPipes.push({
      x: 505,
      y: GROUND_Y - 20,
      angle: -Math.PI / 2,
      reach: 150,
      power: Math.round(700 + heat * 500),
      period: Number((2.6 - heat * 0.6).toFixed(2)),
      phase: (ctx.localIdx % 3) * 0.4,
    });
  }

  if (hkOn) {
    hooks.push({
      x: 585,
      y: 170,
      length: 210,
      amp: 0.72,
      period: Number((2.8 - heat * 0.7).toFixed(2)),
      phase: (ctx.localIdx % 4) * 0.35,
    });
  }

  if (elOn) {
    elevators.push({
      x: 620,
      topY: 560,
      bottomY: 690,
      w: 112,
      h: 18,
      period: Number((3.6 - heat * 0.9).toFixed(2)),
      phase: (ctx.localIdx % 3) * 0.3,
    });
  }

  if (grOn) {
    gears.push({
      x: 548,
      y: GROUND_Y - 110,
      radius: Math.round(48 + heat * 14),
      speed: 1.7,
      dir: ctx.localIdx % 2 === 0 ? 1 : -1,
    });
  }

  if (mrOn) {
    magnetRails.push({
      x: 515,
      y: GROUND_Y - 150,
      w: 190,
      h: 130,
      dir: ctx.localIdx % 2 === 0 ? 1 : -1,
      power: Math.round(700 + heat * 500),
    });
  }

  if (brOn) {
    bridges.push({
      x: 620,
      y: 580,
      w: 210,
      h: 16,
      segments: 6,
      material: 'wood',
    });
  }

  // Progressive defender reinforcements — later campaign levels station extra sentries
  // (a visible, level-by-level difficulty ramp that stays within world bounds)
  const groundPool = ctx.enemyPool.filter((e) => e !== 'boss' && e !== 'drone');
  const sentryType = groundPool.length ? groundPool[Math.floor(rand() * groundPool.length)] : 'robo';
  const clampX = (x: number) => Math.max(430, Math.min(1500, Math.round(x)));
  if (rampT >= 0.28) {
    enemies.push(enemyOnSurface(clampX(baseX - 330), GROUND_Y, sentryType));
  }
  if (rampT >= 0.6) {
    enemies.push({ x: clampX(baseX + 210), y: 300 + (ctx.localIdx % 3) * 38, type: 'drone' });
  }
  if (rampT >= 0.84) {
    enemies.push(enemyOnSurface(clampX(baseX + 320), GROUND_Y, sentryType));
  }

  // Ensure crystal stays in bounds
  for (const c of bonusCrystals) {
    c.x = Math.max(460, Math.min(1480, Math.round(c.x)));
    c.y = Math.max(150, Math.min(GROUND_Y - 60, Math.round(c.y)));
  }

  return {
    blocks,
    enemies,
    movingPlatforms: movingPlatforms.length ? movingPlatforms : undefined,
    rotatingHazards: rotatingHazards.length ? rotatingHazards : undefined,
    gravityZones: gravityZones.length ? gravityZones : undefined,
    magneticZones: magneticZones.length ? magneticZones : undefined,
    portals: portals.length ? portals : undefined,
    lavaHazards: lavaHazards.length ? lavaHazards : undefined,
    bonusCrystals: bonusCrystals.length ? bonusCrystals : undefined,
    crushers: crushers.length ? crushers : undefined,
    conveyors: conveyors.length ? conveyors : undefined,
    generators: generators.length ? generators : undefined,
    laserGates: laserGates.length ? laserGates : undefined,
    fuelTanks: fuelTanks.length ? fuelTanks : undefined,
    steamPipes: steamPipes.length ? steamPipes : undefined,
    hooks: hooks.length ? hooks : undefined,
    elevators: elevators.length ? elevators : undefined,
    gears: gears.length ? gears : undefined,
    magnetRails: magnetRails.length ? magnetRails : undefined,
    bridges: bridges.length ? bridges : undefined,
  };
}

export function buildBossArena(
  bossName: string,
  worldId: WorldId,
  bossHp: number,
  primary: MaterialType,
  secondary: MaterialType,
  accent: MaterialType,
  escorts: EnemyType[]
): StructureResult {
  const blocks: LevelBlock[] = [];
  const enemies: LevelEnemy[] = [];
  const movingPlatforms: MovingPlatform[] = [];
  const rotatingHazards: RotatingHazard[] = [];
  const magneticZones: MagneticZone[] = [];
  const lavaHazards: LavaHazard[] = [];
  const portals: PortalPair[] = [];
  const gravityZones: GravityZone[] = [];
  const crushers: CrusherDef[] = [];
  const conveyors: ConveyorDef[] = [];
  const generators: GeneratorDef[] = [];
  const laserGates: LaserGateDef[] = [];
  const fuelTanks: FuelTankDef[] = [];
  const steamPipes: SteamPipeDef[] = [];
  const hooks: HookDef[] = [];
  const elevators: ElevatorDef[] = [];
  const gears: GearDef[] = [];
  const magnetRails: MagnetRailDef[] = [];
  const bridges: BridgeDef[] = [];

  const cx = 1040;
  // Protective twin pylons framing the boss platform
  const leftTop = buildBay(blocks, enemies, cx - 205, GROUND_Y, 108, 102, 20, 20, primary, secondary, escorts[0] ?? 'robo');
  const rightTop = buildBay(blocks, enemies, cx + 205, GROUND_Y, 108, 102, 20, 20, primary, secondary, escorts[1] ?? 'iron');

  // Upper turret perches
  blocks.push(blockAtBottom(cx - 205, leftTop, 36, 44, 'barrel'));
  blocks.push(blockAtBottom(cx + 205, rightTop, 36, 44, 'barrel'));

  // Boss throne bastion
  const throneH = 88;
  blocks.push(blockAtBottom(cx - 64, GROUND_Y, 22, throneH, secondary));
  blocks.push(blockAtBottom(cx + 64, GROUND_Y, 22, throneH, secondary));
  blocks.push(blockAtBottom(cx, GROUND_Y - throneH, 168, 22, 'alloy'));

  // Defensive front glass/energy shield
  blocks.push(blockAtBottom(cx - 335, GROUND_Y, 22, 118, accent));
  blocks.push(blockAtBottom(cx - 335, GROUND_Y - 118, 22, 74, 'energy'));

  // Boss Commander
  const bossScale = 1.15;
  enemies.push(
    enemyOnSurface(cx, GROUND_Y - throneH - 22, 'boss', bossScale, {
      bossName,
      hpOverride: bossHp,
      bossStage: 1,
    })
  );

  // Overhead explosive cache suspended by glass legs
  const roofY = GROUND_Y - throneH - 22 - 145;
  blocks.push(blockAtBottom(cx - 95, GROUND_Y - throneH - 22, 16, 145, 'glass'));
  blocks.push(blockAtBottom(cx + 95, GROUND_Y - throneH - 22, 16, 145, 'glass'));
  blocks.push(blockAtBottom(cx, roofY, 218, 18, primary));
  blocks.push(blockAtBottom(cx, roofY - 18, 36, 44, 'barrel'));

  if (escorts[2]) {
    enemies.push({ x: cx - 125, y: roofY - 95, type: escorts[2] });
  }
  if (escorts[3]) {
    enemies.push({ x: cx + 125, y: roofY - 95, type: escorts[3] });
  }

  // Boss arenas keep a single readable firing lane into the mandatory hoop.
  // Keep hazards in the mid/far field so they challenge aim without hijacking the gate.
  if (worldId >= 4) {
    movingPlatforms.push({
      x: 785,
      y: 470,
      w: 108,
      h: 20,
      dx: 0,
      dy: 85,
      speed: 1.35,
      material: 'energy',
    });
  }
  if (worldId === 6 || worldId === 10) {
    lavaHazards.push({ x: 755, y: GROUND_Y - 8, w: 120, h: 24 });
  }
  if (worldId === 8) {
    gravityZones.push({ x: 620, y: 420, w: 320, h: 280, gravityScale: 0.35, label: 'LOW-G' });
  }
  if (worldId === 10) {
    // Positioned past the mandatory ring so players choose whether to warp for a flank shot.
    portals.push({ id: `boss_p_${worldId}`, ax: 790, ay: 315, bx: cx + 290, by: 260, color: '#facc15' });
  }

  // Mid-field hazard — positioned beyond the hoop opening so shots can always thread the ring.
  const bossHeat = (worldId - 1) / 9;
  if (worldId >= 5) {
    magneticZones.push({ x: 870, y: 440, radius: Math.round(140 + bossHeat * 30), strength: 0.7 });
  }

  // Boss arenas field heavier machinery as the campaign escalates — clear of the hoop throat.
  if (worldId === 3 || worldId === 6 || worldId === 10) {
    crushers.push({ x: 795, y: 245, w: 68, h: 48, drop: Math.round(410 + bossHeat * 65), period: Number((3.4 - bossHeat * 0.7).toFixed(2)), phase: 0.4 });
  }
  if (worldId === 5 || worldId === 9 || worldId === 10) {
    generators.push({ x: 600, y: GROUND_Y - 48, radius: 38, hp: Math.round(160 + bossHeat * 160) });
  }
  if (worldId === 4 || worldId === 8 || worldId === 10) {
    laserGates.push({ x: 835, y: 385, w: Math.round(165 + bossHeat * 45), period: Number((3.6 - bossHeat * 0.7).toFixed(2)), phase: 0.25 });
  }
  if (worldId === 7 || worldId === 10) {
    conveyors.push({ x: 640, y: GROUND_Y - 8, w: Math.round(210 + bossHeat * 60), h: 16, speed: Math.round(48 + bossHeat * 40), dir: 1 });
  }

  // Signature expanded machinery — one readable mechanism per boss sector.
  if (worldId === 3 || worldId === 5 || worldId === 10) {
    gears.push({ x: 600, y: GROUND_Y - 112, radius: Math.round(50 + bossHeat * 12), speed: 1.7, dir: -1 });
  }
  if (worldId === 6 || worldId === 10) {
    fuelTanks.push({ x: 560, y: GROUND_Y - 24, w: 38, h: 48, hp: Math.round(90 + bossHeat * 60) });
    fuelTanks.push({ x: 690, y: GROUND_Y - 24, w: 38, h: 48, hp: Math.round(90 + bossHeat * 60) });
  }
  if (worldId === 3 || worldId === 6) {
    hooks.push({ x: 640, y: 180, length: 210, amp: 0.7, period: 2.6, phase: 0.3 });
  }
  if (worldId === 5 || worldId === 10) {
    magnetRails.push({ x: 570, y: GROUND_Y - 150, w: 190, h: 130, dir: 1, power: Math.round(800 + bossHeat * 400) });
  }
  if (worldId === 7 || worldId === 10) {
    elevators.push({ x: 660, topY: 560, bottomY: 690, w: 112, h: 18, period: 3.2, phase: 0.25 });
    steamPipes.push({ x: 605, y: GROUND_Y - 20, angle: -Math.PI / 2, reach: 150, power: 950, period: 2.2, phase: 0.4 });
  }
  if (worldId === 2 || worldId === 4) {
    bridges.push({ x: 660, y: 580, w: 200, h: 16, segments: 6, material: 'wood' });
  }

  return {
    blocks,
    enemies,
    movingPlatforms: movingPlatforms.length ? movingPlatforms : undefined,
    rotatingHazards: rotatingHazards.length ? rotatingHazards : undefined,
    magneticZones: magneticZones.length ? magneticZones : undefined,
    lavaHazards: lavaHazards.length ? lavaHazards : undefined,
    gravityZones: gravityZones.length ? gravityZones : undefined,
    portals: portals.length ? portals : undefined,
    bonusCrystals: [
      { x: cx - 205, y: leftTop - 95 },
      { x: cx + 205, y: rightTop - 95 },
    ],
    crushers: crushers.length ? crushers : undefined,
    conveyors: conveyors.length ? conveyors : undefined,
    generators: generators.length ? generators : undefined,
    laserGates: laserGates.length ? laserGates : undefined,
    fuelTanks: fuelTanks.length ? fuelTanks : undefined,
    steamPipes: steamPipes.length ? steamPipes : undefined,
    hooks: hooks.length ? hooks : undefined,
    elevators: elevators.length ? elevators : undefined,
    gears: gears.length ? gears : undefined,
    magnetRails: magnetRails.length ? magnetRails : undefined,
    bridges: bridges.length ? bridges : undefined,
  };
}

export function computeStarThresholds(blocks: LevelBlock[], enemies: LevelEnemy[], projectileCount: number): [number, number, number] {
  const enemyScore = enemies.reduce((s, e) => s + ENEMIES[e.type].score, 0);
  const blockScore = blocks.reduce((s, b) => s + MATERIALS[b.material].score, 0);
  const baseTotal = enemyScore + Math.round(blockScore * 0.48);
  const oneStar = Math.max(4000, Math.round(enemyScore * 0.85));
  const twoStar = Math.round(baseTotal + Math.max(0, projectileCount - 2) * 3500);
  const threeStar = Math.round(baseTotal + Math.max(1, projectileCount - 1) * 5500);
  return [oneStar, Math.max(oneStar + 2000, twoStar), Math.max(twoStar + 3000, threeStar)];
}
