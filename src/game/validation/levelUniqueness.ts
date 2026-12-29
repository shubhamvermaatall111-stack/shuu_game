import type { LevelDefinition, ObjectiveKind } from '../types';
import { ALL_DESIGNS, type EnemyFormation, type HoopMode, type StructureLayout } from '../levels/levelDesigns';

/**
 * PROJECT CHAOS — LEVEL UNIQUENESS VALIDATOR (Spec §10 / §12 TEST 10)
 *
 * Computes a GAMEPLAY SIGNATURE for every campaign level from what the engine
 * actually builds — structure geometry, enemy composition & formation, hazard
 * config, machinery config, objective type, hoop configuration and boss type —
 * then flags any levels whose gameplay has collapsed back onto each other.
 *
 * Pure module: no Phaser / Matter dependency, so it can run in tests and in the
 * build pipeline.
 */

export interface GameplaySignature {
  levelId: number;
  code: string;
  name: string;
  worldId: number;
  /** Structure geometry id (e.g. "pyramid", "circularFortress"). */
  layout: StructureLayout | 'secret' | 'unknown';
  /** Defender formation id (e.g. "ambush", "artilleryLine"). */
  formation: EnemyFormation | 'secret' | 'unknown';
  /** Win condition. */
  objective: ObjectiveKind;
  /** Basket configuration. */
  hoop: HoopMode;
  /** Primary gameplay mechanic line. */
  primary: string;
  /** Sorted hazard kinds actually authored for the level. */
  hazards: string;
  /** Sorted machine kinds actually authored for the level. */
  machines: string;
  /** Boss chassis type, or '' for non-boss levels. */
  boss: string;
  /** Sorted distinct enemy chassis types that were actually placed. */
  enemyMix: string;
  /** Coarse geometry fingerprint of the compiled block layout. */
  structureShape: string;
  enemyCount: number;
  blockCount: number;
  /** One-line composite key used to detect exact repeats. */
  key: string;
}

/** Coarse, order-independent fingerprint of a compiled block layout. */
function structureFingerprint(level: LevelDefinition): string {
  if (level.blocks.length === 0) return 'empty';
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const materials = new Set<string>();
  for (const b of level.blocks) {
    minX = Math.min(minX, b.x - b.w / 2);
    maxX = Math.max(maxX, b.x + b.w / 2);
    minY = Math.min(minY, b.y - b.h / 2);
    maxY = Math.max(maxY, b.y + b.h / 2);
    materials.add(b.material);
  }
  const spanX = Math.round((maxX - minX) / 40);
  const spanY = Math.round((maxY - minY) / 40);
  const mats = [...materials].sort().join('-');
  return `${minX | 0}:${minY | 0}:${spanX}x${spanY}:${materials.size}m(${mats})`;
}

/** Resolve the authored design row for a level (campaign levels only). */
function designForLevel(level: LevelDefinition) {
  if (level.isSecret || level.id > 100) return null;
  return ALL_DESIGNS[level.id - 1] ?? null;
}

export function gameplaySignature(level: LevelDefinition): GameplaySignature {
  const design = designForLevel(level);
  const boss = level.enemies.find((e) => e.type === 'boss');
  const enemyMix = [...new Set(level.enemies.map((e) => e.type))].sort().join(',');
  const hazards = design ? [...design.hazards].sort().join(',') : '';
  const machines = design ? [...design.machines].sort().join(',') : '';
  const structureShape = structureFingerprint(level);
  const sig: GameplaySignature = {
    levelId: level.id,
    code: level.code,
    name: level.name,
    worldId: level.worldId,
    layout: design ? design.layout : level.isSecret ? 'secret' : 'unknown',
    formation: design ? design.formation : level.isSecret ? 'secret' : 'unknown',
    objective: level.objective?.kind ?? 'eliminate',
    hoop: level.hoopMode ?? 'standard',
    primary: design?.primary ?? level.name,
    hazards,
    machines,
    boss: boss ? boss.bossName ?? 'boss' : '',
    enemyMix,
    structureShape,
    enemyCount: level.enemies.length,
    blockCount: level.blocks.length,
    key: '',
  };
  sig.key = [
    sig.layout,
    sig.formation,
    sig.objective,
    sig.hoop,
    sig.hazards,
    sig.machines,
    sig.boss,
    sig.enemyMix,
    sig.structureShape,
  ].join('|');
  return sig;
}

export interface UniquenessIssue {
  levelId: number;
  code: string;
  message: string;
}

export interface WorldUniquenessSummary {
  worldId: number;
  levels: number;
  distinctLayouts: number;
  distinctFormations: number;
  distinctObjectives: number;
  distinctHoopModes: number;
  distinctStructures: number;
}

export interface UniquenessReport {
  entries: GameplaySignature[];
  /** Level ids that share an identical gameplay signature with another level. */
  duplicateSignatures: number[];
  /** Consecutive level pairs whose structure + formation + objective + hoop all match. */
  consecutiveRepeatFlags: Array<{ a: number; b: number }>;
  /** Objective kinds, hoop modes, layouts and formations that are actually used. */
  objectiveCoverage: string[];
  hoopCoverage: string[];
  layoutCoverage: string[];
  formationCoverage: string[];
  worldSummaries: WorldUniquenessSummary[];
}

