import type { EnemyType, ProjectileType } from '../types';

/**
 * PROJECT CHAOS — BOSS CONTROLLER
 *
 * Turns each world's warlord into a genuine multi-stage encounter instead of a
 * bigger health bar. Bosses now have:
 *   • destructible ARMOUR that must be stripped before damage lands fully,
 *   • temporary VULNERABILITY WINDOWS that reward well-timed focus fire,
 *   • per-phase attack escalation,
 *   • reinforcements summoned on each phase break,
 *   • a unique WEAKNESS bird and a bird it RESISTS, and
 *   • adaptive learning — leaning on one bird makes the boss harden against it.
 *
 * Pure logic: the arena feeds it damage + time and reads back damage multipliers
 * and events, so nothing here touches Phaser.
 */
export interface BossPhaseDef {
  /** Display name, e.g. "ARMOURED HULL". */
  name: string;
  /** HP fraction at/below which this phase starts (1 = opening phase). */
  hpFloor: number;
  /** Armour pool for this phase as a fraction of the phase's health span. */
  armor: number;
  /** Attack-cadence multiplier for this phase. */
  fireMult: number;
  /** Toast shown when the phase begins. */
  label: string;
  /** Escorts summoned when the phase begins. */
  reinforcement: EnemyType[];
}

export interface BossArchetype {
  key: string;
  name: string;
  /** Bird that exploits this boss for bonus damage. */
  weakness: ProjectileType;
  /** Bird this boss partially resists. */
  resistant: ProjectileType;
  intro: string;
  defeat: string;
  /** Ordered from full health down to the final stand. */
  phases: BossPhaseDef[];
}

export interface BossEvents {
  /** A new phase just began. */
  phaseChanged: boolean;
  /** Armour of the current phase just shattered — damage window open. */
  openedWindow: boolean;
  /** Escorts to spawn (only populated on a phase change). */
  reinforcement: EnemyType[] | null;
}

