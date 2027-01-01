/**
 * PROJECT CHAOS — DIFFICULTY DIRECTOR
 *
 * Owns the campaign's difficulty curve. Every tuning knob the physics layer uses
 * to build an arena — enemy toughness, structure sturdiness, launcher threat and
 * the counter-battery cadence — is derived here from a single monotonic level
 * rank, so difficulty rises smoothly instead of jumping between worlds.
 *
 * It also implements the performance-aware balancing required by the design:
 * a player who keeps failing the SAME level with poor accuracy is handed a
 * gently eased arena (no physics cheats, no unavoidable attacks — just tuning),
 * while strong players keep the full curve.
 *
 * Pure module: no Phaser, fully deterministic, unit-testable.
 */

export interface DifficultyProfile {
  /** Multiplier on the player's bird power for this level. */
  levelPowerScale: number;
  /** Multiplier applied to every enemy's base HP. */
  enemyHpScale: number;
  /** Multiplier applied to every destructible block's base HP. */
  blockHpScale: number;
  /** Damage an enemy counter-battery shell deals to the launcher. */
  shellDamage: number;
  /** Seconds between a turret's counter-battery shots. */
  turretInterval: number;
  /** Base crosswind force (signed) applied to airborne shots. */
  windForce: number;
  /** True when the subtle struggling-player assistance is active. */
  assist: boolean;
}

/** Prior performance on the level about to be played. */
export interface AssistSignal {
  attempts: number;
  /** Best accuracy (0..100) the player has ever achieved on this level. */
  bestAccuracy: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Normalised 0..1 campaign ramp for a level rank (1..105, daily pinned to L42). */
export function difficultyRamp(rank: number, isDaily = false): number {
  const r = Math.min(105, Math.max(1, isDaily ? 42 : rank));
  return (r - 1) / 104;
}

export function directDifficulty(rank: number, isDaily = false, assist: AssistSignal | null = null): DifficultyProfile {
  const r = Math.min(105, Math.max(1, isDaily ? 42 : rank));
  const norm = (r - 1) / 104;

  // Performance-aware balancing: three-plus failed attempts with a low best
  // accuracy marks the player as struggling on this specific level.
  const struggling = Boolean(assist && assist.attempts >= 3 && assist.bestAccuracy < 45);
  const aid = struggling ? 1 : 0;

  const levelPowerScale = 1 + norm * (1 - aid * 0.2);
  const enemyHpScale = (1 + norm * 1.05) * (1 - aid * 0.12);
  const blockHpScale = (1 + norm * 0.82) * (1 - aid * 0.1);
  const shellDamage = Math.round(lerp(24, 42, norm) * (1 - aid * 0.18));
  // Keep breathing room between counter-battery volleys while preserving a monotonic ramp.
  const turretInterval = lerp(5.8, 3.4, norm) * (1 + aid * 0.25);

  const dir = r % 2 === 0 ? 1 : -1;
  const windForce = r >= 15 ? dir * Number((0.06 + ((r - 15) / 90) * 0.24).toFixed(3)) : 0;

  return {
    levelPowerScale: Number(levelPowerScale.toFixed(3)),
    enemyHpScale: Number(enemyHpScale.toFixed(3)),
    blockHpScale: Number(blockHpScale.toFixed(3)),
    shellDamage,
    turretInterval: Number(turretInterval.toFixed(3)),
    windForce,
    assist: struggling,
  };
}
