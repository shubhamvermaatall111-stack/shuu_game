import type { WorldId } from '../types';

/**
 * PROJECT CHAOS — ENVIRONMENTAL EVENT SYSTEM
 *
 * Every world periodically unleashes a signature battlefield event, so no two
 * arenas across a session feel alike and the player must adapt mid-fight:
 *
 *   windGust      — a sudden crosswind that bends every airborne shot
 *   gravitySurge  — a momentary gravity spike that slams arcs downward
 *   meteor        — a falling rock that detonates on impact
 *   ionStorm      — sky lightning that strikes the defenders
 *   magneticPulse — an impulse that drags metal & enemies toward a point
 *
 * Deterministic (seeded) and event-driven: the arena ticks it and applies the
 * returned event with real physics. Events only fire once the player has taken
 * a shot, so they can never decide a level on their own.
 *
 * Pure module: no Phaser dependency.
 */

export type EnvEventKind = 'windGust' | 'gravitySurge' | 'meteor' | 'ionStorm' | 'magneticPulse';

export interface EnvEventDef {
  kind: EnvEventKind;
  label: string;
  color: string;
}

export const ENV_EVENTS: Record<EnvEventKind, EnvEventDef> = {
  windGust: { kind: 'windGust', label: 'CROSSWIND GUST', color: '#7dd3fc' },
  gravitySurge: { kind: 'gravitySurge', label: 'GRAVITY SURGE', color: '#a78bfa' },
  meteor: { kind: 'meteor', label: 'METEOR IMPACT', color: '#fb923c' },
  ionStorm: { kind: 'ionStorm', label: 'ION STORM', color: '#22d3ee' },
  magneticPulse: { kind: 'magneticPulse', label: 'MAGNETIC PULSE', color: '#f472b6' },
};

/** Which signature events each world can summon. */
export const WORLD_EVENT_TABLES: Record<WorldId, EnvEventKind[]> = {
  1: ['windGust', 'ionStorm'],
  2: ['gravitySurge', 'windGust'],
  3: ['ionStorm', 'magneticPulse'],
  4: ['windGust', 'gravitySurge'],
  5: ['magneticPulse', 'meteor'],
  6: ['meteor', 'windGust'],
  7: ['gravitySurge', 'magneticPulse'],
  8: ['meteor', 'ionStorm'],
  9: ['gravitySurge', 'magneticPulse', 'meteor'],
  10: ['meteor', 'ionStorm', 'gravitySurge', 'windGust'],
};

export class EnvironmentalEventSystem {
  private kinds: EnvEventDef[];
  private rank: number;
  private seed: number;
  private rngState: number;
  private timer: number;

  constructor(worldId: WorldId, rank: number, seed = worldId * 73856093 + rank * 19349663, overrideKinds?: EnvEventKind[]) {
    this.rank = rank;
    this.seed = seed >>> 0 || 1;
    this.rngState = this.seed;
    const kinds = overrideKinds && overrideKinds.length ? overrideKinds : WORLD_EVENT_TABLES[worldId] ?? WORLD_EVENT_TABLES[1];
    this.kinds = kinds.map((k) => ENV_EVENTS[k]);
    this.timer = this.nextInterval();
  }

  /** xorshift32 — deterministic, dependency-free. */
  private rnd(): number {
    let x = this.rngState || 1;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >> 17;
    x ^= x << 5;
    x >>>= 0;
    this.rngState = x;
    return this.rngState / 4294967296;
  }

  /** Seconds until the next event; scales down as the campaign progresses. */
  private nextInterval(): number {
    const norm = Math.min(1, Math.max(0, (this.rank - 1) / 104));
    const min = 12 - norm * 5; // 12s early → 7s late
    const max = 22 - norm * 7; // 22s early → 15s late
    return min + this.rnd() * Math.max(2, max - min);
  }

  public reset() {
    this.rngState = this.seed;
    this.timer = this.nextInterval();
  }

  /**
   * Advance the scheduler. Returns an event to trigger this frame, or null.
   * `active` gates events until the encounter is truly underway.
   */
  public update(dt: number, active: boolean): EnvEventDef | null {
    if (!active || this.kinds.length === 0) return null;
    this.timer -= dt;
    if (this.timer > 0) return null;
    this.timer = this.nextInterval();
    return this.kinds[Math.floor(this.rnd() * this.kinds.length)];
  }
}
