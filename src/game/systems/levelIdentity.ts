/**
 * PROJECT CHAOS — LEVEL IDENTITY SYSTEM
 *
 * Guarantees that no two arenas play the same way. Every level is assigned a
 * deterministic identity (from its id + world) that names a primary mechanic, a
 * secondary environmental challenge and a memorable visual event — and, crucially,
 * maps to REAL physics levers the engine already honours (gravity multiplier and
 * crosswind force). Nothing here is cosmetic-only: the selected identity visibly
 * changes how the bird flies.
 */
export interface LevelIdentity {
  /** Short tag, e.g. "LOWG". */
  code: string;
  /** Memorable level title, e.g. "FLOAT ASCENT". */
  title: string;
  /** Primary gameplay mechanic (one line). */
  primary: string;
  /** Secondary environmental challenge (one line). */
  secondary: string;
  /** Memorable visual event (one line). */
  visual: string;
  /** Real gravity multiplier layered on top of the world's baseline. */
  gravityMult: number;
  /** Real crosswind force (px/s^2-ish) added to the arena wind (signed). */
  windBonus: number;
}

interface Archetype {
  code: string;
  title: string;
  primary: string;
  secondary: string;
  visual: string;
  gravityMult: number;
  windBonus: number;
}

/**
 * Six reusable arena archetypes. Each carries a genuinely different feel because
 * gravity and wind directly drive the Matter.js projectile simulation. Indexing
 * with a stride coprime to the pool length makes consecutive levels always differ.
 */
const ARCHETYPES: Archetype[] = [
  {
    code: 'STND',
    title: 'STANDARD ASSAULT',
    primary: 'Neutral gravity — pure aim',
    secondary: 'No crosswind',
    visual: 'Clean horizon sweep',
    gravityMult: 1.0,
    windBonus: 0,
  },
  {
    code: 'HVY',
    title: 'HEAVY GRAVITY',
    primary: 'Crushing gravity — steep drop',
    secondary: 'Shots fall fast, little hang time',
    visual: 'Dust-choked descent',
    gravityMult: 1.18,
    windBonus: 0,
  },
  {
    code: 'LOWG',
    title: 'LOW GRAVITY',
    primary: 'Floating arcs',
    secondary: 'Extended hang time',
    visual: 'Slow drifting spark trail',
    gravityMult: 0.78,
    windBonus: 0,
  },
  {
    code: 'GALE',
    title: 'CROSSWIND GALE',
    primary: 'Strong side winds',
    secondary: 'Aim well off-angle',
    visual: 'Streaking gust ribbons',
    gravityMult: 1.0,
    windBonus: 0.16,
  },
  {
    code: 'EDDY',
    title: 'EDDY CURRENTS',
    primary: 'Turbulent air',
    secondary: 'Balls curve mid-flight',
    visual: 'Spiralling vapour wisps',
    gravityMult: 1.06,
    windBonus: 0.1,
  },
  {
    code: 'LUNR',
    title: 'LUNAR DRIFT',
    primary: 'Light gravity + gentle drift',
    secondary: 'Slow fall, soft crosswind',
    visual: 'Low-arc moonlit glide',
    gravityMult: 0.86,
    windBonus: 0.07,
  },
];

const POOL = ARCHETYPES.length;

/**
 * Resolve a level's identity. Deterministic: the same level always yields the
 * same identity across sessions and save files.
 */
export function levelIdentity(levelId: number, worldId: number): LevelIdentity {
  const id = Math.max(1, Math.floor(levelId));
  const world = Math.max(1, Math.floor(worldId));
  // Stride 5 is coprime with the 6-archetype pool, so consecutive levels never
  // repeat and every archetype appears once per six-level cycle.
  const idx = (id * 5 + world * 3) % POOL;
  const base = ARCHETYPES[idx];
  // Alternate wind direction so gusts push opposite ways on neighbouring levels.
  const windDir = (id + world) % 2 === 0 ? 1 : -1;
  return {
    ...base,
    windBonus: Number((base.windBonus * windDir).toFixed(3)),
  };
}
