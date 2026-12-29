import type { ProjectileType } from '../types';

/**
 * PROJECT CHAOS — COMBAT DIRECTOR
 *
 * A pure-logic, framework-free system that watches how the player actually plays
 * (accuracy, damage output, time taken, how repetitively they lean on a single
 * bird) and selects an enemy tactic accordingly. The director never manipulates
 * physics directly — it only biases the *existing* enemy AI behaviours, so the
 * difficulty it applies is progressive, transparent and always survivable.
 *
 * Metrics are fed in from the GameScene each frame; the director exposes an
 * `EnemyTactic` label, an aggression dial (0..1) and a fire-rate multiplier that
 * the arena applies to counter-battery artillery.
 */
export type EnemyTactic = 'PATROL' | 'INTERCEPT' | 'ADAPT' | 'SUPPRESS' | 'REGROUP';

/** One-line, player-facing description of what each tactic means. */
export const TACTIC_LABELS: Record<EnemyTactic, string> = {
  PATROL: 'Defenders on standby',
  INTERCEPT: 'Hunters scrambling to intercept your birds',
  ADAPT: 'Guardians shielding against your usual play',
  SUPPRESS: 'Saboteurs jamming your abilities',
  REGROUP: 'Defenders regrouping',
};

export interface DirectorMetrics {
  shotsFired: number;
  shotsHit: number;
  /** Seconds elapsed in the level so far. */
  elapsed: number;
  /** Monotonic campaign ramp, 0 (level 1) .. 1 (final level). */
  levelProgress: number;
}

export class CombatDirector {
  private shots = 0;
  private hits = 0;
  private damage = 0;
  private elapsed = 0;
  private levelProgress = 0;

  private launches = 0;
  private lastType: ProjectileType | null = null;
  private sameTypeStreak = 0;
  private abilities = 0;

  private tacticValue: EnemyTactic = 'PATROL';
  private aggressionValue = 0.35;

  /** Reset every metric — called at the start of each level. */
  reset(): void {
    this.shots = 0;
    this.hits = 0;
    this.damage = 0;
    this.elapsed = 0;
    this.levelProgress = 0;
    this.launches = 0;
    this.lastType = null;
    this.sameTypeStreak = 0;
    this.abilities = 0;
    this.tacticValue = 'PATROL';
    this.aggressionValue = 0.35;
  }

  /** Register a launched bird — used to detect repeated attack strategies. */
  recordLaunch(type: ProjectileType): void {
    this.launches++;
    if (type === this.lastType) this.sameTypeStreak++;
    else {
      this.lastType = type;
      this.sameTypeStreak = 1;
    }
  }

  /** Signature ability fired — a small extra threat signal for the director. */
  recordAbility(): void {
    this.abilities++;
  }

  /** Accumulate damage the player has actually dealt (blocks + enemies). */
  addDamage(amount: number): void {
    if (amount > 0) this.damage += amount;
  }

  /** Feed live arena metrics and re-evaluate the chosen tactic + aggression. */
  observe(m: DirectorMetrics): void {
    this.shots = m.shotsFired;
    this.hits = m.shotsHit;
    this.elapsed = m.elapsed;
    this.levelProgress = Math.max(0, Math.min(1, m.levelProgress));
    this.tacticValue = this.selectTactic();
    this.aggressionValue = this.selectAggression();
  }

  private selectTactic(): EnemyTactic {
    const acc = this.accuracy;
    // A player who is clearly struggling gets mercy, never a spike.
    if (this.elapsed > 12 && this.shots >= 3 && acc < 0.3) return 'REGROUP';
    if (this.elapsed > 14 && acc > 0.66 && this.damage > 420) return 'INTERCEPT';
    if (this.sameTypeStreak >= 4) return 'ADAPT';
    if (this.elapsed > 45 && this.shots <= 6) return 'SUPPRESS';
    return 'PATROL';
  }

  private selectAggression(): number {
    // Progressive base pressure that rises smoothly across the campaign.
    let a = 0.2 + this.levelProgress * 0.6;
    if (this.tacticValue === 'INTERCEPT') a += 0.18;
    if (this.tacticValue === 'SUPPRESS') a += 0.1;
    if (this.tacticValue === 'REGROUP') a -= 0.28;
    // Merciful ramp-in for brand-new levels.
    if (this.elapsed < 6) a -= 0.12;
    return Math.max(0.1, Math.min(1, a));
  }

  get accuracy(): number {
    return this.shots > 0 ? this.hits / this.shots : 0;
  }

  /** 0..1 — how hard the opposition is pressing right now. */
  get aggression(): number {
    return this.aggressionValue;
  }

  get currentTactic(): EnemyTactic {
    return this.tacticValue;
  }

  get tacticDescription(): string {
    return TACTIC_LABELS[this.tacticValue];
  }

  /**
   * Multiplier applied to the counter-battery re-arm interval. Higher aggression
   * => defenders fire sooner, but the floor keeps every window reactable.
   */
  get fireRateMultiplier(): number {
    return 1 / (0.72 + this.aggressionValue * 0.65);
  }
}
