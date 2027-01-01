import { describe, it, expect } from 'vitest';
import { ALL_LEVELS } from '../game/levels';
import { LAUNCH_POWER, LAUNCHER_X, LAUNCHER_Y, WORLD_HEIGHT, WORLD_WIDTH, WORLDS } from '../game/config/constants';
import { crossedHoopOpening, inHoopOpening } from '../game/systems/hoopSwish';
import type { LevelDefinition } from '../game/types';

/**
 * PROJECT CHAOS — "IS IT POSSIBLE TO WIN?"
 *
 * Every level is only winnable if a shot can thread the mandatory basket before
 * any objective can count (GameScene: `swishCount === 0 -> no clear`). This test
 * replays the exact aim-preview trajectory model — including the per-level
 * gravity zones (REV-G / LOW-G pockets) that sit over the ring — and proves a
 * legal drag exists that swishes every level's basket.
 *
 * The ring scores along the direction gravity pulls AT THE RING, so a ring inside
 * a reversed-gravity pocket (REV-G, e.g. 9-3 SHADOW ATRIUM) only accepts an
 * UPWARD pass — that is the "reversed basket".
 */

const G_STEP = 16.6667 * 16.6667; // ms^2 per physics step, matches the aim preview
// Slowest-reaching base bird, so the proof holds even for the weakest launcher.
const BIRD_K = LAUNCH_POWER * 1.04 * (68 / 82);

/** Solid rim bumper radius used by GameScene.createEnergyHoop. */
const RIM_RADIUS = 9;
/** Widest playable bird body — TITAN elite bird, radius 26 => 52px diameter. */
const MAX_BIRD_DIAMETER = 52;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Drag lengths (px) to try — spans tiny taps up to the max pull (135px). */
const DRAG_MAGS = [16, 20, 25, 30, 37, 45, 55, 68, 84, 102, 122, 135];

interface HoopSpec {
  x: number;
  y: number;
  radius: number;
}

/** Mirror GameScene.spawnArenaActionProps (base, un-oscillated ring positions). */
function hoopsForLevel(level: LevelDefinition): HoopSpec[] {
  const lvlRank = Math.min(105, Math.max(1, level.isDaily ? 42 : level.id));
  const prog = (lvlRank - 1) / 104;
  const stdRadius = Math.round(lerp(66, 46, prog));
  const mainX = 595 + ((lvlRank - 1) % 3) * 32;
  const mainY = 445 - (level.worldId % 3) * 26 + ((lvlRank * 13) % 32) - 16;
  switch (level.hoopMode ?? 'standard') {
    case 'wide':
      return [{ x: 620, y: 430, radius: 78 }];
    case 'tiny':
      return [{ x: 600, y: 430, radius: 44 }];
    case 'high':
      return [{ x: 612, y: 300, radius: 46 }];
    case 'low':
      return [{ x: 600, y: 516, radius: 54 }];
    case 'static':
      return [{ x: 610, y: 430, radius: 52 }];
    case 'dual':
      return [
        { x: 600, y: 356, radius: 46 },
        { x: 600, y: 500, radius: 46 },
      ];
    case 'erratic':
      return [{ x: 600, y: 400, radius: stdRadius }];
    default:
      return [{ x: mainX, y: mainY, radius: stdRadius }];
  }
}

/**
 * Effective gravity scale at a point — matches GameScene.gravityIsUpAt /
 * applyFieldForces: the FIRST gravity zone containing the point wins, otherwise
 * the level's own base gravity applies.
 */
function gravityScaleAt(level: LevelDefinition, x: number, y: number): number {
  for (const gz of level.gravityZones ?? []) {
    if (Math.abs(x - gz.x) <= gz.w / 2 && Math.abs(y - gz.y) <= gz.h / 2) return gz.gravityScale;
  }
  return level.gravityScale ?? WORLDS[level.worldId].gravityY;
}

