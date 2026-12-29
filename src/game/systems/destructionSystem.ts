import type { MaterialType } from '../types';

/**
 * PROJECT CHAOS — DESTRUCTION SYSTEM
 *
 * Material-specific destruction behaviour. Each material responds to force in a
 * genuinely different way, so two structurally identical fortresses built from
 * different materials break apart completely differently:
 *
 *   wood    — splinters, easy to snap (especially once cracked)
 *   glass   — shatters violently and easily
 *   metal   — bends and resists, but conducts electricity into neighbours
 *   stone   — cracks then collapses under its own weight
 *   crystal — resilient and energy-reflective
 *   alloy   — the toughest shell; barely yields
 *   energy  — volatile, reacts to abilities
 *   barrel  — explosive, cluster-detonates nearby blocks
 *
 * Pure/data-driven: the arena asks for a material profile and applies it to its
 * real damage + debris code. No Phaser dependency.
 */
export interface DestructionProfile {
  /** Multiplier applied to incoming damage against this material. */
  damageMultiplier: number;
  /** Extra damage multiplier once the block is already cracked (brittleness). */
  crackedMultiplier: number;
  /** Debris pieces thrown when the block is destroyed. */
  fragments: number;
  /** Conducts electricity — extends lightning/EMP chains through it. */
  conductive: boolean;
  /** Reflects energy — partially resists energy-based birds. */
  reflective: boolean;
  /** Neighbours damaged when this block explodes (0 = not explosive). */
  chainRadius: number;
}

export const MATERIAL_DESTRUCTION: Record<MaterialType, DestructionProfile> = {
  wood: { damageMultiplier: 1.25, crackedMultiplier: 1.35, fragments: 5, conductive: false, reflective: false, chainRadius: 0 },
  glass: { damageMultiplier: 1.4, crackedMultiplier: 1.3, fragments: 8, conductive: false, reflective: false, chainRadius: 0 },
  metal: { damageMultiplier: 0.82, crackedMultiplier: 1.15, fragments: 3, conductive: true, reflective: false, chainRadius: 0 },
  stone: { damageMultiplier: 1.0, crackedMultiplier: 1.3, fragments: 6, conductive: false, reflective: false, chainRadius: 0 },
  crystal: { damageMultiplier: 0.95, crackedMultiplier: 1.1, fragments: 7, conductive: false, reflective: true, chainRadius: 0 },
  alloy: { damageMultiplier: 0.72, crackedMultiplier: 1.1, fragments: 4, conductive: true, reflective: false, chainRadius: 0 },
  energy: { damageMultiplier: 1.1, crackedMultiplier: 1.25, fragments: 6, conductive: true, reflective: false, chainRadius: 0 },
  barrel: { damageMultiplier: 1.15, crackedMultiplier: 1.2, fragments: 9, conductive: false, reflective: false, chainRadius: 200 },
};

export function destructionProfile(material: MaterialType): DestructionProfile {
  return MATERIAL_DESTRUCTION[material] ?? MATERIAL_DESTRUCTION.stone;
}

/**
 * Effective incoming-damage scale for a block, combining the material profile
 * with the brittleness bonus a cracked block suffers.
 */
export function blockDamageScale(material: MaterialType, cracked: boolean): number {
  const p = destructionProfile(material);
  return cracked ? p.damageMultiplier * p.crackedMultiplier : p.damageMultiplier;
}

/** True when the material carries an electric charge into its neighbours. */
export function isConductive(material: MaterialType): boolean {
  return destructionProfile(material).conductive;
}
