import { LevelDefinition } from '../types';
import { ENEMIES, MATERIALS, PROJECTILES, WORLD_HEIGHT, WORLD_WIDTH, WORLDS } from '../config/constants';

export interface LevelValidationIssue {
  levelId: number;
  code: string;
  message: string;
}

export function validateAllLevels(levels: LevelDefinition[]): { valid: boolean; issues: LevelValidationIssue[] } {
  const issues: LevelValidationIssue[] = [];
  const seenIds = new Set<number>();
  const seenSignatures = new Set<string>();

  for (const lvl of levels) {
    if (seenIds.has(lvl.id)) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `Duplicate level id ${lvl.id}` });
    }
    seenIds.add(lvl.id);

    if (!WORLDS[lvl.worldId]) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `Invalid worldId ${lvl.worldId}` });
    }

    if (lvl.projectiles.length < 2) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `Needs at least 2 projectiles` });
    }
    for (const p of lvl.projectiles) {
      if (!PROJECTILES[p]) {
        issues.push({ levelId: lvl.id, code: lvl.code, message: `Unknown projectile type: ${p}` });
      }
    }

    if (lvl.enemies.length < 1) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `No enemies defined` });
    }
    for (const e of lvl.enemies) {
      if (!ENEMIES[e.type]) {
        issues.push({ levelId: lvl.id, code: lvl.code, message: `Unknown enemy type: ${e.type}` });
      }
      if (e.x < 380 || e.x > WORLD_WIDTH - 40 || e.y < 30 || e.y > WORLD_HEIGHT - 40) {
        issues.push({ levelId: lvl.id, code: lvl.code, message: `Enemy out of bounds: (${e.x}, ${e.y})` });
      }
    }

    if (lvl.blocks.length < 3) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `Too few blocks (${lvl.blocks.length})` });
    }
    for (const b of lvl.blocks) {
      if (!MATERIALS[b.material]) {
        issues.push({ levelId: lvl.id, code: lvl.code, message: `Unknown material: ${b.material}` });
      }
      if (b.w <= 0 || b.h <= 0) {
        issues.push({ levelId: lvl.id, code: lvl.code, message: `Invalid block dimensions: ${b.w}x${b.h}` });
      }
    }

    const [s1, s2, s3] = lvl.starThresholds;
    if (!(s1 > 0 && s2 > s1 && s3 > s2)) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `Invalid star thresholds: [${s1}, ${s2}, ${s3}]` });
    }

    // Check uniqueness signature across level layout + enemies + world
    const sig = `${lvl.worldId}|${lvl.blocks.map((b) => `${b.material}:${b.x}:${b.y}:${b.w}x${b.h}`).join(',')}|${lvl.enemies.map((e) => `${e.type}:${e.x}:${e.y}`).join(',')}`;
    if (seenSignatures.has(sig)) {
      issues.push({ levelId: lvl.id, code: lvl.code, message: `Duplicate level layout signature detected` });
    }
    seenSignatures.add(sig);
  }

  return { valid: issues.length === 0, issues };
}
