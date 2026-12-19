import { expect, test } from "@playwright/test";

/*
 * The unit suite proves the direction maths; this proves it is wired to a real
 * pointer in a real browser. It catches the failures the maths cannot see: an
 * ancestor transform breaking `position: fixed` so the anchor is measured in
 * the wrong place, the atlas 404ing, or the listeners never being attached.
 */

const companion = "[data-cat-companion]";

/** Column and row the atlas is showing, read back out of the percentages. */
const cellFrom = (position: string) => {
  const [x, y] = position.split(" ").map((part) => Number.parseFloat(part));
  return { column: Math.round((x / 100) * 7), row: Math.round((y / 100) * 3) };
};

test("the cats look where the pointer is, and face front when it is on them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  const pet = page.locator(companion);
  await expect(pet).toBeVisible();
  // Set once the atlas has decoded, which is also what fades the cats in.
  await expect(pet).toHaveAttribute("data-ready", "", { timeout: 15_000 });

  const box = (await pet.boundingBox())!;
  const anchorX = box.x + box.width * 0.5;
  const anchorY = box.y + box.height * 0.3;
  const cell = async () =>
    cellFrom(
      await pet.evaluate((node) => getComputedStyle(node).backgroundPosition),
    );

  // Frame 30, the front-facing neutral pose, before the pointer has moved.
  expect(await cell()).toEqual({ column: 6, row: 3 });

  // Due left of the anchor is frame 0, the first cell of the atlas.
  await page.mouse.move(20, anchorY);
  await expect.poll(cell).toEqual({ column: 0, row: 0 });

  // Due right is frame 15: row 1, column 7.
  await page.mouse.move(1260, anchorY);
  await expect.poll(cell).toEqual({ column: 7, row: 1 });

  // Straight up is frame 7 or 8, which straddle -90°.
  await page.mouse.move(anchorX, 20);
  await expect
    .poll(async () => {
      const { column, row } = await cell();
      return row * 8 + column;
    })
    .toBeGreaterThanOrEqual(7);

  // Inside the dead zone they give up and face front again.
  await page.mouse.move(anchorX, anchorY);
  await expect.poll(cell).toEqual({ column: 6, row: 3 });
});

test("the cats look up at a pointer that appears, and turn back when it goes", async ({
  page,
}) => {
  /*
   * Two different motions, and the regression in each case looks correct in
   * every other test here because the cats do end up facing the right way.
   *
   * On a pointer appearing, easing the gaze there sweeps it through left or
   * right, since the atlas has no pose for a head coming up through the front.
   * On the pointer leaving, drawing the neutral frame outright cuts from
   * whatever direction they were looking.
   */
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const pet = page.locator(companion);
  await expect(pet).toHaveAttribute("data-ready", "", { timeout: 15_000 });

  // Record every distinct frame the sprite shows, by watching its style.
  await pet.evaluate((node) => {
    const seen: number[] = [];
    (window as unknown as { frames: number[] }).frames = seen;
    new MutationObserver(() => {
      const [x, y] = getComputedStyle(node)
        .backgroundPosition.split(" ")
        .map(Number.parseFloat);
      const frame = Math.round((y / 100) * 3) * 8 + Math.round((x / 100) * 7);
      if (seen.at(-1) !== frame) seen.push(frame);
    }).observe(node, { attributes: true, attributeFilter: ["style"] });
  });
  const drain = () =>
    page.evaluate(() => {
      const store = window as unknown as { frames: number[] };
      const taken = store.frames.slice();
      store.frames.length = 0;
      return taken;
    });

  /*
   * A pointer arriving in the far corner, the way one enters the window, is
   * looked at rather than turned toward: one change of pose, no sweep through
   * the directions in between. The sprite set has no head-lift axis, so easing
   * there would route the gaze through left or right, which is not a motion an
   * animal makes.
   */
  await page.mouse.move(60, 60);
  await page.waitForTimeout(900);
  const entering = await drain();
  expect(entering).toHaveLength(1);
  // Up and to the left of the cats in the bottom-right corner.
  expect(entering[0]).toBeGreaterThanOrEqual(0);
  expect(entering[0]).toBeLessThanOrEqual(5);
  // And the outgoing pose is dissolved by the layer above, not just swapped.
  await expect(page.locator("[data-cat-ghost]")).toHaveCSS("opacity", "0");

  // And leaving the document entirely.
  await pet.evaluate(() =>
    document.documentElement.dispatchEvent(new PointerEvent("pointerleave")),
  );
  await page.waitForTimeout(900);
  const leaving = await drain();
  expect(leaving.length).toBeGreaterThan(4);
  // The neutral pose is the end of the turn, not the start of it.
  expect(leaving.at(-1)).toBe(30);
  expect(leaving.slice(0, -1)).not.toContain(30);
});

test("the companion never swallows a click meant for the page", async ({
  page,
}) => {
  await page.goto("/");
  const pet = page.locator(companion);
  await expect(pet).toBeVisible();
  await expect(pet).toHaveCSS("pointer-events", "none");
});
