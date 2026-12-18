"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * Navigation link for a section (e.g. /blog and /blog/*). On its own section it gets
 * `aria-current="page"` and `data-active`; style the active state with `data-[active]:`.
 *
 * NOTHING IS ACTIVE ON THE HOME PAGE. The header used to light its first item there, so a
 * segmented control always had a selected segment — but the home page is not Work, and
 * saying so sent you to a different page than the one highlighted. The mobile menu never
 * did this, so the two disagreed. An empty track is the honest state: the home page is
 * reached by the wordmark, which is not one of the segments.
 */
export const NavLink = ({
  href,
  ...props
}: ComponentProps<typeof Link> & { href: string }) => {
  const pathname = usePathname();
  const current = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      data-active={current ? "" : undefined}
      {...props}
    />
  );
};
