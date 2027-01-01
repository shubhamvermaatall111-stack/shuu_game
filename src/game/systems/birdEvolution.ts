import type { ProjectileSpec } from '../types';

/**
 * PROJECT CHAOS — BIRD EVOLUTION SYSTEM
 *
 * Owns everything about a bird's growth curve: the three named forms, the XP
 * economy that unlocks them, and the per-stage multipliers layered on top of a
 * bird's STAR stats. Kept pure and Phaser-free so the Evolution Lab UI, the
 * save store and the arena all read from one identical source of truth.
 *
 * The four STAR stats shown in the Bird Collection screen are the single source
 * of truth for how each bird actually performs, so none of them is cosmetic.
 * Every value is normalised against the roster average, so 1.0 is an average
 * bird and the spread gives each one a distinct in-arena personality:
 *   POWER   -> launch force + signature-ability damage (heavy hitters fling hard)
 *   BLAST   -> signature-ability radius / range (bigger bar = bigger area)
 *   CONTROL -> holds its line against crosswind & field drift while airborne
 *   SPEED   -> launch velocity (applied separately through `speedMultiplier`)
 */

export interface BirdTuning {
  /** Above-average POWER birds launch harder and hit harder. */
  power: number;
  /** Above-average BLAST birds cover a wider ability area. */
  blast: number;
  /** Drift multiplier — <1 means the bird resists wind & field push. */
  drift: number;
  /** True once the bird is fully evolved (OMEGA form) — unlocks its ultimate. */
  omega: boolean;
}

/**
 * Every bird climbs INITIAL → ADVANCED → OMEGA form by spending earned XP in
 * the Evolution Lab. Each stage is a real gameplay buff layered on top of the
 * STAR-stat tuning, so an evolved bird visibly out-performs its base form
 * (harder launch, bigger/harder abilities, less drift).
 */
export const BIRD_STAGE_NAMES = ['INITIAL FORM', 'ADVANCED FORM', 'OMEGA FORM'] as const;
/** XP a bird must earn (and spend) to reach stage 2 and stage 3 respectively. */
export const BIRD_EVOLVE_XP: [number, number] = [520, 1600];
/** XP granted per shot fired / per ability used / per win, per bird. */
export const BIRD_XP_PER_SHOT = 26;
export const BIRD_XP_PER_ABILITY = 44;
export const BIRD_XP_PER_WIN = 90;
/** Per-stage multipliers applied on top of the base STAR-stat tuning. */
const STAGE_POWER_MULT = [1, 1.16, 1.36];
const STAGE_BLAST_MULT = [1, 1.2, 1.45];
const STAGE_CTRL_MULT = [1, 1.18, 1.4];
const STAGE_ENERGY_MULT = [1, 1.15, 1.35];

/** Unique maximum energy pool for a given bird spec and evolution stage. */
export function birdMaxEnergy(spec: ProjectileSpec, stage: number = 1): number {
  const idx = clampBirdStage(stage) - 1;
  return Math.round(spec.energy * STAGE_ENERGY_MULT[idx]);
}

/** Clamp any stage input to a valid 1..3 form. */
export function clampBirdStage(stage: number): number {
  return Math.max(1, Math.min(3, Math.round(stage)));
}

/** XP currently required to evolve out of `stage` (Infinity at OMEGA). */
export function birdStageXpNeeded(stage: number): number {
  if (stage <= 1) return BIRD_EVOLVE_XP[0];
  if (stage === 2) return BIRD_EVOLVE_XP[1];
  return Number.POSITIVE_INFINITY;
}

export function birdTuning(spec: ProjectileSpec, stage: number = 1): BirdTuning {
  const s = spec.stats;
  const idx = clampBirdStage(stage) - 1;
  return {
    power: Number(((s.power / 82) * STAGE_POWER_MULT[idx]).toFixed(3)),
    blast: Number(((s.radius / 80) * STAGE_BLAST_MULT[idx]).toFixed(3)),
    drift: Number((((1.7 - s.control * 0.0085)) / STAGE_CTRL_MULT[idx]).toFixed(3)),
    omega: idx === 2,
  };
}
