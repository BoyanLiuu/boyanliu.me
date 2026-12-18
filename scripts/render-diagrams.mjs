/**
 * Render every Mermaid source in `content/diagrams/` to an SVG in
 * `public/diagrams/`.
 *
 * WHY PRE-RENDER RATHER THAN DRAW IN THE BROWSER. Mermaid is a sizeable
 * client bundle, and a client-rendered diagram is not in the HTML — so it is
 * missing from view-source, from print, from a feed reader, and from the page
 * before JavaScript arrives. This site keeps its text in the HTML and makes no
 * third-party request at runtime; a diagram should not be the exception. The
 * source stays editable text, which was the whole point of using Mermaid, and
 * the cost moves to authoring time where it belongs.
 *
 * WHY PLAYWRIGHT RATHER THAN `mermaid-cli`. The CLI brings Puppeteer and its
 * own Chromium download, which pnpm blocks by default — and Playwright, with a
 * browser already installed, is a devDependency here for the end-to-end tests.
 * One browser instead of two.
 *
 * Usage:
 *
 *     pnpm diagrams            # render everything that changed
 *     pnpm diagrams --force    # re-render all of it
 */
import { chromium } from "@playwright/test";
import { createReadStream } from "node:fs";
import http from "node:http";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(root, "content/diagrams");
const outDir = path.join(root, "public/diagrams");
const force = process.argv.includes("--force");

const fail = (message) => {
  console.error(`render-diagrams: ${message}`);
  process.exit(1);
};

/**
 * The site's palette, handed to Mermaid rather than letting it use its own.
 *
 * This is the thing that makes a Mermaid diagram belong to this portfolio
 * instead of looking like a generic flowchart: the lavender-and-grey default
 * matches nothing here. Values are the design tokens, converted from the
 * `oklch()` definitions in `globals.css`.
 */
const THEME = {
  theme: "base",
  /*
   * NO HTML LABELS, AND THIS IS LOAD-BEARING. Mermaid defaults to wrapping
   * every label in `<foreignObject>`, which renders when the SVG is inlined by
   * a browser and renders as NOTHING when the same file is loaded through an
   * `<img>` tag — which is how every other asset on this site is embedded.
   * Measured: the first render produced a broken-image icon and one
   * `foreignObject`. With this off, labels are real `<text>` and the file is a
   * portable image.
   *
   * The cost is that labels cannot contain HTML, so `<br/>` is the only break
   * available and there is no inline emphasis.
   */
  htmlLabels: false,
  flowchart: {
    htmlLabels: false,
    useMaxWidth: true,
    /*
     * Mermaid's default wrap width breaks LONG TOKENS MID-WORD rather than
     * widening the node — measured: "clerkMiddleware" rendered as
     * "clerkMiddlew are" and "/api/cron/sweep" as "/api/cron/swe ep". Raising
     * it lets an identifier or a path stay intact, which matters more here
     * than node width, since most labels are code.
     */
    wrappingWidth: 260,
  },
  themeVariables: {
    background: "#ffffff",
    /*
     * `mainBkg` and `nodeBorder` are the variables flowchart NODES actually
     * read; `primaryColor` alone left every plain rectangle with no box at all
     * while the stadium and cylinder shapes drew fine — measured in a render,
     * not guessed from the docs.
     */
    mainBkg: "#f6f2ef",
    nodeBorder: "#cfc7c1",
    nodeTextColor: "#1c1a19",
    primaryColor: "#f6f2ef",
    primaryTextColor: "#1c1a19",
    primaryBorderColor: "#cfc7c1",
    lineColor: "#8a7f79",
    secondaryColor: "#efe9e4",
    tertiaryColor: "#faf7f5",
    fontFamily:
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: "19px",
    clusterBkg: "#f6f2ef",
    clusterBorder: "#ddd5cf",
    edgeLabelBackground: "#ffffff",
  },
};

/** Every `.mmd` under `content/diagrams`, including one level of subfolder. */
const sources = async (dir, prefix = "") => {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const found = [];
  for (const entry of entries) {
    const next = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await sources(next, path.join(prefix, entry.name))));
    } else if (entry.name.endsWith(".mmd")) {
      found.push({
        name: path.join(prefix, entry.name.replace(/\.mmd$/, "")),
        file: next,
      });
    }
  }
  return found;
};

const found = await sources(sourceDir);
if (found.length === 0) {
  console.log("render-diagrams: nothing in content/diagrams/");
  process.exit(0);
}

