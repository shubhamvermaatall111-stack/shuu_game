import { describe, it, expect } from 'vitest';
import { BossController, bossArchetypeFor } from '../game/systems/bossController';

describe('PROJECT CHAOS Boss Controller', () => {
  it('resolves a distinct archetype per world with a safe fallback', () => {
    expect(bossArchetypeFor(3).name).toBe('IRON COLOSSUS');
    expect(bossArchetypeFor(10).name).toBe('OMEGA PRIME');
    expect(bossArchetypeFor(99).name).toBe(bossArchetypeFor(1).name);
  });

  it('opens on phase 1 with a fully armoured hull', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    expect(ctl.phaseNumber).toBe(1);
    expect(ctl.armored).toBe(true);
    expect(ctl.armorRatio).toBeCloseTo(1, 5);
    expect(ctl.phaseCount).toBe(bossArchetypeFor(1).phases.length);
  });

  it('makes weakness birds hit harder and resistant birds softer while armoured', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000); // weak nuclear / resists plasma
    const nuclear = ctl.damageMultiplier('nuclear');
    const neutral = ctl.damageMultiplier('frost');
    const plasma = ctl.damageMultiplier('plasma');
    expect(nuclear).toBeGreaterThan(neutral);
    expect(neutral).toBeGreaterThan(plasma);
    // Armour still halves everything while it holds.
    expect(nuclear).toBeLessThan(1);
  });

  it('strips armour to open a vulnerability window that amplifies damage', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    expect(ctl.armored).toBe(true);
    ctl.recordHit('frost', 1000);
    expect(ctl.armored).toBe(false);
    expect(ctl.vulnerable).toBe(true);
    // A breached, non-armoured hull takes far more than an armoured one.
    expect(ctl.damageMultiplier('frost')).toBeGreaterThan(1);
  });

  it('flags the armour-shatter window exactly once per breach', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    ctl.recordHit('frost', 1000);
    expect(ctl.consumeWindowOpened()).toBe(true);
    expect(ctl.consumeWindowOpened()).toBe(false);
  });

  it('decays the vulnerability window back to closed over time', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    ctl.recordHit('frost', 1000);
    expect(ctl.vulnerable).toBe(true);
    ctl.update(6, 900);
    expect(ctl.vulnerable).toBe(false);
  });

  it('advances phases at the configured HP floors and calls reinforcements', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    const ev1 = ctl.update(0.016, 900);
    expect(ev1.phaseChanged).toBe(false);

    const ev2 = ctl.update(0.016, 500); // crosses the 0.5 floor into phase 2
    expect(ev2.phaseChanged).toBe(true);
    expect(ctl.phaseNumber).toBe(2);
    expect(ev2.reinforcement).toEqual(['robo']);
    // Reinforcements are a one-shot event.
    const ev3 = ctl.update(0.016, 490);
    expect(ev3.reinforcement).toBeNull();
  });

  it('gives deep bosses more phases than early ones', () => {
    const early = new BossController(bossArchetypeFor(1), 1000);
    const late = new BossController(bossArchetypeFor(10), 1000);
    expect(late.phaseCount).toBeGreaterThan(early.phaseCount);
    expect(late.phaseCount).toBe(4);
  });

  it('learns from repeated identical birds and hardens against them', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    const before = ctl.damageMultiplier('frost');
    for (let i = 0; i < 6; i++) ctl.recordHit('frost', 1);
    const after = ctl.damageMultiplier('frost');
    expect(after).toBeLessThan(before);
    // A different bird is unaffected — the boss hardened against frost only.
    expect(ctl.damageMultiplier('sonic')).toBeGreaterThan(after);
  });

  it('escalates attack cadence as phases advance', () => {
    const ctl = new BossController(bossArchetypeFor(3), 1000);
    const opening = ctl.fireMultiplier;
    ctl.update(0.016, 400);
    expect(ctl.fireMultiplier).toBeGreaterThan(opening);
  });

  it('never lets the damage multiplier collapse to zero', () => {
    const ctl = new BossController(bossArchetypeFor(1), 1000);
    for (let i = 0; i < 40; i++) ctl.recordHit('plasma', 1);
    expect(ctl.damageMultiplier('plasma')).toBeGreaterThanOrEqual(0.15);
  });
});
