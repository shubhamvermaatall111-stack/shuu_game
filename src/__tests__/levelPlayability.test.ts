import { describe, it, expect } from 'vitest';
import { ALL_LEVELS, MAIN_CAMPAIGN_LEVELS, SECRET_LEVELS } from '../game/levels';
import { WORLD_WIDTH, GROUND_Y } from '../game/config/constants';
import type { LevelDefinition } from '../game/types';

/**
 * PROJECT CHAOS — ALL-LEVEL RUNTIME PLAYABILITY AUDIT
 *
 * Builds every one of the 105 levels through the real data pipeline and asserts
 * that each one is actually completable at runtime: the objective it declares
 * has the physical props (generators / portal / cage / core / crystals …) that
 * its win-condition reads, so no level can soft-lock with an impossible goal.
 */

const HOOP_MODES = ['wide', 'standard', 'tiny', 'high', 'low', 'static', 'dual', 'erratic'];
const OBJECTIVE_KINDS = [
  'eliminate',
  'boss',
  'demolish',
  'crystals',
  'rescue',
  'portal',
  'generator',
  'survive',
  'protect',
];

/** Runtime props each objective kind depends on — mirrors GameScene.isObjectiveMet(). */
function missingRequirements(level: LevelDefinition): string[] {
  const missing: string[] = [];
  const kind = level.objective?.kind ?? 'eliminate';
  switch (kind) {
    case 'boss':
      if (!level.enemies.some((e) => e.type === 'boss')) missing.push('no boss enemy');
      break;
    case 'eliminate':
      if (level.enemies.length === 0) missing.push('no enemies to eliminate');
      break;
    case 'demolish':
      if (level.blocks.length === 0) missing.push('no blocks to demolish');
      if (!(level.objective?.demolishPct && level.objective.demolishPct > 0)) missing.push('no demolishPct');
      break;
    case 'crystals':
      if ((level.bonusCrystals?.length ?? 0) === 0) missing.push('no crystals to collect');
      break;
    case 'generator':
      if ((level.generators?.length ?? 0) === 0) missing.push('no generators to shut down');
      break;
    case 'portal':
      if (!level.exitPortal) missing.push('no exit portal');
      break;
    case 'rescue':
      if (!level.rescueAlly) missing.push('no captive ally');
      if (!level.blocks.some((b) => b.cage)) missing.push('no cage blocks to break');
      break;
    case 'protect':
      if (!level.energyCore) missing.push('no energy core to defend');
      break;
    case 'survive':
      if (!((level.surviveSeconds ?? 60) > 0)) missing.push('no survive window');
      break;
  }
  return missing;
}

describe('PROJECT CHAOS — all-level runtime playability', () => {
  it('ships 100 campaign levels + 5 secret levels with unique ids & codes', () => {
    expect(MAIN_CAMPAIGN_LEVELS.length).toBe(100);
    expect(SECRET_LEVELS.length).toBe(5);
    expect(new Set(ALL_LEVELS.map((l) => l.id)).size).toBe(ALL_LEVELS.length);
    expect(new Set(MAIN_CAMPAIGN_LEVELS.map((l) => l.code)).size).toBe(100);
  });

  it('every level declares an objective whose win-condition props actually exist', () => {
    const failures: string[] = [];
    for (const level of ALL_LEVELS) {
      const missing = missingRequirements(level);
      if (missing.length) failures.push(`${level.code} ${level.name}: ${missing.join(', ')}`);
    }
    expect(failures).toEqual([]);
  });

  it('every level builds complete runtime data (ammo, defenders, structure, stars)', () => {
    const failures: string[] = [];
    for (const level of ALL_LEVELS) {
      if (level.projectiles.length < 2) failures.push(`${level.code}: fewer than 2 projectiles`);
      if (level.enemies.length === 0) failures.push(`${level.code}: no defenders`);
      if (level.blocks.length === 0) failures.push(`${level.code}: no structure blocks`);
      if (!level.objective) failures.push(`${level.code}: no objective`);
      if (!Array.isArray(level.starThresholds) || level.starThresholds.length !== 3)
        failures.push(`${level.code}: bad star thresholds`);
      if (!(level.code && level.name && level.subtitle)) failures.push(`${level.code}: missing labels`);
    }
    expect(failures).toEqual([]);
  });

  it('every level has a valid basket (hoop) mode configured', () => {
    const failures: string[] = [];
    for (const level of ALL_LEVELS) {
      if (!level.hoopMode || !HOOP_MODES.includes(level.hoopMode))
        failures.push(`${level.code}: hoopMode=${String(level.hoopMode)}`);
    }
    expect(failures).toEqual([]);
  });

  it('every level has a collectible bonus crystal so its bonus objective is reachable', () => {
    const failures: string[] = [];
    for (const level of ALL_LEVELS) {
      if ((level.bonusCrystals?.length ?? 0) === 0) failures.push(`${level.code}: no bonus crystal`);
    }
    expect(failures).toEqual([]);
  });

  it('keeps every block and defender inside the playable arena bounds', () => {
    const failures: string[] = [];
    for (const level of ALL_LEVELS) {
      for (const b of level.blocks) {
        if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !(b.w > 0) || !(b.h > 0))
          failures.push(`${level.code}: invalid block geometry`);
        if (b.x < -260 || b.x > WORLD_WIDTH + 260 || b.y < -200 || b.y > GROUND_Y + 260)
          failures.push(`${level.code}: block out of bounds (${Math.round(b.x)},${Math.round(b.y)})`);
      }
      for (const e of level.enemies) {
        if (!Number.isFinite(e.x) || !Number.isFinite(e.y))
          failures.push(`${level.code}: invalid enemy position`);
        if (e.x < 380 || e.x > WORLD_WIDTH + 60 || e.y < -60 || e.y > GROUND_Y + 80)
          failures.push(`${level.code}: enemy out of bounds (${Math.round(e.x)},${Math.round(e.y)})`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('covers all 9 objective kinds across the campaign', () => {
    const kinds = new Set(ALL_LEVELS.map((l) => l.objective?.kind ?? 'eliminate'));
    for (const k of OBJECTIVE_KINDS) expect(kinds.has(k as never)).toBe(true);
  });

  it('gives every one of the 10 worlds a full 10-level run with varied objectives', () => {
    const failures: string[] = [];
    for (let w = 1; w <= 10; w++) {
      const worldLevels = MAIN_CAMPAIGN_LEVELS.filter((l) => l.worldId === w);
      if (worldLevels.length !== 10) failures.push(`World ${w}: ${worldLevels.length} levels`);
      const kinds = new Set(worldLevels.map((l) => l.objective?.kind));
      if (kinds.size < 2) failures.push(`World ${w}: only ${kinds.size} objective kind(s)`);
    }
    expect(failures).toEqual([]);
  });

  it('has a boss battle in the final level of every world except the tutorial world', () => {
    const failures: string[] = [];
    for (let w = 2; w <= 10; w++) {
      const last = MAIN_CAMPAIGN_LEVELS.find((l) => l.worldId === w && l.code.endsWith('-10'));
      if (!last || last.objective?.kind !== 'boss')
        failures.push(`World ${w} final level is not a boss battle`);
    }
    expect(failures).toEqual([]);
  });
});
