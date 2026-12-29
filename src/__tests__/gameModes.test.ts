import { describe, it, expect } from 'vitest';
import { GAME_MODES, buildModeLevel, gameModeDef, modeLevelId } from '../game/modes/gameModes';
import { validateAllLevels } from '../game/validation/validateLevels';
import type { GameModeId } from '../game/types';

const ARCADE_MODES: GameModeId[] = ['bossRush', 'survival', 'precision', 'destructionLab', 'timeAttack', 'endless'];

describe('PROJECT CHAOS Arcade Game Modes', () => {
  it('exposes the full 8-mode play-list', () => {
    expect(GAME_MODES.length).toBe(8);
    const ids = GAME_MODES.map((m) => m.id);
    for (const id of ['campaign', 'daily', 'bossRush', 'survival', 'precision', 'destructionLab', 'timeAttack', 'endless']) {
      expect(ids).toContain(id);
    }
  });

  it('generates a distinct, structurally-valid arena for every arcade mode', () => {
    const levels = ARCADE_MODES.map((m) => buildModeLevel(m));
    const result = validateAllLevels(levels);
    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
    expect(new Set(levels.map((l) => l.id)).size).toBe(levels.length);
    expect(levels.every((l) => l.blocks.length > 0 && l.enemies.length > 0)).toBe(true);
  });

  it('applies mode-specific runtime rules to the physics layer', () => {
    expect(buildModeLevel('timeAttack').rules?.timeLimit).toBeGreaterThan(0);
    expect(buildModeLevel('survival').rules?.waves?.maxAlive).toBeGreaterThan(0);
    expect(buildModeLevel('endless').rules?.endless).toBe(true);
    expect(buildModeLevel('endless').rules?.waves?.hpScalePerWave ?? 0).toBeGreaterThan(0);
    expect(buildModeLevel('destructionLab').rules?.noFail).toBe(true);
    expect(buildModeLevel('bossRush').rules?.bossRush).toBe(true);
    // Every arcade mode carries a score multiplier (the no-fail sandbox trades a
    // small penalty for being unable to lose).
    for (const m of ARCADE_MODES) {
      expect(buildModeLevel(m).rules?.scoreMultiplier ?? 0).toBeGreaterThan(0);
    }
    expect(buildModeLevel('timeAttack').rules?.scoreMultiplier ?? 0).toBeGreaterThan(1);
    expect(buildModeLevel('endless').rules?.scoreMultiplier ?? 0).toBeGreaterThan(1);
  });

  it('uses an arcade level-id namespace that never collides with the campaign', () => {
    for (const m of ARCADE_MODES) {
      const lvl = buildModeLevel(m);
      expect(lvl.id).toBeGreaterThanOrEqual(90000);
      expect(modeLevelId(m)).toBe(lvl.id);
      expect(lvl.mode).toBe(m);
    }
  });

  it('maps known mode ids to their definitions', () => {
    expect(gameModeDef('bossRush').name).toBe('BOSS RUSH');
    expect(gameModeDef('survival').name).toBe('SURVIVAL');
    expect(gameModeDef('endless').name).toBe('ENDLESS CHAOS');
  });
});
