/** Hosts allowed in <Playground>. Anything else renders nothing, so MDX cannot embed arbitrary pages. */
export const PLAYGROUND_HOSTS = ["stackblitz.com", "codesandbox.io"];

export const isAllowedPlayground = (src: string): boolean => {
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      PLAYGROUND_HOSTS.some(
        (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
};

/** YouTube ids are 11 characters of [A-Za-z0-9_-]. */
export const isYouTubeId = (id: string): boolean =>
  /^[A-Za-z0-9_-]{11}$/.test(id);

/**
 * Livepoll's own origin. The <LivePoll> embed takes a slug rather than a URL,
 * so MDX cannot point the frame at anything else — the origin is not an input.
 */
export const LIVEPOLL_ORIGIN = "https://livepoll-khaki.vercel.app";

/** Livepoll slugs are exactly eight base62 characters, as its own routes require. */
export const isLivePollSlug = (slug: string): boolean =>
  /^[0-9A-Za-z]{8}$/.test(slug);
