import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { CodeBlock } from "./code-block";
import { LivePoll, Playground, YouTube } from "./embeds";

/** Internal links use next/link; external links open normally with safe rel attributes. */
const Anchor = ({ href = "", ...props }: ComponentProps<"a">) => {
  if (href.startsWith("/") || href.startsWith("#"))
    return <Link href={href} {...props} />;
  return <a href={href} rel="noopener noreferrer" {...props} />;
};

/** A highlighted note. Usage in MDX: <Callout title="Note">…</Callout> */
export const Callout = ({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) => (
  <aside className="rounded-card border border-rule bg-wash px-5 py-4">
    {title && (
      <p className="mb-1 text-small font-semibold text-accent">{title}</p>
    )}
    <div className="[&>*+*]:mt-3">{children}</div>
  </aside>
);

/**
 * An image with an optional caption. Usage in MDX: <Figure src="/…" alt="…" width={800} height={600} caption="…" />
 * Shown at its own size up to the column width (never stretched); width and height reserve its space.
 */
export const Figure = ({
  src,
  alt,
  caption,
  width,
  height,
}: {
  src: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
}) => (
  <figure className="my-8">
    {/* eslint-disable-next-line @next/next/no-img-element -- MDX images have unknown dimensions */}
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      className="h-auto max-w-full rounded-card border border-rule"
    />
    {caption && (
      <figcaption className="mt-2 text-label text-muted">{caption}</figcaption>
    )}
  </figure>
);

/**
 * A Mermaid diagram, rendered ahead of time. Usage in MDX:
 *
 *     <Diagram name="tiny-url/architecture" alt="…" caption="…" />
 *
 * The source lives at `content/diagrams/<name>.mmd` and `pnpm diagrams` turns
 * it into `public/diagrams/<name>.svg`. This only embeds the result, so the
 * diagram is an ordinary image: no Mermaid in the client bundle, present in
 * the HTML for view-source, print and feed readers, and no third-party
 * request — which is the same standard the fonts here are held to.
 *
 * THE ALT TEXT IS REQUIRED AND IS NOT THE CAPTION. A diagram is the one place
 * a reader who cannot see it loses the most, and Mermaid gives no alt of its
 * own. Describe what the diagram SHOWS; use the caption for what it means.
 *
 * Two things learned building the renderer, worth knowing before editing a
 * `.mmd`: keep labels short, because Mermaid wraps long text into unreadable
 * stacks and an explanation that needs reading belongs in the prose; and HTML
 * labels are off, so `<br/>` is the only break available — the default wraps
 * every label in `<foreignObject>`, which renders as nothing when the SVG is
 * loaded through an `<img>`.
 *
 * WHY THIS DOES NOT REUSE `Figure`. A screenshot is a window into another
 * surface, so a border tells the reader where that surface ends. A diagram has
 * no edge of its own: it is line work on the page's own ground, and its nodes
 * already carry their own borders. Framing it draws a second rectangle around
 * a drawing made of rectangles. So the diagram sits unframed, with the caption
 * directly beneath it.
 */
export const Diagram = ({
  name,
  alt,
  caption,
}: {
  name: string;
  alt: string;
  caption?: string;
}) => (
  <figure className="my-8" data-diagram>
    {/* eslint-disable-next-line @next/next/no-img-element -- a pre-rendered SVG, deliberately not next/image */}
    <img
      src={`/diagrams/${name}.svg`}
      alt={alt}
      loading="lazy"
      className="h-auto w-full"
    />
    {caption && (
      <figcaption className="mt-3 text-label text-muted">{caption}</figcaption>
    )}
  </figure>
);

export const mdxComponents = {
  a: Anchor,
  pre: CodeBlock,
  Callout,
  Figure,
  Diagram,
  YouTube,
  Playground,
  LivePoll,
};
