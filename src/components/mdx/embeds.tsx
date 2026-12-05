"use client";

import { useState } from "react";
import { Label } from "@/components/swiss/layout";
import {
  isAllowedPlayground,
  isLivePollSlug,
  isYouTubeId,
  LIVEPOLL_ORIGIN,
} from "@/lib/embed";

/** Click-to-load YouTube: nothing is requested from YouTube until the reader presses play. */
export const YouTube = ({ id, title }: { id: string; title: string }) => {
  const [loaded, setLoaded] = useState(false);
  if (!isYouTubeId(id)) return null;
  return (
    <figure className="my-8">
      <div className="relative aspect-video border border-rule bg-wash">
        {loaded ? (
          <iframe
            className="absolute inset-0 size-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={() => setLoaded(true)}
            className="absolute inset-0 flex flex-col items-start justify-end gap-2 p-5 text-left hover:text-accent"
          >
            <span className="font-display text-h2 font-bold">▶ Play video</span>
            <span className="text-small text-muted">
              {title} · loads from YouTube
            </span>
          </button>
        )}
      </div>
    </figure>
  );
};

/**
 * A live Livepoll poll, embedded the way any publisher embeds one: one
 * <iframe> and no script of theirs on this page. Usage in MDX:
 * <LivePoll slug="Fmwk2026" title="…" height={540} />
 *
 * It takes a SLUG, NOT A URL, so the origin is fixed in `embed.ts` and cannot
 * be supplied by the content. And no `sandbox` attribute: the poll needs its
 * own scripts, its own origin's storage and a WebSocket, which is every
 * permission a sandbox would be removing, so writing one would be decoration.
 * The frame is cross-origin, so it is already a separate browsing context —
 * that isolation is the whole reason Livepoll ships an iframe rather than a
 * widget.
 *
 * Livepoll also offers an auto-height script the host includes. It is
 * deliberately not used here: it would mean running another origin's
 * JavaScript on this site to save a scrollbar.
 *
 * So the height is fixed — and a fixed height is exactly the cost of choosing
 * an iframe, because the frame cannot know its own content. Two heights rather
 * than one, because the poll's question wraps onto a second line on a phone:
 * measured at 390px wide, the same poll is 572px tall against 539px on
 * desktop, and a single value either clips the narrow case or leaves a band of
 * empty green in the wide one.
 */
export const LivePoll = ({
  slug,
  title,
  height = 540,
  narrowHeight = height + 48,
  caption,
}: {
  slug: string;
  title: string;
  height?: number;
  narrowHeight?: number;
  caption?: string;
}) => {
  if (!isLivePollSlug(slug)) return null;
  return (
    <figure className="my-8">
      <iframe
        src={`${LIVEPOLL_ORIGIN}/embed/${slug}`}
        title={title}
        loading="lazy"
        /* Custom properties, because an inline style cannot carry a breakpoint. */
        style={
          {
            "--poll-h": `${height}px`,
            "--poll-h-narrow": `${narrowHeight}px`,
          } as React.CSSProperties
        }
        className="h-[var(--poll-h-narrow)] w-full rounded-card border border-rule md:h-[var(--poll-h)]"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {caption && (
        <figcaption className="mt-2 text-label text-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

/** Sandboxed code playground (StackBlitz / CodeSandbox only), lazy-loaded. */
export const Playground = ({
  src,
  title,
  height = 480,
}: {
  src: string;
  title: string;
  height?: number;
}) => {
  if (!isAllowedPlayground(src)) return null;
  return (
    <figure className="my-8">
      <iframe
        src={src}
        title={title}
        loading="lazy"
        style={{ height }}
        className="w-full border border-rule"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <figcaption className="mt-2">
        <Label>{title}</Label>
      </figcaption>
    </figure>
  );
};
