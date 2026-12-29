import type { EnemyAiRole, LevelEnemy, WorldId } from '../types';

/**
 * PROJECT CHAOS — ENEMY AI SYSTEM
 *
 * Owns the defenders' combat personalities. Two responsibilities:
 *
 *   1. Deterministic role assignment — the same level always fields the same
 *      mix of roles, and new archetypes (hunter, guardian, saboteur, commander)
 *      unlock progressively by world so difficulty ramps transparently rather
 *      than spiking. Bosses stay role-less (their own multi-phase logic).
 *
 *   2. A single, data-driven tuning table — detection ranges, action cooldowns,
 *      steering impulses and effect radii/durations for every role — so the
 *      arena applies configuration instead of scattering magic numbers.
 *
 * Pure module: no Phaser dependency, fully unit-testable.
 */

export interface AiRoleConfig {
  /** Detection / engagement range in px (scouts use it as their lane elbow). */
  detect: number;
  /** Wider detection the role uses when the CombatDirector is on INTERCEPT. */
  detectPressure: number;
  /** Base seconds between the role's periodic actions. */
  cooldown: number;
  /** Shorter cooldown used under director pressure (ADAPT / SUPPRESS). */
  cooldownPressure: number;
  /** Steering impulse magnitude along the primary axis. */
  force: number;
  /** Secondary-axis impulse magnitude (chase roles steer on both axes). */
  forceY: number;
  /** Radius of the role's area effect (shield / rally / repair). */
  radius: number;
  /** Duration in seconds of the role's effect (shield window / ability jam). */
  duration: number;
  /** Scale on the role's payload: intercept damage, rally tempo, repair share. */
  factor: number;
}

export const AI_ROLE_CONFIG: Record<EnemyAiRole, AiRoleConfig> = {
  scout: {
    detect: 560,
    detectPressure: 560,
    cooldown: 0,
    cooldownPressure: 0,
    force: 0.0011,
    forceY: 0,
    radius: 0,
    duration: 0,
    factor: 0,
  },
  hunter: {
    detect: 215,
    detectPressure: 305,
    cooldown: 1.3,
    cooldownPressure: 1.3,
    force: 0.0016,
    forceY: 0.001,
    radius: 0,
    duration: 0,
    factor: 0.7,
  },
  guardian: {
    detect: 0,
    detectPressure: 0,
    cooldown: 4.6,
    cooldownPressure: 3.2,
    force: 0,
    forceY: 0,
    radius: 230,
    duration: 3,
    factor: 0,
  },
  saboteur: {
    detect: 0,
    detectPressure: 0,
    cooldown: 7.5,
    cooldownPressure: 4.6,
    force: 0,
    forceY: 0,
    radius: 0,
    duration: 3.2,
    factor: 0,
  },
  commander: {
    detect: 0,
    detectPressure: 0,
    cooldown: 5,
    cooldownPressure: 5,
    force: 0,
    forceY: 0,
    radius: 300,
    duration: 0,
    factor: 0.4,
  },
  engineer: {
    detect: 0,
    detectPressure: 0,
    cooldown: 3.4,
    cooldownPressure: 3.4,
    force: 0,
    forceY: 0,
    radius: 280,
    duration: 0,
    factor: 0.25,
  },
  sniper: {
    detect: 0,
    detectPressure: 0,
    cooldown: 0,
    cooldownPressure: 0,
    force: 0,
    forceY: 0,
    radius: 0,
    duration: 0,
    factor: 0,
  },
};

export function roleConfig(role: EnemyAiRole): AiRoleConfig {
  return AI_ROLE_CONFIG[role];
}

/** The role's action cooldown, tightened while the director is pressing. */
export function roleCooldown(role: EnemyAiRole, pressure: boolean): number {
  const c = AI_ROLE_CONFIG[role];
  return pressure ? c.cooldownPressure : c.cooldown;
}

/**
 * Give defenders combat personalities deterministically so the same level always
 * fields the same mix of roles, unlocking archetypes progressively by world.
 * At most one commander per level; bosses stay role-less.
 */
export function assignAiRoles(enemies: LevelEnemy[], worldId: WorldId, rampT: number): void {
  let groundIdx = 0;
  let hasCommander = false;
  for (const e of enemies) {
    if (e.type === 'boss') continue;
    const flying = e.type === 'drone';
    const roll = (groundIdx * 11 + worldId * 17 + Math.round(rampT * 100)) % 24;
    if (worldId >= 8 && !hasCommander && roll === 15) {
      e.aiRole = 'commander';
      hasCommander = true;
    } else if (!flying && worldId >= 4 && roll < 3) {
      e.aiRole = 'sniper';
    } else if (!flying && worldId >= 6 && roll >= 3 && roll < 6) {
      e.aiRole = 'engineer';
    } else if (!flying && worldId >= 3 && roll >= 6 && roll < 10) {
      e.aiRole = 'hunter';
    } else if (worldId >= 5 && roll >= 10 && roll < 13) {
      e.aiRole = 'guardian';
    } else if (!flying && worldId >= 7 && roll >= 13 && roll < 16) {
      e.aiRole = 'saboteur';
    } else if (roll >= 16 && roll < 20) {
      e.aiRole = 'scout';
    }
    groundIdx++;
  }
}
