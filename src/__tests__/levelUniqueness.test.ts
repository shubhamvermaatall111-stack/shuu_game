import { describe, it, expect } from 'vitest';
import { MAIN_CAMPAIGN_LEVELS, ALL_LEVELS } from '../game/levels';
import { buildUniquenessReport, validateLevelUniqueness, gameplaySignature } from '../game/validation/levelUniqueness';

/**
 * PROJECT CHAOS §10 / §12 TEST 10 — Level Uniqueness Validation.
 * Proves the 100 campaign levels are NOT the same gameplay re-skinned: distinct
 * structures, formations, objectives and basket configurations, with an
 * automated duplicate / consecutive-repeat detector.
 */
describe('PROJECT CHAOS — Level Uniqueness (§10 / §12 TEST 10)', () => {
  const report = buildUniquenessReport(ALL_LEVELS);

  it('assigns a gameplay signature to every one of the 100 campaign levels', () => {
    expect(report.entries.length).toBe(100);
    expect(report.entries.every((e) => e.key.length > 0)).toBe(true);
  });

  it('never repeats a full gameplay signature across the campaign', () => {
    expect(report.duplicateSignatures).toEqual([]);
  });

  it('never puts two identical-gameplay levels back to back', () => {
    expect(report.consecutiveRepeatFlags).toEqual([]);
  });

  it('exercises every objective kind, hoop mode and enemy formation', () => {
    expect(report.objectiveCoverage.length).toBe(9);
    expect(report.hoopCoverage.length).toBe(8);
    expect(report.formationCoverage.length).toBe(11);
  });

  it('uses a wide spread of unique structural geometries', () => {
    expect(report.layoutCoverage.length).toBeGreaterThanOrEqual(15);
  });

  it('gives every world a genuinely varied set of structures and objectives', () => {
    for (const w of report.worldSummaries) {
      expect(w.levels).toBe(10);
      expect(w.distinctStructures).toBeGreaterThanOrEqual(4);
      expect(w.distinctLayouts).toBeGreaterThanOrEqual(4);
      expect(w.distinctObjectives).toBeGreaterThanOrEqual(2);
    }
  });

  it('passes the automated uniqueness validator with zero flagged levels', () => {
    const result = validateLevelUniqueness(ALL_LEVELS);
    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('signatures expose a real structure fingerprint, not just a re-used label', () => {
    const shapes = new Set(MAIN_CAMPAIGN_LEVELS.map((l) => gameplaySignature(l).structureShape));
    // Distinct compiled block geometries must dominate the campaign.
    expect(shapes.size).toBeGreaterThanOrEqual(60);
  });

  // ── §12 acceptance tests, asserted directly against the built levels ─────
  it('§12(1) — level 3-2 and 3-3 are meaningfully different', () => {
    const a = gameplaySignature(MAIN_CAMPAIGN_LEVELS.find((l) => l.id === 22)!);
    const b = gameplaySignature(MAIN_CAMPAIGN_LEVELS.find((l) => l.id === 23)!);
    expect(a.layout).not.toBe(b.layout);
    expect(a.formation).not.toBe(b.formation);
    expect(a.objective).not.toBe(b.objective);
    expect(a.hoop).not.toBe(b.hoop);
    expect(a.structureShape).not.toBe(b.structureShape);
  });

  it('§12(2) — five consecutive levels all differ in gameplay', () => {
    const five = MAIN_CAMPAIGN_LEVELS.filter((l) => l.id >= 11 && l.id <= 15).map(gameplaySignature);
    expect(new Set(five.map((e) => e.key)).size).toBe(5);
  });

  it('§12(3) — all ten World 1 levels differ in gameplay', () => {
    const w1 = MAIN_CAMPAIGN_LEVELS.filter((l) => l.worldId === 1).map(gameplaySignature);
    expect(w1.length).toBe(10);
    expect(new Set(w1.map((e) => e.key)).size).toBe(10);
    expect(new Set(w1.map((e) => `${e.layout}|${e.formation}`)).size).toBe(10);
  });

  it('§12(4) — the mission objectives used in the campaign are genuinely distinct', () => {
    // Every distinct objective kind is carried by at least one level.
    for (const kind of report.objectiveCoverage) {
      expect(MAIN_CAMPAIGN_LEVELS.some((l) => (l.objective?.kind ?? 'eliminate') === kind)).toBe(true);
    }
    // New objective kinds carry their required runtime props.
    expect(MAIN_CAMPAIGN_LEVELS.filter((l) => l.objective?.kind === 'rescue').every((l) => Boolean(l.rescueAlly))).toBe(true);
    expect(MAIN_CAMPAIGN_LEVELS.filter((l) => l.objective?.kind === 'portal').every((l) => Boolean(l.exitPortal))).toBe(true);
    expect(MAIN_CAMPAIGN_LEVELS.filter((l) => l.objective?.kind === 'protect').every((l) => Boolean(l.energyCore) && Boolean(l.surviveSeconds))).toBe(true);
    expect(MAIN_CAMPAIGN_LEVELS.filter((l) => l.objective?.kind === 'generator').every((l) => (l.generators?.length ?? 0) > 0)).toBe(true);
  });

  it('§12(7) — the bird arsenal still rotates across the campaign', () => {
    const seen = new Set<string>();
    for (const l of MAIN_CAMPAIGN_LEVELS) l.projectiles.forEach((p) => seen.add(p));
    expect(seen.size).toBe(8);
    expect(MAIN_CAMPAIGN_LEVELS.every((l) => l.projectiles.length >= 2)).toBe(true);
  });
});