/*
 * WHICH DIAGRAMS NEED RENDERING, DECIDED BEFORE ANYTHING IS STARTED.
 *
 * The source's hash is written into the SVG, so an unchanged diagram is not
 * re-rendered — and a changed one cannot be forgotten. This matters because the
 * SVG is committed: without the check, every run would produce a diff from
 * Mermaid's non-deterministic ids.
 *
 * The check runs before the browser is launched, not inside the render loop,
 * because `pnpm build` runs this script and the SVGs are committed — so the
 * usual run has nothing to do. Launching Chromium first made every build depend
 * on an installed browser to do no work, which broke CI and any fresh clone
 * that had not run `playwright install`.
 */
const stale = [];
let skipped = 0;

for (const { name, file } of found) {
  const source = await readFile(file, "utf8");
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
  const out = path.join(outDir, `${name}.svg`);

  if (!force) {
    const existing = await readFile(out, "utf8").catch(() => null);
    if (existing?.includes(`data-source-hash="${hash}"`)) {
      skipped += 1;
      continue;
    }
  }
  stale.push({ name, source, hash, out });
}

if (stale.length === 0) {
  console.log(`render-diagrams: ${skipped} unchanged, nothing to render`);
  process.exit(0);
}

/*
 * Mermaid is loaded from the installed package rather than a CDN, so a build
 * with no network still renders and the version is the one in the lockfile.
 */
const mermaidPath = path.join(
  root,
  "node_modules/mermaid/dist/mermaid.esm.min.mjs",
);
await stat(mermaidPath).catch(() =>
  fail("mermaid is not installed — run `pnpm install`"),
);

/*
 * A throwaway static server over the repository root.
 *
 * Chromium refuses `import()` from a `file://` page, and mermaid's ESM build
 * imports its own chunks — so inlining one file is not enough either. Serving
 * `node_modules` over http for the length of the run makes the relative
 * imports resolve, binds to loopback only, and goes away when the script
 * exits.
 */
const server = http.createServer((request, response) => {
  const file = path.join(root, decodeURIComponent(request.url.split("?")[0]));
  if (!file.startsWith(root)) {
    response.writeHead(403).end();
    return;
  }
  if (request.url === "/__blank") {
    response
      .writeHead(200, { "content-type": "text/html" })
      .end("<!doctype html><title>r</title>");
    return;
  }
  response.writeHead(200, { "content-type": "text/javascript" });
  createReadStream(file)
    .on("error", () => response.end())
    .pipe(response);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium
  .launch()
  .catch(() =>
    fail(
      `${stale.length} diagram(s) changed and need re-rendering, but Chromium is not installed — run \`pnpm exec playwright install chromium\``,
    ),
  );
const page = await browser.newPage();
await page.goto(`${origin}/__blank`);

let rendered = 0;

for (const { name, source, hash, out } of stale) {
  const svg = await page.evaluate(
    async ([src, themeConfig, modulePath]) => {
      const mermaid = (await import(modulePath)).default;
      mermaid.initialize({ startOnLoad: false, ...themeConfig });
      const { svg } = await mermaid.render("d", src);
      return svg;
    },
    [source, THEME, `${origin}/node_modules/mermaid/dist/mermaid.esm.min.mjs`],
  );

  if (!svg.startsWith("<svg")) fail(`${name}: mermaid returned no SVG`);

  /*
   * `width`/`height` attributes are stripped so the SVG scales to its
   * container the way every other asset here does; `viewBox` carries the
   * aspect ratio. Mermaid emits a `max-width` style that pins it otherwise.
   */
  /*
   * ONLY THE ROOT `<svg>` LOSES ITS WIDTH AND HEIGHT. A global replace here
   * also stripped them from every node `<rect>`, which zero-sized every
   * rectangular node — the stadium and cylinder shapes are `<path>` and have
   * no such attributes, so they survived and the bug looked like a theming
   * problem for two rounds of guessing.
   */
  const openTag = svg.slice(0, svg.indexOf(">") + 1);
  const scalable =
    openTag
      .replace(/\s(width|height)="[^"]*"/g, "")
      .replace(
        /style="[^"]*max-width:[^"]*"/g,
        'style="width:100%;height:auto"',
      )
      .replace("<svg ", `<svg data-source-hash="${hash}" `) +
    svg.slice(openTag.length);

  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${scalable}\n`);
  console.log(`  ${name}.svg  ${scalable.length} bytes`);
  rendered += 1;
}

await browser.close();
server.close();
console.log(`render-diagrams: ${rendered} rendered, ${skipped} unchanged`);
