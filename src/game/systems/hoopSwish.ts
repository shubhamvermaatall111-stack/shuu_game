/**
 * PROJECT CHAOS — BASKET SWISH GEOMETRY
 *
 * A shot only scores when it crosses the hoop's horizontal opening moving in the
 * direction gravity pulls it: downward on normal levels, upward on REV-G levels
 * (e.g. 2-2 GRAVITY FLIP) where shots fall upward. Kept pure and dependency-free
 * so the mandatory basket gate can be unit-tested for every gravity direction.
 */

/** Tolerance (px) above/below the rim plane a shot may cross within. */
const PLANE_TOLERANCE = 8;
/** Small velocity slack so a shot that is momentarily level still counts. */
const VELOCITY_SLACK = 0.4;

/**
 * True when a shot passes cleanly through the hoop opening along gravity.
 *
 * @param prevY     projectile y on the previous tick
 * @param y         projectile y this tick
 * @param vy        projectile vertical velocity this tick
 * @param hoopY     hoop centre y
 * @param gravityUp true on reversed-gravity levels / zones (shots fall upward)
 */
export function crossedHoopOpening(
  prevY: number,
  y: number,
  vy: number,
  hoopY: number,
  gravityUp: boolean,
): boolean {
  return gravityUp
    ? prevY >= hoopY - PLANE_TOLERANCE && y <= hoopY + 4 && vy <= VELOCITY_SLACK
    : prevY <= hoopY + PLANE_TOLERANCE && y >= hoopY - 4 && vy >= -VELOCITY_SLACK;
}

/** True when x sits inside the hoop's horizontal opening (ignoring the rims). */
export function inHoopOpening(x: number, hoopX: number, radius: number): boolean {
  return x >= hoopX - radius + 8 && x <= hoopX + radius - 8;
}
