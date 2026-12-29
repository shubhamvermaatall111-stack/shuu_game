import type { EnemyAiRole, WorldId } from '../types';

/**
 * PROJECT CHAOS — ENEMY WEAPONS SYSTEM (§5)
 *
 * The defenders' offensive arsenal. Until now every counter-battery turret
 * lobbed the same ballistic mortar shell, which made enemy fire predictable.
 * This module is the single, data-driven source for the ten weapon systems the
 * spec calls for, so a turret's threat reads differently from world to world:
 *
 *   MORTAR        artillery arc      (World 1+)
 *   PLASMA        fast flat bolt     (World 1+)
 *   LASER         telegraphed beam   (World 2+)
 *   SHOCKWAVE     expanding ring     (World 3+)
 *   MAGNETIC      pull trap          (World 5+)
 *   MISSILE       guided homing      (World 4+)
 *   INTERCEPTOR   bird-seeking       (World 3+)
 *   DRONE SWARM   multi-spawn        (World 3+)
 *   EMP PULSE     launcher shutdown  (World 6+)
 *   SHIELD GEN    ally shield aura   (World 5+)
 *
 * Every weapon carries a warning window so the player always has a fair chance
 * to react (§5 / §16: "reasonable reaction windows … never unavoidable").
 * Deterministic selection keeps a given level's loadout reproducible (§17).
 * Pure module: no Phaser dependency, fully unit-testable.
 */

export type EnemyWeaponId =
  | 'mortar'
  | 'plasma'
  | 'missile'
  | 'laser'
  | 'droneSwarm'
  | 'emp'
  | 'shockwave'
  | 'magnetic'
  | 'shieldGen'
  | 'interceptor';

export interface EnemyWeaponDef {
  id: EnemyWeaponId;
  /** Display name surfaced on the HUD threat readout. */
  name: string;
  /** Accent colour for the weapon's telegraph and projectile. */
  color: string;
  /** Damage as a multiplier on the level's calibrated shell damage. */
  damage: number;
  /** Seconds of visible warning before the attack can land. */
  warning: number;
  /** True for attacks that steer toward a moving target. */
  homing: boolean;
  /** True for turrets that buff allies instead of dealing damage. */
  support: boolean;
  /** Earliest world the weapon may appear in (transparent ramp). */
  minWorld: WorldId;
  /** Roles that field this weapon preferentially (empty = any turret). */
  roles: EnemyAiRole[];
}

export const ENEMY_WEAPONS: Record<EnemyWeaponId, EnemyWeaponDef> = {
  mortar: {
    id: 'mortar',
    name: 'MORTAR',
    color: '#f43f5e',
    damage: 1,
    warning: 1.6,
    homing: false,
    support: false,
    minWorld: 1,
    roles: [],
  },
  plasma: {
    id: 'plasma',
    name: 'PLASMA CANNON',
    color: '#22d3ee',
    damage: 1.15,
    warning: 0.9,
    homing: false,
    support: false,
    minWorld: 1,
    roles: [],
  },
  laser: {
    id: 'laser',
    name: 'LASER TURRET',
    color: '#f87171',
    damage: 1.1,
    warning: 1.1,
    homing: false,
    support: false,
    minWorld: 2,
    roles: ['sniper'],
  },
  shockwave: {
    id: 'shockwave',
    name: 'SHOCKWAVE GENERATOR',
    color: '#fbbf24',
    damage: 1.0,
    warning: 1.3,
    homing: false,
    support: false,
    minWorld: 3,
    roles: ['engineer'],
  },
  interceptor: {
    id: 'interceptor',
    name: 'INTERCEPTOR',
    color: '#fb923c',
    damage: 0.85,
    warning: 0.8,
    homing: true,
    support: false,
    minWorld: 3,
    roles: ['hunter'],
  },
  droneSwarm: {
    id: 'droneSwarm',
    name: 'DRONE SWARM',
    color: '#a78bfa',
    damage: 0.55,
    warning: 1.0,
    homing: true,
    support: false,
    minWorld: 3,
    roles: [],
  },
  missile: {
    id: 'missile',
    name: 'GUIDED MISSILE',
    color: '#f97316',
    damage: 1.25,
    warning: 1.4,
    homing: true,
    support: false,
    minWorld: 4,
    roles: [],
  },
  magnetic: {
    id: 'magnetic',
    name: 'MAGNETIC TRAP',
    color: '#c084fc',
    damage: 0.6,
    warning: 1.2,
    homing: false,
    support: false,
    minWorld: 5,
    roles: ['saboteur'],
  },
  shieldGen: {
    id: 'shieldGen',
    name: 'SHIELD GENERATOR',
    color: '#38bdf8',
    damage: 0,
    warning: 0,
    homing: false,
    support: true,
    minWorld: 5,
    roles: ['guardian'],
  },
  emp: {
    id: 'emp',
    name: 'EMP PULSE',
    color: '#67e8f9',
    damage: 0.7,
    warning: 1.5,
    homing: false,
    support: false,
    minWorld: 6,
    roles: [],
  },
};

/** Stable iteration order for deterministic selection and tests. */
export const ENEMY_WEAPON_ORDER: EnemyWeaponId[] = [
  'mortar',
  'plasma',
  'laser',
  'shockwave',
  'interceptor',
  'droneSwarm',
  'missile',
  'magnetic',
  'shieldGen',
  'emp',
];

export function weaponDef(id: EnemyWeaponId): EnemyWeaponDef {
  return ENEMY_WEAPONS[id];
}

/** Weapons unlocked at (or before) a given world. */
export function weaponsForWorld(worldId: WorldId): EnemyWeaponId[] {
  return ENEMY_WEAPON_ORDER.filter((id) => ENEMY_WEAPONS[id].minWorld <= worldId);
}

/**
 * Deterministically choose a turret's weapon for a level. A role's preferred
 * weapons win when available, otherwise any unlocked weapon may be picked, so
 * early worlds field a small, readable arsenal and late worlds mix threats.
 */
export function pickEnemyWeapon(worldId: WorldId, role: EnemyAiRole | undefined, roll: number): EnemyWeaponId {
  const unlocked = weaponsForWorld(worldId);
  const preferred = role
    ? unlocked.filter((id) => ENEMY_WEAPONS[id].roles.includes(role))
    : [];
  const pool = preferred.length > 0 ? preferred : unlocked;
  const idx = Math.abs(Math.floor(roll)) % pool.length;
  return pool[idx];
}