/** Base archetypes keyed by world. Names/themes follow the world identity. */
const WORLD_BOSSES: Record<number, BossArchetype> = {
  1: {
    key: 'neon-overseer',
    name: 'NEON OVERSEER',
    weakness: 'nuclear',
    resistant: 'plasma',
    intro: 'OVERSEER ONLINE — hull synchronised',
    defeat: 'OVERSEER OFFLINE',
    phases: [
      { name: 'PATROL PROTOCOL', hpFloor: 1, armor: 0.22, fireMult: 1, label: 'PHASE 1 — PATROL PROTOCOL', reinforcement: [] },
      { name: 'COMBAT PROTOCOL', hpFloor: 0.5, armor: 0.3, fireMult: 1.25, label: 'PHASE 2 — COMBAT PROTOCOL', reinforcement: ['robo'] },
    ],
  },
  2: {
    key: 'prism-warden',
    name: 'PRISM WARDEN',
    weakness: 'drill',
    resistant: 'frost',
    intro: 'PRISM WARDEN REFRACTING',
    defeat: 'WARDEN SHATTERED',
    phases: [
      { name: 'GEODE GUARD', hpFloor: 1, armor: 0.26, fireMult: 1, label: 'PHASE 1 — GEODE GUARD', reinforcement: [] },
      { name: 'REFRACTION', hpFloor: 0.62, armor: 0.3, fireMult: 1.2, label: 'PHASE 2 — REFRACTION', reinforcement: ['shield'] },
      { name: 'PRISM OVERLOAD', hpFloor: 0.28, armor: 0.34, fireMult: 1.45, label: 'FINAL PHASE — PRISM OVERLOAD', reinforcement: ['drone', 'robo'] },
    ],
  },
  3: {
    key: 'iron-colossus',
    name: 'IRON COLOSSUS',
    weakness: 'lightning',
    resistant: 'sonic',
    intro: 'COLOSSUS AWAKENS — plating locked',
    defeat: 'COLOSSUS TOPPLED',
    phases: [
      { name: 'PLATED HULL', hpFloor: 1, armor: 0.34, fireMult: 1.05, label: 'PHASE 1 — PLATED HULL', reinforcement: [] },
      { name: 'FOUNDRY FURY', hpFloor: 0.55, armor: 0.34, fireMult: 1.3, label: 'PHASE 2 — FOUNDRY FURY', reinforcement: ['explosive'] },
      { name: 'MELTDOWN', hpFloor: 0.25, armor: 0.3, fireMult: 1.5, label: 'FINAL PHASE — MELTDOWN', reinforcement: ['iron', 'robo'] },
    ],
  },
  4: {
    key: 'frost-overlord',
    name: 'FROST OVERLORD',
    weakness: 'nuclear',
    resistant: 'frost',
    intro: 'OVERLORD CROWNED IN ICE',
    defeat: 'OVERLORD THAWED',
    phases: [
      { name: 'ICE BARRIER', hpFloor: 1, armor: 0.3, fireMult: 1, label: 'PHASE 1 — ICE BARRIER', reinforcement: [] },
      { name: 'BLIZZARD', hpFloor: 0.5, armor: 0.32, fireMult: 1.3, label: 'PHASE 2 — BLIZZARD', reinforcement: ['ice'] },
    ],
  },
  5: {
    key: 'storm-emperor',
    name: 'STORM EMPEROR',
    weakness: 'drill',
    resistant: 'magnetic',
    intro: 'EMPEROR SURGES WITH ION CHARGE',
    defeat: 'EMPEROR GROUNDED',
    phases: [
      { name: 'COIL GUARD', hpFloor: 1, armor: 0.28, fireMult: 1.1, label: 'PHASE 1 — COIL GUARD', reinforcement: [] },
      { name: 'ION STORM', hpFloor: 0.6, armor: 0.3, fireMult: 1.35, label: 'PHASE 2 — ION STORM', reinforcement: ['magnetic'] },
      { name: 'THUNDERHEAD', hpFloor: 0.3, armor: 0.32, fireMult: 1.5, label: 'FINAL PHASE — THUNDERHEAD', reinforcement: ['drone', 'magnetic'] },
    ],
  },
  6: {
    key: 'magma-tyrant',
    name: 'MAGMA TYRANT',
    weakness: 'frost',
    resistant: 'nuclear',
    intro: 'TYRANT RISES FROM THE CONDUIT',
    defeat: 'TYRANT EXTINGUISHED',
    phases: [
      { name: 'SLAG ARMOUR', hpFloor: 1, armor: 0.32, fireMult: 1.1, label: 'PHASE 1 — SLAG ARMOUR', reinforcement: [] },
      { name: 'CORE ERUPTION', hpFloor: 0.5, armor: 0.34, fireMult: 1.4, label: 'PHASE 2 — CORE ERUPTION', reinforcement: ['explosive', 'explosive'] },
    ],
  },
  7: {
    key: 'quantum-sovereign',
    name: 'QUANTUM SOVEREIGN',
    weakness: 'magnetic',
    resistant: 'lightning',
    intro: 'SOVEREIGN PHASES INTO REALITY',
    defeat: 'SOVEREIGN COLLAPSED',
    phases: [
      { name: 'PHASE VEIL', hpFloor: 1, armor: 0.3, fireMult: 1.15, label: 'PHASE 1 — PHASE VEIL', reinforcement: [] },
      { name: 'TIME SHEAR', hpFloor: 0.66, armor: 0.3, fireMult: 1.35, label: 'PHASE 2 — TIME SHEAR', reinforcement: ['invisible'] },
      { name: 'SINGULARITY', hpFloor: 0.33, armor: 0.32, fireMult: 1.55, label: 'FINAL PHASE — SINGULARITY', reinforcement: ['invisible', 'drone'] },
    ],
  },
  8: {
    key: 'titan-dominion',
    name: 'TITAN DOMINION',
    weakness: 'drill',
    resistant: 'sonic',
    intro: 'DOMINION ACCELERATES TO WARTIME',
    defeat: 'DOMINION FALLEN',
    phases: [
      { name: 'BULWARK', hpFloor: 1, armor: 0.24, fireMult: 1.05, label: 'PHASE 1 — BULWARK', reinforcement: [] },
      { name: 'SIEGE MODE', hpFloor: 0.55, armor: 0.24, fireMult: 1.25, label: 'PHASE 2 — SIEGE MODE', reinforcement: ['titan'] },
      { name: 'OMEGA ARMAMENT', hpFloor: 0.25, armor: 0.24, fireMult: 1.4, label: 'FINAL PHASE — OMEGA ARMAMENT', reinforcement: ['titan', 'shield'] },
    ],
  },
  9: {
    key: 'void-leviathan',
    name: 'VOID LEVIATHAN',
    weakness: 'lightning',
    resistant: 'blackhole',
    intro: 'LEVIATHAN TEARS THROUGH THE RIFT',
    defeat: 'LEVIATHAN CONSUMED',
    phases: [
      { name: 'RIFT HIDE', hpFloor: 1, armor: 0.2, fireMult: 1.05, label: 'PHASE 1 — RIFT HIDE', reinforcement: [] },
      { name: 'GRAVITY MAW', hpFloor: 0.6, armor: 0.22, fireMult: 1.25, label: 'PHASE 2 — GRAVITY MAW', reinforcement: ['magnetic'] },
      { name: 'EVENT HORIZON', hpFloor: 0.3, armor: 0.24, fireMult: 1.4, label: 'FINAL PHASE — EVENT HORIZON', reinforcement: ['invisible', 'magnetic'] },
    ],
  },
  10: {
    key: 'omega-prime',
    name: 'OMEGA PRIME',
    weakness: 'nuclear',
    resistant: 'plasma',
    intro: 'OMEGA PRIME — ADAPTIVE COMBAT MACHINE',
    defeat: 'OMEGA PRIME TERMINATED',
    phases: [
      { name: 'ADAPTIVE SHELL', hpFloor: 1, armor: 0.2, fireMult: 1.1, label: 'PHASE 1 — ADAPTIVE SHELL', reinforcement: [] },
      { name: 'WAR PROTOCOL', hpFloor: 0.7, armor: 0.2, fireMult: 1.25, label: 'PHASE 2 — WAR PROTOCOL', reinforcement: ['titan'] },
      { name: 'OVERDRIVE', hpFloor: 0.4, armor: 0.22, fireMult: 1.35, label: 'PHASE 3 — OVERDRIVE', reinforcement: ['shield', 'drone'] },
      { name: 'FINAL STAND', hpFloor: 0.16, armor: 0.24, fireMult: 1.45, label: 'FINAL PHASE — FINAL STAND', reinforcement: ['titan', 'explosive'] },
    ],
  },
};

