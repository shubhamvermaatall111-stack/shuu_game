import { describe, it, expect } from 'vitest';
import { CombatDirector, TACTIC_LABELS } from '../game/systems/combatDirector';

const metrics = (shotsFired: number, shotsHit: number, elapsed: number, levelProgress = 0.5) => ({
  shotsFired,
  shotsHit,
  elapsed,
  levelProgress,
});

describe('PROJECT CHAOS Combat Director', () => {
  it('starts calm on patrol', () => {
    const d = new CombatDirector();
    expect(d.currentTactic).toBe('PATROL');
    d.observe(metrics(0, 0, 0));
    expect(d.currentTactic).toBe('PATROL');
  });

  it('adapts when the player leans on one bird repeatedly', () => {
    const d = new CombatDirector();
    for (let i = 0; i < 5; i++) d.recordLaunch('plasma');
    d.observe(metrics(6, 3, 10, 0.5));
    // 3/6 accuracy is neither dominating nor struggling, and the streak is >= 4.
    expect(d.currentTactic).toBe('ADAPT');
  });

  it('scrambles hunters once the player is clearly dominating', () => {
    const d = new CombatDirector();
    d.recordLaunch('plasma');
    d.recordLaunch('nuclear');
    d.addDamage(900);
    d.observe(metrics(10, 8, 20, 0.6));
    expect(d.currentTactic).toBe('INTERCEPT');
  });

  it('holds (mercy) when the player is clearly struggling', () => {
    const d = new CombatDirector();
    d.observe(metrics(10, 1, 20, 0.8));
    expect(d.currentTactic).toBe('REGROUP');
    // Aggression must be held down (mercy), below the campaign baseline.
    expect(d.aggression).toBeLessThanOrEqual(0.45);
  });

  it('raises aggression smoothly across the campaign, never past 1', () => {
    const low = new CombatDirector();
    low.observe(metrics(5, 2, 30, 0));
    const high = new CombatDirector();
    high.observe(metrics(5, 2, 30, 1));
    expect(high.aggression).toBeGreaterThan(low.aggression);
    expect(high.aggression).toBeLessThanOrEqual(1);
    expect(low.aggression).toBeGreaterThan(0);
  });

  it('speeds up counter-battery fire as aggression rises but keeps a reactable floor', () => {
    const d = new CombatDirector();
    d.observe(metrics(5, 2, 30, 1));
    const hot = d.fireRateMultiplier;
    d.observe(metrics(10, 1, 30, 0.1));
    const calm = d.fireRateMultiplier;
    expect(hot).toBeLessThan(calm);
    expect(calm).toBeLessThanOrEqual(1 / 0.72 + 0.0001);
  });

  it('describes every tactic with player-facing text', () => {
    for (const label of Object.values(TACTIC_LABELS)) {
      expect(label.length).toBeGreaterThan(0);
    }
  });
});
