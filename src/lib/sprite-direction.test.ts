import { describe, expect, it } from "vitest";
import {
  DIRECTION_FRAMES,
  NEUTRAL_FRAME,
  REST_ANGLE,
  approachAngle,
  frameAt,
  isSettled,
  normalizeAngle,
  spriteBackgroundPosition,
  spriteCell,
  stepAngle,
} from "./sprite-direction";

const rad = (degrees: number) => (degrees * Math.PI) / 180;

describe("frameAt", () => {
  it("maps the cardinal screen directions onto the frames the artwork draws", () => {
    // Verified against the atlas itself: frame 0 faces left, 15 faces right,
    // and up and down fall between a pair of 12-degree poses.
    expect(frameAt(rad(-180))).toBe(0);
    expect(frameAt(rad(180))).toBe(0);
    expect(frameAt(rad(0))).toBe(15);
    expect([7, 8]).toContain(frameAt(rad(-90)));
    expect([22, 23]).toContain(frameAt(rad(90)));
  });

  it("never returns the neutral or blank cell, anywhere on the circle", () => {
    // The bug: Math.round at +π lands on 30, which is the front-facing neutral
    // pose. Without the wrap, a pointer a hair short of due-left would snap the
    // cats to face the viewer, and cell 31 is empty, so an off-by-one past it
    // renders nothing at all.
    for (let degrees = -360; degrees <= 360; degrees += 0.5) {
      const frame = frameAt(rad(degrees));
      expect(frame).toBeGreaterThanOrEqual(0);
      expect(frame).toBeLessThan(DIRECTION_FRAMES);
      expect(frame).not.toBe(NEUTRAL_FRAME);
    }
  });

  it("is unchanged by adding whole turns", () => {
    for (const degrees of [-180, -96, -42, 0, 37, 90, 179]) {
      expect(frameAt(rad(degrees) + 2 * Math.PI)).toBe(frameAt(rad(degrees)));
      expect(frameAt(rad(degrees) - 4 * Math.PI)).toBe(frameAt(rad(degrees)));
    }
  });
});

describe("stepAngle", () => {
  it("crosses the ±180° seam the short way", () => {
    // The bug: a plain `to - from` sends 170° → -170° on a 340° tour of the
    // circle, so the cats sweep through right, down and left to reach a pose
    // 20° away.
    const stepped = stepAngle(rad(170), rad(-170), rad(5));
    expect(stepped).toBeCloseTo(rad(175), 6);

    // Within reach, it lands exactly rather than overshooting.
    expect(stepAngle(rad(170), rad(-170), rad(30))).toBeCloseTo(rad(-170), 6);
  });

  it("stays inside (-π, π] so the frame lookup never sees a wound-up angle", () => {
    let angle = rad(170);
    for (let i = 0; i < 40; i += 1) {
      angle = stepAngle(angle, rad(-170), rad(5));
      expect(angle).toBeGreaterThan(-Math.PI - 1e-9);
      expect(angle).toBeLessThanOrEqual(Math.PI + 1e-9);
    }
    expect(angle).toBeCloseTo(rad(-170), 6);
  });

  it("holds still when it is already there", () => {
    expect(stepAngle(rad(42), rad(42), rad(5))).toBeCloseTo(rad(42), 6);
  });
});

describe("spriteCell and spriteBackgroundPosition", () => {
  it("walks the atlas row-major", () => {
    expect(spriteCell(0)).toEqual({ column: 0, row: 0 });
    expect(spriteCell(7)).toEqual({ column: 7, row: 0 });
    expect(spriteCell(8)).toEqual({ column: 0, row: 1 });
    expect(spriteCell(NEUTRAL_FRAME)).toEqual({ column: 6, row: 3 });
  });

  it("puts the last column and row flush against the edge", () => {
    // The bug: dividing by 8 columns rather than the 7 steps between their
    // edges. Every frame would sit slightly left of its cell, and the right
    // column would bleed in a slice of its neighbour.
    expect(spriteBackgroundPosition(0)).toBe("0% 0%");
    expect(spriteBackgroundPosition(7)).toBe("100% 0%");
    expect(spriteBackgroundPosition(24)).toBe("0% 100%");
    expect(spriteBackgroundPosition(NEUTRAL_FRAME)).toBe(
      `${(6 / 7) * 100}% 100%`,
    );
  });
});

describe("approachAngle", () => {
  const options = { speed: 7.5, responsiveness: 12 };
  const frame = 1 / 60;

  it("decelerates as it arrives instead of stopping dead", () => {
    // The bug a constant speed has: the last degree is covered as fast as the
    // first, so the head halts rather than settles. 30° is short enough that
    // the easing governs every step; over a long arc the speed ceiling does,
    // and the first steps are deliberately equal.
    let angle = 0;
    const steps: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      const next = approachAngle(angle, rad(30), frame, options);
      steps.push(Math.abs(next - angle));
      angle = next;
    }
    expect(steps[0]).toBeLessThan(options.speed * frame);
    for (let i = 1; i < steps.length; i += 1) {
      expect(steps[i]).toBeLessThan(steps[i - 1]);
    }
  });

  it("obeys the speed ceiling on the first step of a long turn", () => {
    // Without the cap, closing a fraction of a near-half-circle in one frame is
    // a lurch rather than a turn.
    const moved = Math.abs(approachAngle(0, rad(179), frame, options));
    expect(moved).toBeLessThanOrEqual(options.speed * frame + 1e-9);
  });

  it("turns at the same rate however often frames arrive", () => {
    // The bug: closing a fixed fraction per *frame* rather than per second
    // makes a 144Hz display turn more than twice as fast as a 60Hz one.
    const travel = (step: number, seconds: number) => {
      let angle = 0;
      for (let t = 0; t < seconds - 1e-9; t += step) {
        angle = approachAngle(angle, rad(90), step, options);
      }
      return angle;
    };
    expect(travel(1 / 144, 0.5)).toBeCloseTo(travel(1 / 60, 0.5), 2);
  });

  it("reaches the target rather than creeping forever", () => {
    let angle = rad(-170);
    for (let i = 0; i < 240; i += 1) {
      angle = approachAngle(angle, rad(170), frame, options);
    }
    expect(isSettled(angle, rad(170))).toBe(true);
  });

  it("still takes the short way across the seam", () => {
    const stepped = approachAngle(rad(175), rad(-175), frame, options);
    expect(stepped).toBeGreaterThan(rad(175) - 1e-9);
  });
});

describe("isSettled and REST_ANGLE", () => {
  it("hands over within half a frame step, so the pose swap is invisible", () => {
    expect(isSettled(REST_ANGLE, REST_ANGLE)).toBe(true);
    expect(isSettled(REST_ANGLE + rad(5), REST_ANGLE)).toBe(true);
    expect(isSettled(REST_ANGLE + rad(7), REST_ANGLE)).toBe(false);
  });

  it("rests on a pose the neutral frame resembles", () => {
    // Measured from the artwork: the neutral pose matches the downward-looking
    // frames and not the upward ones, so a rest angle above the horizon would
    // hand off with a visible jerk.
    expect(frameAt(REST_ANGLE)).toBeGreaterThanOrEqual(21);
    expect(frameAt(REST_ANGLE)).toBeLessThanOrEqual(27);
  });
});

describe("normalizeAngle", () => {
  it("folds whole turns away", () => {
    expect(normalizeAngle(rad(370))).toBeCloseTo(rad(10), 6);
    expect(normalizeAngle(rad(-370))).toBeCloseTo(rad(-10), 6);
    expect(normalizeAngle(rad(540))).toBeCloseTo(Math.PI, 6);
  });
});
