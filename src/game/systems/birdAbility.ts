import type { ProjectileType } from '../types';

/**
 * PROJECT CHAOS — BIRD ABILITY SYSTEM
 *
 * The signature mid-flight ability is the heart of the arsenal: every bird has a
 * distinct power the player triggers with a tap after launch. This module owns
 * the *identity* of those abilities — the combat callout shouted across the
 * arena and the accent colour its VFX reads in — so the arena, the collection
 * screen and the Evolution Lab all describe an ability the same way instead of
 * scattering string literals through the scene.
 *
 * The mechanical numbers (radius, damage, forces) stay with the physics that
 * consume them; this is purely the shared, human-facing layer. Pure module: no
 * Phaser dependency, fully unit-testable.
 */

export interface AbilityDef {
  /** Uppercase callout rendered as floating text at the trigger point. */
  shout: string;
  /** Accent colour driving the ability's callout and signature VFX. */
  accent: string;
}

export const ABILITY_DEFS: Record<ProjectileType, AbilityDef> = {
  plasma: { shout: 'HYPER DASH!', accent: '#00f0ff' },
  nuclear: { shout: 'CORE DETONATE!', accent: '#bef264' },
  lightning: { shout: 'CHAIN BOLT!', accent: '#60a5fa' },
  magnetic: { shout: 'FLUX PULSE!', accent: '#c084fc' },
  frost: { shout: 'CRYO BURST!', accent: '#7dd3fc' },
  sonic: { shout: 'SONIC BLAST!', accent: '#fb923c' },
  drill: { shout: 'OVERDRIVE BORE!', accent: '#facc15' },
  blackhole: { shout: 'EVENT HORIZON!', accent: '#c084fc' },
  // Elite birds — unlocked through campaign progression.
  phantom: { shout: 'PHASE CLOAK!', accent: '#a5b4fc' },
  titan: { shout: 'SEISMIC SLAM!', accent: '#fdba74' },
  nova: { shout: 'STAR SPLIT!', accent: '#fde68a' },
  gravity: { shout: 'SINGULARITY WELL!', accent: '#c084fc' },
  chrono: { shout: 'TIME DILATION!', accent: '#5eead4' },
  mirage: { shout: 'MIRAGE FIELD!', accent: '#93c5fd' },
  emp: { shout: 'EMP BURST!', accent: '#67e8f9' },
  meteor: { shout: 'METEOR STRIKE!', accent: '#fca5a5' },
};

export function abilityDef(type: ProjectileType): AbilityDef {
  return ABILITY_DEFS[type];
}

/** The arena callout for a bird's signature ability. */
export function abilityShout(type: ProjectileType): string {
  return ABILITY_DEFS[type].shout;
}

/** The accent colour for a bird's signature ability VFX. */
export function abilityAccent(type: ProjectileType): string {
  return ABILITY_DEFS[type].accent;
}