export function buildUniquenessReport(levels: LevelDefinition[]): UniquenessReport {
  const campaign = levels
    .filter((l) => !l.isSecret && l.id <= 100)
    .sort((a, b) => a.id - b.id);
  const entries = campaign.map(gameplaySignature);

  // Exact-signature duplicates.
  const byKey = new Map<string, GameplaySignature[]>();
  for (const e of entries) {
    const list = byKey.get(e.key);
    if (list) list.push(e);
    else byKey.set(e.key, [e]);
  }
  const duplicateSignatures: number[] = [];
  for (const list of byKey.values()) {
    if (list.length > 1) for (const e of list) duplicateSignatures.push(e.levelId);
  }

  // Consecutive-pair repeat detection on the *primary* gameplay levers only.
  const consecutiveRepeatFlags: Array<{ a: number; b: number }> = [];
  for (let i = 1; i < entries.length; i++) {
    const a = entries[i - 1];
    const b = entries[i];
    if (a.layout === b.layout && a.formation === b.formation && a.objective === b.objective && a.hoop === b.hoop) {
      consecutiveRepeatFlags.push({ a: a.levelId, b: b.levelId });
    }
  }

  const uniq = (arr: string[]) => [...new Set(arr)].sort();
  const worldSummaries: WorldUniquenessSummary[] = [];
  for (let w = 1; w <= 10; w++) {
    const inWorld = entries.filter((e) => e.worldId === w);
    worldSummaries.push({
      worldId: w,
      levels: inWorld.length,
      distinctLayouts: new Set(inWorld.map((e) => e.layout)).size,
      distinctFormations: new Set(inWorld.map((e) => e.formation)).size,
      distinctObjectives: new Set(inWorld.map((e) => e.objective)).size,
      distinctHoopModes: new Set(inWorld.map((e) => e.hoop)).size,
      distinctStructures: new Set(inWorld.map((e) => e.structureShape)).size,
    });
  }

  return {
    entries,
    duplicateSignatures,
    consecutiveRepeatFlags,
    objectiveCoverage: uniq(entries.map((e) => e.objective)),
    hoopCoverage: uniq(entries.map((e) => e.hoop)),
    layoutCoverage: uniq(entries.map((e) => String(e.layout))),
    formationCoverage: uniq(entries.map((e) => String(e.formation))),
    worldSummaries,
  };
}

export function validateLevelUniqueness(levels: LevelDefinition[]): { valid: boolean; issues: UniquenessIssue[] } {
  const report = buildUniquenessReport(levels);
  const issues: UniquenessIssue[] = [];
  for (const id of report.duplicateSignatures) {
    const e = report.entries.find((x) => x.levelId === id)!;
    issues.push({ levelId: id, code: e.code, message: 'Gameplay signature duplicates another level' });
  }
  for (const p of report.consecutiveRepeatFlags) {
    const b = report.entries.find((x) => x.levelId === p.b)!;
    issues.push({ levelId: p.b, code: b.code, message: `Identical gameplay to preceding level ${p.a}` });
  }
  return { valid: issues.length === 0, issues };
}

/** Human-readable report of all 100 level identities and primary mechanics (§12 TEST 10). */
export function renderUniquenessReportMarkdown(levels: LevelDefinition[]): string {
  const report = buildUniquenessReport(levels);
  const lines: string[] = [];
  lines.push('# PROJECT CHAOS — LEVEL UNIQUENESS REPORT');
  lines.push('');
  lines.push(`Campaign levels analysed: **${report.entries.length}**`);
  lines.push(`Distinct gameplay signatures: **${new Set(report.entries.map((e) => e.key)).size}**`);
  lines.push(`Duplicate-signature levels: **${report.duplicateSignatures.length}**`);
  lines.push(`Consecutive-gameplay repeats: **${report.consecutiveRepeatFlags.length}**`);
  lines.push('');
  lines.push(`Objectives in use: ${report.objectiveCoverage.join(', ')}`);
  lines.push(`Hoop modes in use: ${report.hoopCoverage.join(', ')}`);
  lines.push(`Structure layouts in use: ${report.layoutCoverage.join(', ')}`);
  lines.push(`Enemy formations in use: ${report.formationCoverage.join(', ')}`);
  lines.push('');
  lines.push('| # | Code | Name | Layout | Formation | Objective | Hoop | Hazards | Machinery | Primary Mechanic |');
  lines.push('|---|------|------|--------|-----------|-----------|------|---------|-----------|------------------|');
  for (const e of report.entries) {
    lines.push(
      `| ${e.levelId} | ${e.code} | ${e.name} | ${e.layout} | ${e.formation} | ${e.objective} | ${e.hoop} | ${e.hazards || '—'} | ${e.machines || '—'} | ${e.primary} |`
    );
  }
  lines.push('');
  lines.push('## Per-World Uniqueness');
  lines.push('');
  lines.push('| World | Levels | Layouts | Formations | Objectives | Hoop Modes | Structures |');
  lines.push('|-------|--------|---------|------------|------------|------------|------------|');
  for (const w of report.worldSummaries) {
    lines.push(
      `| ${w.worldId} | ${w.levels} | ${w.distinctLayouts} | ${w.distinctFormations} | ${w.distinctObjectives} | ${w.distinctHoopModes} | ${w.distinctStructures} |`
    );
  }
  return lines.join('\n');
}
