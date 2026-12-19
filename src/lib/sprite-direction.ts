/**
 * Direction maths for a sprite atlas whose frames are poses around a circle.
 *
 * Pure and framework-free on purpose: the companion's pointer tracking and its
 * rendering both lean on this, and a wraparound bug here is the kind that only
 * shows up as a cat spinning the long way round on someone else's machine.
 *
 * Screen coordinates throughout, which are not maths coordinates: y grows
 * downward, so `right = 0`, `down = +π/2`, `left = ±π`, `up = -π/2`. That falls
 * straight out of `Math.atan2(pointerY - anchorY, pointerX - anchorX)`.
 */

/** Frames 0–29 walk the full circle; 30 is the front-facing neutral pose. */
export const DIRECTION_FRAMES = 30;
export const NEUTRAL_FRAME = 30;

/** Columns in the atlas. Cell 31 is deliberately blank and never rendered. */
export const ATLAS_COLUMNS = 8;
export const ATLAS_ROWS = 4;

const TAU = 2 * Math.PI;

/** Wrap any angle into (-π, π]. */
export const normalizeAngle = (angle: number) =>
  Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * The frame whose pose points closest to `angle`.
 *
 * Frame 0 faces left (-π) and the sequence runs through up, right and down, so
 * the index is the angle measured from -π in steps of 360/30 = 12 degrees. The
 * double modulo is not redundant: `Math.round` at exactly +π lands on 30, which
 * has to come back as 0 rather than the neutral frame.
 */
export const frameAt = (angle: number) =>
  ((Math.round(((normalizeAngle(angle) + Math.PI) / TAU) * DIRECTION_FRAMES) %
    DIRECTION_FRAMES) +
    DIRECTION_FRAMES) %
  DIRECTION_FRAMES;

/** Where a frame sits in the atlas, row-major and zero-based. */
export const spriteCell = (frame: number) => ({
  column: frame % ATLAS_COLUMNS,
  row: Math.floor(frame / ATLAS_COLUMNS),
});

/**
 * CSS `background-position` for a frame, as percentages.
 *
 * Percentage background positions align the *same fraction* of the image with
 * that fraction of the box, so the divisor is the number of steps between cell
 * edges (columns - 1), not the number of columns. Pair with
 * `background-size: 800% 400%`.
 */
export const spriteBackgroundPosition = (frame: number) => {
  const { column, row } = spriteCell(frame);
  return `${(column / (ATLAS_COLUMNS - 1)) * 100}% ${(row / (ATLAS_ROWS - 1)) * 100}%`;
};

/**
 * Move `from` toward `to` along the shorter arc, by at most `maxDelta`.
 *
 * Taking the shortest path is what stops a crossing of ±π unwinding the long
 * way round: the difference is normalized first, so going from 170° to -170°
 * is a 20° step rather than a 340° one.
 */
export const stepAngle = (from: number, to: number, maxDelta: number) => {
  const delta = normalizeAngle(to - from);
  if (Math.abs(delta) <= maxDelta) return normalizeAngle(to);
  return normalizeAngle(from + Math.sign(delta) * maxDelta);
};

/**
 * The gaze the cats rest at, and the angle the neutral pose hands off to.
 *
 * The neutral frame is not a point on the circle: in it the cats look out of
 * the screen at you, which is no direction in x and y at all. So entering and
 * leaving it needs somewhere on the circle to travel to, and picking that by
 * eye would be a guess.
 *
 * MEASURED, by comparing the head band of every directional frame against the
 * neutral one. The neutral pose sits closest to the downward poses (frames
 * 21-29 score ~32) and furthest from the upward ones (frames 4-6, ~52), which
 * matches the drawing: heads level and eyes forward reads as a relaxed
 * downward gaze, not a lifted chin. +96° is inside that lowest cluster and
 * clear of frame 29, which abuts the atlas's seam. Comparing whole frames
 * instead would have answered frame 29, but only because it shares a silhouette
 * with the semicircle the neutral pose was generated in.
 */
export const REST_ANGLE = (96 * Math.PI) / 180;

/**
 * Ease `from` toward `to` over `elapsed` seconds, decelerating as it arrives.
 *
 * A constant angular speed covers the last degree as fast as the first and then
 * stops dead, which is what makes a turn read as mechanical. This closes a
 * fixed *fraction* of the remaining arc per second, so the head slows into
 * position. `exp` rather than a plain multiply because the fraction has to be
 * the same per second however often frames arrive: at 144Hz the loop runs more
 * than twice as often as at 60Hz, and a per-frame fraction would turn more than
 * twice as fast.
 *
 * `speed` stays on as a ceiling. Without it a pointer appearing on the far side
 * of the circle would be met with a lurch, since a large remaining arc means a
 * large first step.
 */
export const approachAngle = (
  from: number,
  to: number,
  elapsed: number,
  { speed, responsiveness }: { speed: number; responsiveness: number },
) => {
  const delta = normalizeAngle(to - from);
  const eased = Math.abs(delta) * (1 - Math.exp(-responsiveness * elapsed));
  return stepAngle(from, to, Math.min(eased, speed * elapsed));
};

/** True once a gaze is close enough to a target to swap poses unnoticed. */
export const isSettled = (angle: number, target: number) =>
  Math.abs(normalizeAngle(target - angle)) < Math.PI / DIRECTION_FRAMES;
