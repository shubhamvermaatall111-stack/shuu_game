import { describe, it, expect } from 'vitest';
import { difficultyRamp, directDifficulty } from '../game/systems/difficultyDirector';
import { MATERIAL_DESTRUCTION, blockDamageScale, destructionProfile, isConductive } from '../game/systems/destructionSystem';
import { ENV_EVENTS, EnvironmentalEventSystem, WORLD_EVENT_TABLES } from '../game/systems/environmentalEvents';
import type { MaterialType, WorldId } from '../game/types';

const MATERIALS: MaterialType[] = ['wood', 'glass', 'metal', 'stone', 'crystal', 'alloy', 'energy', 'barrel'];

describe('PROJECT CHAOS DifficultyDirector', () => {
  it('produces a strictly increasing 0..1 campaign ramp', () => {
    expect(difficultyRamp(1)).toBe(0);
    expect(difficultyRamp(105)).toBe(1);
    expect(difficultyRamp(53)).toBeGreaterThan(difficultyRamp(52));
    // Daily is pinned to the mid-campaign rank so every day plays the same.
    expect(difficultyRamp(105, true)).toBe(difficultyRamp(42));
  });

  it('escalates every tuning knob monotonically across the campaign', () => {
    let prev = directDifficulty(1);
    expect(prev.levelPowerScale).toBe(1);
    expect(prev.enemyHpScale).toBe(1);
    expect(prev.blockHpScale).toBe(1);
    expect(prev.windForce).toBe(0); // calm before L15

    for (let rank = 2; rank <= 105; rank++) {
      const p = directDifficulty(rank);
      expect(p.levelPowerScale).toBeGreaterThan(prev.levelPowerScale - 1e-6);
      expect(p.enemyHpScale).toBeGreaterThanOrEqual(prev.enemyHpScale - 1e-6);
      expect(p.blockHpScale).toBeGreaterThanOrEqual(prev.blockHpScale - 1e-6);
      expect(p.turretInterval).toBeLessThanOrEqual(prev.turretInterval + 1e-6);
      prev = p;
    }
    expect(prev.enemyHpScale).toBeGreaterThan(2);
    expect(prev.windForce).not.toBe(0);
  });

  it('gently eases a struggling player without physics cheats', () => {
    const hard = directDifficulty(60);
    const eased = directDifficulty(60, false, { attempts: 5, bestAccuracy: 22 });
    expect(eased.assist).toBe(true);
    expect(eased.enemyHpScale).toBeLessThan(hard.enemyHpScale);
    expect(eased.blockHpScale).toBeLessThan(hard.blockHpScale);
    expect(eased.shellDamage).toBeLessThan(hard.shellDamage);
    expect(eased.turretInterval).toBeGreaterThan(hard.turretInterval);
    // Assistance stays gentle — never a trivial walk-over.
    expect(eased.enemyHpScale).toBeGreaterThan(hard.enemyHpScale * 0.8);

    // A skilled player keeps the full curve.
    const skilled = directDifficulty(60, false, { attempts: 9, bestAccuracy: 88 });
    expect(skilled.assist).toBe(false);
    expect(skilled.enemyHpScale).toBeCloseTo(hard.enemyHpScale, 6);
  });
});

describe('PROJECT CHAOS DestructionSystem', () => {
  it('defines a distinct destruction profile for every material', () => {
    for (const m of MATERIALS) {
      expect(MATERIAL_DESTRUCTION[m]).toBeDefined();
      expect(destructionProfile(m).fragments).toBeGreaterThan(0);
    }
    // Brittle materials break more easily than the tough shell.
    expect(destructionProfile('wood').damageMultiplier).toBeGreaterThan(
      destructionProfile('alloy').damageMultiplier
    );
    expect(destructionProfile('glass').damageMultiplier).toBeGreaterThan(1);
    expect(destructionProfile('alloy').damageMultiplier).toBeLessThan(1);
  });

  it('makes cracked blocks more brittle than intact ones', () => {
    for (const m of MATERIALS) {
      expect(blockDamageScale(m, true)).toBeGreaterThan(blockDamageScale(m, false));
    }
  });

  it('marks only metal-family materials as conductive', () => {
    expect(isConductive('metal')).toBe(true);
    expect(isConductive('alloy')).toBe(true);
    expect(isConductive('energy')).toBe(true);
    for (const m of ['wood', 'glass', 'stone', 'crystal', 'barrel'] as MaterialType[]) {
      expect(isConductive(m)).toBe(false);
    }
  });

  it('gives only explosive materials a cluster-detonation radius', () => {
    expect(destructionProfile('barrel').chainRadius).toBeGreaterThan(0);
    for (const m of MATERIALS.filter((x) => x !== 'barrel')) {
      expect(destructionProfile(m).chainRadius).toBe(0);
    }
  });
});

describe('PROJECT CHAOS EnvironmentalEventSystem', () => {
  it('defines a non-empty, known event table for every world', () => {
    const worlds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as WorldId[];
    for (const world of worlds) {
      const table = WORLD_EVENT_TABLES[world];
      expect(table.length).toBeGreaterThan(0);
      for (const kind of table) expect(ENV_EVENTS[kind]).toBeDefined();
    }
  });

  it('stays dormant until the encounter is actually underway', () => {
    const sys = new EnvironmentalEventSystem(1, 50, 12345);
    for (let t = 0; t < 600; t++) {
      expect(sys.update(0.1, false)).toBeNull();
    }
  });

  it('is deterministic for a fixed seed', () => {
    const run = () => {
      const sys = new EnvironmentalEventSystem(6, 60, 98765);
      const out: string[] = [];
      for (let t = 0; t < 4000; t++) {
        const evt = sys.update(0.1, true);
        if (evt) out.push(evt.kind);
      }
      return out;
    };
    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
  });

  it('only ever fires events from the world it belongs to', () => {
    const sys = new EnvironmentalEventSystem(2, 30, 4242);
    const allowed = new Set(WORLD_EVENT_TABLES[2]);
    for (let t = 0; t < 3000; t++) {
      const evt = sys.update(0.1, true);
      if (evt) expect(allowed.has(evt.kind)).toBe(true);
    }
  });

  it('unleashes events more often as the campaign progresses', () => {
    const count = (rank: number) => {
      const sys = new EnvironmentalEventSystem(5, rank, 777);
      let n = 0;
      for (let t = 0; t < 1200; t++) if (sys.update(0.1, true)) n++;
      return n;
    };
    expect(count(105)).toBeGreaterThanOrEqual(count(1));
  });
});
