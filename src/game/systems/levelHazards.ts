import type {
  BonusCrystal,
  BridgeDef,
  ConveyorDef,
  CrusherDef,
  ElevatorDef,
  FuelTankDef,
  GearDef,
  GeneratorDef,
  GravityZone,
  HookDef,
  LaserGateDef,
  LavaHazard,
  MagnetRailDef,
  MagneticZone,
  MovingPlatform,
  PortalPair,
  RotatingHazard,
  SteamPipeDef,
  WorldId,
} from '../types';
import { GROUND_Y, WORLD_WIDTH } from '../config/constants';
import { mulberry32 } from '../levels/worldBuilders';
import type { LevelDesign } from '../levels/levelDesigns';

/**
 * PROJECT CHAOS — DYNAMIC HAZARD CONTROLLER (Spec §6 / §7)
 *
 * Places a level's declared environmental hazards and interactive machinery. All
 * hazards sit in the APPROACH CORRIDOR (x ≈ 460–720) so they bend aim & timing
 * without ever sealing the launcher→fortress firing line — every level stays
 * winnable. Hazard intensity scales with the campaign ramp.
 *
 * Pure module: no Phaser dependency.
 */

export interface HazardBuild {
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

export interface HazardContext {
  worldId: WorldId;
  localIdx: number;
  rampT: number;
  seed: number;
  /** Level id — used to key portal identities and drop the bonus crystals. */
  id: number;
  /** Fortress anchor X (for portal exit placement). */
  anchorX: number;
}

export function buildHazardsAndMachinery(design: LevelDesign, ctx: HazardContext): HazardBuild {
  const rand = mulberry32(ctx.seed * 13 + 5);
  const heat = Math.max((ctx.localIdx - 1) / 9, ctx.rampT);
  const out: HazardBuild = {};

  // ── Environmental hazards ────────────────────────────────────────────────
  for (let i = 0; i < design.hazards.length; i++) {
    const kind = design.hazards[i];
    const lane = i * 60;
    switch (kind) {
      case 'movingPlatform':
        (out.movingPlatforms ??= []).push({
          x: 560 + lane + Math.round(rand() * 40),
          y: ctx.localIdx % 2 === 0 ? 380 : 452,
          w: 118,
          h: 22,
          dx: ctx.localIdx % 2 === 0 ? 62 : 0,
          dy: ctx.localIdx % 2 === 0 ? 0 : 96,
          speed: 1.25 + heat * 0.9,
          material: ctx.worldId >= 7 ? 'energy' : 'alloy',
        });
        break;
      case 'rotatingHazard':
        (out.rotatingHazards ??= []).push({
          x: 600 + lane,
          y: 300 + i * 40,
          w: 190,
          h: 20,
          speed: 1.1 + heat * 0.8,
        });
        break;
      case 'gravityWell':
        (out.gravityZones ??= []).push({
          x: Math.round(560 + i * 40 + rand() * 30),
          y: 408,
          w: 300,
          h: 300,
          gravityScale: i === 1 || ctx.localIdx % 3 === 0 ? -0.34 : 0.28,
          label: i === 1 || ctx.localIdx % 3 === 0 ? 'REV-G' : 'LOW-G',
        });
        break;
      case 'magneticField':
        (out.magneticZones ??= []).push({
          x: 590 + i * 34,
          y: 448 - i * 40,
          radius: Math.round(158 + heat * 46),
          strength: i % 2 === 0 ? 1.0 : -0.82,
        });
        break;
      case 'portal':
        (out.portals ??= []).push({
          id: `p_${ctx.id}_${i}`,
          ax: 520,
          ay: 400 + i * 60,
          bx: Math.min(WORLD_WIDTH - 120, ctx.anchorX + 240),
          by: 280 + i * 60,
          color: i % 2 === 0 ? '#a855f7' : '#00f0ff',
        });
        break;
      case 'lava':
        (out.lavaHazards ??= []).push({
          x: 470 + i * 70,
          y: GROUND_Y - 8,
          w: Math.round(112 + heat * 42),
          h: 24,
        });
        break;
    }
  }

  // ── Interactive machinery ────────────────────────────────────────────────
  for (let i = 0; i < design.machines.length; i++) {
    const kind = design.machines[i];
    const lane = i * 58;
    switch (kind) {
      case 'crusher':
        (out.crushers ??= []).push({
          x: 545 + lane,
          y: 250,
          w: 66,
          h: 46,
          drop: Math.round(430 + heat * 90),
          period: Number((3.5 - heat * 1.0).toFixed(2)),
          phase: (ctx.localIdx % 5) * 0.55,
        });
        break;
      case 'conveyor':
        (out.conveyors ??= []).push({
          x: 560 + lane,
          y: GROUND_Y - 8,
          w: Math.round(190 + heat * 80),
          h: 16,
          speed: Math.round(42 + heat * 48),
          dir: ctx.localIdx % 2 === 0 ? 1 : -1,
        });
        break;
      case 'generator':
        (out.generators ??= []).push({
          x: 500 + i * 68,
          y: GROUND_Y - 46,
          radius: 32,
          hp: Math.round(120 + heat * 150),
        });
        break;
      case 'laserGate':
        (out.laserGates ??= []).push({
          x: 565 + lane,
          y: 420 - (ctx.localIdx % 3) * 30,
          w: Math.round(190 + heat * 90),
          period: Number((3.6 - heat * 1.1).toFixed(2)),
          phase: (ctx.localIdx % 4) * 0.5,
        });
        break;
      case 'fuelTank':
        (out.fuelTanks ??= []).push({
          x: 468 + i * 52,
          y: GROUND_Y - 24,
          w: 38,
          h: 48,
          hp: Math.round(80 + heat * 60),
        });
        break;
      case 'steamPipe':
        (out.steamPipes ??= []).push({
          x: 505 + lane,
          y: GROUND_Y - 20,
          angle: -Math.PI / 2,
          reach: 150,
          power: Math.round(700 + heat * 500),
          period: Number((2.6 - heat * 0.6).toFixed(2)),
          phase: (ctx.localIdx % 3) * 0.4,
        });
        break;
      case 'hook':
        (out.hooks ??= []).push({
          x: 585 + lane,
          y: 170,
          length: 210,
          amp: 0.72,
          period: Number((2.8 - heat * 0.7).toFixed(2)),
          phase: (ctx.localIdx % 4) * 0.35,
        });
        break;
      case 'elevator':
        (out.elevators ??= []).push({
          x: 620 + lane,
          topY: 560,
          bottomY: 690,
          w: 112,
          h: 18,
          period: Number((3.6 - heat * 0.9).toFixed(2)),
          phase: (ctx.localIdx % 3) * 0.3,
        });
        break;
      case 'gear':
        (out.gears ??= []).push({
          x: 548 + lane,
          y: GROUND_Y - 110,
          radius: Math.round(48 + heat * 14),
          speed: 1.7,
          dir: ctx.localIdx % 2 === 0 ? 1 : -1,
        });
        break;
      case 'magnetRail':
        (out.magnetRails ??= []).push({
          x: 515 + i * 40,
          y: GROUND_Y - 150,
          w: 190,
          h: 130,
          dir: ctx.localIdx % 2 === 0 ? 1 : -1,
          power: Math.round(700 + heat * 500),
        });
        break;
      case 'bridge':
        (out.bridges ??= []).push({
          x: 620 + lane,
          y: 580,
          w: 210,
          h: 16,
          segments: 6,
          material: 'wood',
        });
        break;
    }
  }

  // ── Bonus crystals — always present so 'crystals' objectives + the bonus
  //    objective are always achievable, and every level has a collectible. ────
  const crystals: BonusCrystal[] = [
    { x: Math.round(520 + (ctx.localIdx % 3) * 30), y: 300 },
    { x: Math.round(Math.min(WORLD_WIDTH - 150, ctx.anchorX + 170)), y: 210 },
  ];
  out.bonusCrystals = crystals;

  return out;
}
