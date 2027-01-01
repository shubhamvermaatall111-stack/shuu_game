import { describe, it, expect } from 'vitest';
import { ALL_LEVELS } from '../game/levels';
import { directDifficulty } from '../game/systems/difficultyDirector';

describe('Boss arena passability & fair hoop lane', () => {
  const bossLevels = ALL_LEVELS.filter((l) => l.isBossLevel);

  it('keeps portals, crushers, laser gates, and moving platforms out of the mandatory hoop throat', () => {
    const conflicts: string[] = [];
    for (const lvl of bossLevels) {
      const hoopX = 595 + ((Math.min(105, lvl.id) - 1) % 3) * 32;
      const hoopY = 445 - (lvl.worldId % 3) * 26 + ((Math.min(105, lvl.id) * 13) % 32) - 16;
      for (const p of lvl.portals ?? []) {
        if (Math.hypot(p.ax - hoopX, p.ay - hoopY) < 110) {
          conflicts.push(`${lvl.code}: portal A at (${p.ax},${p.ay}) overlaps hoop (${hoopX},${hoopY})`);
        }
      }
      for (const c of lvl.crushers ?? []) {
        if (Math.abs(c.x - hoopX) < 95) {
          conflicts.push(`${lvl.code}: crusher at x=${c.x} blocks hoop x=${hoopX}`);
        }
      }
      for (const mp of lvl.movingPlatforms ?? []) {
        if (Math.abs(mp.x - hoopX) < 95 && Math.abs(mp.y - hoopY) < 90) {
          conflicts.push(`${lvl.code}: movingPlatform at (${mp.x},${mp.y}) blocks hoop (${hoopX},${hoopY})`);
        }
      }
      for (const lg of lvl.laserGates ?? []) {
        if (Math.abs(lg.x - hoopX) < lg.w / 2 + 20 && Math.abs(lg.y - hoopY) < 60) {
          conflicts.push(`${lvl.code}: laserGate at (${lg.x},${lg.y}) crosses hoop (${hoopX},${hoopY})`);
        }
      }
    }
    expect(conflicts).toEqual([]);
  });

  it('gives Level 10-10 a full 8-shot arsenal and survivable counter-battery damage', () => {
    const l100 = ALL_LEVELS.find((l) => l.code === '10-10')!;
    expect(l100.projectiles.length).toBe(8);
    expect(l100.projectiles).toContain('nuclear');
    const diff = directDifficulty(l100.id);
    // Launcher has 150 HP — each mortar hit (0.8 * shellDamage) must allow at least 4 hits
    expect(0.8 * diff.shellDamage * 4).toBeLessThan(150);
    expect(diff.turretInterval).toBeGreaterThanOrEqual(3.2);
  });
});