/** Resolve the boss archetype for a world (falls back to the world-1 overseer). */
export function bossArchetypeFor(worldId: number): BossArchetype {
  return WORLD_BOSSES[worldId] ?? WORLD_BOSSES[1];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Drives a single boss encounter. Feeding it the boss's live HP + delta time
 * yields phase transitions, vulnerability windows and reinforcement calls.
 */
export class BossController {
  private readonly maxHp: number;
  private readonly arch: BossArchetype;
  private phaseIdx = 0;
  private armorHp = 0;
  private armorMax = 0;
  private vulnTimer = 0;
  /** Per-bird resistance built up as the boss learns repeated patterns. */
  private resistBonus: Partial<Record<ProjectileType, number>> = {};
  private lastType: ProjectileType | null = null;
  private sameTypeStreak = 0;
  private pendingReinforcement: EnemyType[] = [];
  private windowFlagged = false;

  constructor(arch: BossArchetype, maxHp: number) {
    this.arch = arch;
    this.maxHp = Math.max(1, maxHp);
    this.armorMax = this.phaseSpan(0) * arch.phases[0].armor;
    this.armorHp = this.armorMax;
  }

  /** HP span covered by phase `i` (from its own floor down to the next one). */
  private phaseSpan(i: number): number {
    const top = this.arch.phases[i].hpFloor;
    const bottom = i < this.arch.phases.length - 1 ? this.arch.phases[i + 1].hpFloor : 0;
    return Math.max(0, (top - bottom) * this.maxHp);
  }

  get archetype(): BossArchetype {
    return this.arch;
  }

  get phaseCount(): number {
    return this.arch.phases.length;
  }

  /** 1-based phase number for the HUD. */
  get phaseNumber(): number {
    return this.phaseIdx + 1;
  }

  get phaseName(): string {
    return this.arch.phases[this.phaseIdx].name;
  }

  get fireMultiplier(): number {
    return this.arch.phases[this.phaseIdx].fireMult;
  }

  get vulnerable(): boolean {
    return this.vulnTimer > 0;
  }

  get armored(): boolean {
    return this.armorHp > 0;
  }

  /** 0..1 remaining armour of the current phase (for the armour bar). */
  get armorRatio(): number {
    return this.armorMax > 0 ? clamp(this.armorHp / this.armorMax, 0, 1) : 0;
  }

  /**
   * Damage multiplier for an incoming bird. Armour halves damage, a broken
   * window amplifies it, the boss's weakness/resistance shift it, and repeated
   * identical attacks make the boss harden.
   */
  damageMultiplier(type: ProjectileType): number {
    let mult = 1;
    if (this.armorHp > 0) mult *= 0.5;
    if (this.vulnTimer > 0) mult *= 1.6;
    if (type === this.arch.weakness) mult *= 1.45;
    if (type === this.arch.resistant) mult *= 0.72;
    mult *= 1 - (this.resistBonus[type] ?? 0);
    return Math.max(0.15, mult);
  }

  /** Record a resolved hit so the boss can learn the player's habits. */
  recordHit(type: ProjectileType, damage: number): void {
    if (type === this.lastType) this.sameTypeStreak++;
    else {
      this.lastType = type;
      this.sameTypeStreak = 1;
    }
    // Learning: hammering with one bird makes the boss progressively resistant.
    if (this.sameTypeStreak >= 4) {
      const cur = this.resistBonus[type] ?? 0;
      this.resistBonus[type] = Math.min(0.4, cur + 0.05);
    }
    // Armour absorbs damage before it reaches the hull.
    if (this.armorHp > 0) this.armorHp = Math.max(0, this.armorHp - damage * 0.8);
    if (this.armorHp <= 0 && this.vulnTimer <= 0) this.vulnTimer = 5; // window opens
  }

  /** Re-evaluate phase from live HP; returns events for the arena to act on. */
  update(dt: number, hp: number): BossEvents {
    if (this.vulnTimer > 0) this.vulnTimer = Math.max(0, this.vulnTimer - dt);

    const hpFrac = clamp(hp / this.maxHp, 0, 1);
    let phaseChanged = false;
    while (this.phaseIdx < this.arch.phases.length - 1 && hpFrac <= this.arch.phases[this.phaseIdx + 1].hpFloor) {
      this.phaseIdx++;
      phaseChanged = true;
      const def = this.arch.phases[this.phaseIdx];
      this.armorMax = this.phaseSpan(this.phaseIdx) * def.armor;
      this.armorHp = this.armorMax;
      if (def.reinforcement.length) this.pendingReinforcement = [...def.reinforcement];
    }

    const reinforcement = this.pendingReinforcement.length ? this.pendingReinforcement : null;
    this.pendingReinforcement = [];
    return { phaseChanged, openedWindow: false, reinforcement };
  }

  /** Call when the armour of the current phase shatters (for a one-off VFX). */
  consumeWindowOpened(): boolean {
    if (this.vulnTimer > 0 && !this.windowFlagged) {
      this.windowFlagged = true;
      return true;
    }
    if (this.vulnTimer <= 0) this.windowFlagged = false;
    return false;
  }
}
