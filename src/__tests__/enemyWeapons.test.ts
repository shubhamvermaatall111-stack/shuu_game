import { describe, it, expect } from 'vitest';
import {
  ENEMY_WEAPONS,
  ENEMY_WEAPON_ORDER,
  pickEnemyWeapon,
  weaponDef,
  weaponsForWorld,
  type EnemyWeaponId,
} from '../game/systems/enemyWeapons';
import type { WorldId } from '../game/types';

const ALL_WORLDS: WorldId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe('PROJECT CHAOS EnemyWeaponsSystem (§5)', () => {
  it('defines the ten weapons the spec calls for', () => {
    expect(ENEMY_WEAPON_ORDER).toHaveLength(10);
    expect(new Set(ENEMY_WEAPON_ORDER).size).toBe(10);
    for (const id of ENEMY_WEAPON_ORDER) {
      expect(ENEMY_WEAPONS[id]).toBeDefined();
      expect(ENEMY_WEAPONS[id].id).toBe(id);
    }
  });

  it('covers every named weapon from the spec', () => {
    const names = ENEMY_WEAPON_ORDER.map((id) => ENEMY_WEAPONS[id].name.toLowerCase()).join(' | ');
    for (const needle of [
      'plasma',
      'missile',
      'laser',
      'drone',
      'emp',
      'shockwave',
      'magnetic',
      'mortar',
      'shield',
      'interceptor',
    ]) {
      expect(names).toContain(needle);
    }
  });

  it('gives every offensive weapon a fair reaction window and real damage', () => {
    for (const id of ENEMY_WEAPON_ORDER) {
      const def = ENEMY_WEAPONS[id];
      if (def.support) {
        expect(def.damage).toBe(0);
      } else {
        expect(def.damage).toBeGreaterThan(0);
        // §5/§16 — never an unavoidable attack: every threat telegraphs first.
        expect(def.warning).toBeGreaterThan(0);
      }
      expect(def.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('ramps the arsenal transparently by world', () => {
    const world1 = weaponsForWorld(1);
    const world10 = weaponsForWorld(10);
    expect(world1.length).toBeLessThan(world10.length);
    expect(world10).toEqual(ENEMY_WEAPON_ORDER);
    // Every unlocked weapon obeys its own minimum world.
    for (const w of ALL_WORLDS) {
      for (const id of weaponsForWorld(w)) {
        expect(ENEMY_WEAPONS[id].minWorld).toBeLessThanOrEqual(w);
      }
    }
  });

  it('selects deterministically so a level loadout is reproducible', () => {
    for (const w of ALL_WORLDS) {
      const a = pickEnemyWeapon(w, 'sniper', 7);
      const b = pickEnemyWeapon(w, 'sniper', 7);
      expect(a).toBe(b);
      expect(weaponsForWorld(w)).toContain(a);
    }
  });

  it('honours a role preference when that weapon is unlocked', () => {
    // Snipers prefer the laser turret (unlocked world 2+).
    expect(pickEnemyWeapon(6, 'sniper', 0)).toBe('laser');
    expect(pickEnemyWeapon(6, 'hunter', 0)).toBe('interceptor');
    expect(pickEnemyWeapon(6, 'guardian', 0)).toBe('shieldGen');
  });

  it('exposes weapon definitions through the helper', () => {
    const id: EnemyWeaponId = 'missile';
    expect(weaponDef(id)).toBe(ENEMY_WEAPONS.missile);
    expect(weaponDef(id).homing).toBe(true);
  });
});
