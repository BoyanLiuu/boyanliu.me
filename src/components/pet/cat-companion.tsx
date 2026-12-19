"use client";

import { useEffect, useRef } from "react";
import {
  NEUTRAL_FRAME,
  REST_ANGLE,
  approachAngle,
  frameAt,
  isSettled,
  spriteBackgroundPosition,
} from "@/lib/sprite-direction";

/*
 * 2560x1280, eight columns by four rows of 320px cells. Re-encoded from the
 * supplied `cats-duo-360-smooth.png`, which is not in this repo:
 *
 *   cwebp -q 80 -alpha_q 100 -m 6 cats-duo-360-smooth.png -o duo-360.webp
 *
 * 2316KB to 360KB. Measured against the source at q80: mean channel error
 * 3.4/255 and not one alpha mismatch, which is invisible at the ~160px this
 * renders at. q90 cost 47% more bytes to halve an error nobody can see.
 */
const ATLAS = "/cats/duo-360.webp";

/** Ceiling on how fast the gaze may travel. The reference demo's default. */
const DEFAULT_SPEED = 7.5;

/**
 * How much of the remaining arc the gaze closes per second, which is what makes
 * a turn decelerate instead of stopping dead. Around 12 reads as attentive: the
 * cats are most of the way to you within a tenth of a second and settle over
 * the next couple of frames.
 */
const RESPONSIVENESS = 12;

/** How long the outgoing pose takes to dissolve when the gaze cuts. */
const CUT_MS = 140;

/**
 * Pointer distance, as a fraction of the sprite's width, inside which the cats
 * give up and face front. Without it they whip around as the pointer crosses
 * their own anchor, where a pixel of travel is a large change in angle.
 */
const DEFAULT_DEAD_ZONE = 0.09;

/** The anchor sits at head level, not at the centre of the cell. */
const ANCHOR_X = 0.5;
const ANCHOR_Y = 0.3;

/** A frame longer than this is a tab coming back from the background. */
const MAX_FRAME_SECONDS = 0.05;

/**
 * Two cats in the corner of the page who watch the pointer.
 *
 * The atlas holds 30 poses around the circle plus a front-facing neutral, so
 * "looking at you" is a frame lookup rather than a rotation. Three things are
 * kept apart deliberately: the maths lives in `@/lib/sprite-direction` and is
 * tested there, this file owns the pointer tracking and the animation loop, and
 * the rendering is two stacked divs whose `background-position` moves.
 *
 * NOTHING HERE GOES THROUGH REACT STATE. The loop runs at display refresh rate,
 * so the angle, the target and the frame on screen are locals inside the effect,
 * and the only write is a direct `style` touch on a frame change. A `useState`
 * per frame would re-render the tree 60 times a second to move a background.
 */