/** Replay a single shot with the aim-preview physics (zone-aware) and report a swish. */
function shotSwishes(level: LevelDefinition, vx0: number, vy0: number, hoop: HoopSpec, gravityUp: boolean): boolean {
  let x = LAUNCHER_X;
  let y = LAUNCHER_Y;
  let vx = vx0;
  let vy = vy0;
  for (let t = 0; t < 1500; t++) {
    const prevY = y;
    vy += 0.001 * 1.15 * gravityScaleAt(level, x, y) * G_STEP;
    vx *= 0.9975;
    vy *= 0.9975;
    x += vx;
    y += vy;
    if (x < 0 || x > WORLD_WIDTH || y < -800 || y > WORLD_HEIGHT + 800) break;
    if (inHoopOpening(x, hoop.x, hoop.radius) && crossedHoopOpening(prevY, y, vy, hoop.y, gravityUp)) {
      return true;
    }
  }
  return false;
}

/** Scan every aim direction / power and return true if ANY shot threads the hoop. */
function hoopReachable(level: LevelDefinition, hoop: HoopSpec): boolean {
  const gravityUp = gravityScaleAt(level, hoop.x, hoop.y) < 0;
  for (let deg = 0; deg < 360; deg += 1.5) {
    const rad = (deg * Math.PI) / 180;
    for (const mag of DRAG_MAGS) {
      const vx = -Math.cos(rad) * mag * BIRD_K;
      const vy = -Math.sin(rad) * mag * BIRD_K;
      if (shotSwishes(level, vx, vy, hoop, gravityUp)) return true;
    }
  }
  return false;
}

describe('PROJECT CHAOS — every level is winnable (basket is reachable)', () => {
  it(
    "a legal shot can thread every level's mandatory basket",
    () => {
      const unreachable: string[] = [];
      for (const level of ALL_LEVELS) {
        const ok = hoopsForLevel(level).some((h) => hoopReachable(level, h));
        if (!ok) unreachable.push(`${level.code} ${level.name}`);
      }
      expect(unreachable, `levels with an unreachable basket: ${unreachable.join(', ')}`).toEqual([]);
    },
    30000,
  );

  it('every hoop opening physically clears the widest bird body', () => {
    // The rims are solid (radius 9 bumpers), so the real opening between them is
    // 2*(radius-9). If that is not wider than the widest bird (TITAN elite,
    // radius 26 => 52px diameter), no shot can fit and the level is impossible.
    const tooTight: string[] = [];
    for (const level of ALL_LEVELS) {
      for (const h of hoopsForLevel(level)) {
        const gap = 2 * (h.radius - RIM_RADIUS);
        if (gap <= MAX_BIRD_DIAMETER) tooTight.push(`${level.code} ${level.name} (r${h.radius} gap ${gap}px)`);
      }
    }
    expect(tooTight, `hoops too narrow for the birds: ${tooTight.join(', ')}`).toEqual([]);
  });

  it(
    'a reversed-gravity ring accepts an upward pass and is reachable',
    () => {
      // Rings sitting inside a REV-G pocket score the opposite way (the shot must
      // rise through the basket). At least one level must exercise this, and every
      // such reversed ring must still be winnable.
      const reversedCases: Array<{ name: string; level: LevelDefinition; hoop: HoopSpec }> = [];
      for (const level of ALL_LEVELS) {
        for (const h of hoopsForLevel(level)) {
          if (gravityScaleAt(level, h.x, h.y) < 0) reversedCases.push({ name: `${level.code} ${level.name}`, level, hoop: h });
        }
      }
      expect(reversedCases.length, 'at least one level has a reversed-gravity basket').toBeGreaterThan(0);
      const unwinnable = reversedCases.filter((c) => !hoopReachable(c.level, c.hoop)).map((c) => c.name);
      expect(unwinnable, `reversed rings not reachable upward: ${unwinnable.join(', ')}`).toEqual([]);
    },
    20000,
  );
});