export const CatCompanion = ({
  speed = DEFAULT_SPEED,
  deadZone = DEFAULT_DEAD_ZONE,
}: {
  /** Radians per second the gaze may travel toward the pointer. */
  speed?: number;
  /** Dead-zone radius, as a fraction of the sprite's rendered width. */
  deadZone?: number;
}) => {
  const petRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  // Read inside the loop rather than listed as a dependency of it, so changing
  // the speed never tears down the loop and restarts the animation.
  const speedRef = useRef(speed);
  const deadZoneRef = useRef(deadZone);

  useEffect(() => {
    speedRef.current = speed;
    deadZoneRef.current = deadZone;
  }, [speed, deadZone]);

  useEffect(() => {
    const pet = petRef.current;
    const ghost = ghostRef.current;
    if (!pet || !ghost) return;

    /*
     * `resting` is the cats facing front with nothing to follow. `settling` is
     * them on their way back to that: still a real gaze on the circle, easing
     * toward REST_ANGLE, and only swapping to the neutral pose once the two are
     * within half a frame of each other.
     */
    let mode: "resting" | "tracking" | "settling" = "resting";
    let angle = REST_ANGLE;
    let target = REST_ANGLE;
    let shown = -1;
    let lastTime = 0;
    let frameHandle = 0;

    const draw = (frame: number) => {
      if (frame === shown) return;
      shown = frame;
      pet.style.backgroundPosition = spriteBackgroundPosition(frame);
    };

    /*
     * Reduced motion keeps the interaction and drops the travel: the gaze snaps
     * to its target instead of turning there, and a cut does not dissolve. The
     * cats still look at you, they just do not visibly move.
     */
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    /*
     * Change pose without travelling through the ones in between, dissolving the
     * outgoing frame on a layer above.
     *
     * THE SPRITE SET HAS NO HEAD-LIFT AXIS. Its 30 poses are one circular
     * dimension, an in-plane direction, so easing from the resting downward gaze
     * to straight-up has to pass through left or right: there is no pose on a
     * path through the front, because none was drawn. Sweeping is what a turret
     * does. An animal whose attention is caught looks straight at the thing, so
     * for a pointer that simply appears, this cuts and lets the old pose fade
     * out rather than showing a rotation nobody would make.
     */
    const cutTo = (frame: number) => {
      if (!reduceMotion.matches && shown >= 0) {
        ghost.style.transition = "none";
        ghost.style.backgroundPosition = spriteBackgroundPosition(shown);
        ghost.style.opacity = "1";
        // Read back, so the browser starts the transition from opacity 1 rather
        // than collapsing both writes into one frame and showing no fade.
        void ghost.offsetWidth;
        ghost.style.transition = `opacity ${CUT_MS}ms ease-out`;
        ghost.style.opacity = "0";
      }
      draw(frame);
    };

    /*
     * The anchor is cached because reading `getBoundingClientRect` inside a
     * pointermove handler forces layout on every mouse event. The element is
     * `position: fixed`, so only a resize can move it.
     */
    let anchorX = 0;
    let anchorY = 0;
    let width = 0;
    const measure = () => {
      const box = pet.getBoundingClientRect();
      anchorX = box.left + box.width * ANCHOR_X;
      anchorY = box.top + box.height * ANCHOR_Y;
      width = box.width;
    };

    /** Give up on the pointer and turn back to front. */
    const faceFront = () => {
      if (mode === "resting") return;
      if (reduceMotion.matches) {
        mode = "resting";
        angle = REST_ANGLE;
        draw(NEUTRAL_FRAME);
        return;
      }
      mode = "settling";
      target = REST_ANGLE;
    };

    const aimAt = (x: number, y: number) => {
      const dx = x - anchorX;
      const dy = y - anchorY;
      if (Math.hypot(dx, dy) < width * deadZoneRef.current) {
        faceFront();
        return;
      }
      const aim = Math.atan2(dy, dx);
      target = aim;
      /*
       * A pointer that was not there a moment ago gets looked at, not turned
       * toward. Only an appearance cuts; once tracking, the pointer is something
       * the cats can see moving, and following it round is the right motion.
       */
      if (mode === "resting") {
        angle = aim;
        cutTo(frameAt(aim));
      }
      mode = "tracking";
    };

    const tick = (time: number) => {
      frameHandle = requestAnimationFrame(tick);
      const elapsed = lastTime
        ? Math.min((time - lastTime) / 1000, MAX_FRAME_SECONDS)
        : 0;
      lastTime = time;
      if (mode === "resting" || elapsed === 0) return;

      if (reduceMotion.matches) {
        angle = target;
      } else {
        angle = approachAngle(angle, target, elapsed, {
          speed: speedRef.current,
          responsiveness: RESPONSIVENESS,
        });
      }

      // The hand-off: once the gaze has eased to within half a frame of the
      // rest angle, the neutral pose replaces it. The two poses are adjacent in
      // the artwork, so the swap is not a visible step.
      if (mode === "settling" && isSettled(angle, REST_ANGLE)) {
        mode = "resting";
        angle = REST_ANGLE;
        draw(NEUTRAL_FRAME);
        return;
      }
      draw(frameAt(angle));
    };

    const onPointerMove = (event: PointerEvent) =>
      aimAt(event.clientX, event.clientY);

    /*
     * Decoded before the first paint of the sprite, so the cats fade in whole
     * rather than appearing as a half-loaded atlas. It is 360KB of decoration,
     * which is why it is fetched here instead of preloaded in the document head
     * where it would compete with the hero.
     */
    const atlas = new Image();
    atlas.src = ATLAS;
    const reveal = () => {
      // Attached here rather than in the markup on purpose. A background-image
      // in the server-rendered style has the browser fetching the atlas during
      // the first paint of every page; by the time this runs the bytes are
      // already in cache, so it paints immediately and costs the initial load
      // nothing.
      pet.style.backgroundImage = `url(${ATLAS})`;
      ghost.style.backgroundImage = `url(${ATLAS})`;
      pet.setAttribute("data-ready", "");
    };
    atlas.decode().then(reveal, reveal);

    measure();
    draw(NEUTRAL_FRAME);
    frameHandle = requestAnimationFrame(tick);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("blur", faceFront);
    document.documentElement.addEventListener("pointerleave", faceFront);

    return () => {
      cancelAnimationFrame(frameHandle);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", measure);
      window.removeEventListener("blur", faceFront);
      document.documentElement.removeEventListener("pointerleave", faceFront);
    };
  }, []);

  return (
    <div
      ref={petRef}
      aria-hidden
      // Out of the accessibility tree, so a browser test has nothing else to
      // hold on to.
      data-cat-companion
      /*
       * Decorative, so it is out of the accessibility tree and out of the way of
       * the pointer: `pointer-events-none` keeps it from eating clicks on
       * anything it floats over. It sits under the header and search dialog,
       * both at z-50.
       */
      className="pointer-events-none fixed right-4 bottom-4 z-40 hidden aspect-square w-28 bg-no-repeat opacity-0 transition-opacity duration-500 data-ready:opacity-100 sm:block sm:w-32 lg:w-40 print:hidden"
      style={{
        // 8 columns x 4 rows of the atlas scaled to one cell in the box. The
        // image itself is attached once decoded; see the effect.
        backgroundSize: "800% 400%",
        // Set on the server too, so the first painted frame is the neutral pose
        // rather than the top-left one.
        backgroundPosition: spriteBackgroundPosition(NEUTRAL_FRAME),
      }}
    >
      {/* The outgoing pose during a cut, dissolving over the new one. Idle at
          zero opacity the rest of the time, and never drawn to while tracking. */}
      <div
        ref={ghostRef}
        data-cat-ghost
        className="absolute inset-0 bg-no-repeat opacity-0"
        style={{ backgroundSize: "800% 400%" }}
      />
    </div>
  );
};
