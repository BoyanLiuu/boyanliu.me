import Link from "next/link";
import type { ComponentProps, ElementType, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Page width and outer margins: 20 / 32px, content capped at 72rem (1152px). */
export const Container = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "mx-auto w-full max-w-[calc(72rem+4rem)] px-5 md:px-8",
      className,
    )}
    {...props}
  />
);

/** The Swiss grid: 4 columns on phones, 8 on tablets, 12 from 1024px. */
export const Grid = <T extends ElementType = "div">({
  as,
  className,
  ...props
}: { as?: T } & Omit<ComponentProps<T>, "as">) => {
  const Tag = (as ?? "div") as ElementType;
  return (
    <Tag
      className={cn(
        "grid grid-cols-4 gap-x-4 md:grid-cols-8 md:gap-x-6 lg:grid-cols-12",
        className,
      )}
      {...props}
    />
  );
};

/** Horizontal rule: 1px between rows, 2px above groups. */
export const Rule = ({
  weight = 1,
  className,
}: {
  weight?: 1 | 2;
  className?: string;
}) => (
  <hr
    className={cn(
      "border-0 border-rule",
      weight === 2 ? "border-t-2" : "border-t",
      className,
    )}
  />
);

/** Small meta label (dates, stacks, captions). */
export const Label = ({ className, ...props }: ComponentProps<"span">) => (
  <span className={cn("text-label font-medium", className)} {...props} />
);

/** The accent full stop after headlines. Decorative only. */
export const Mark = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn(
      "ml-[0.05em] inline-block size-[0.16em] rounded-full bg-accent align-baseline",
      className,
    )}
  />
);

/** The page headline. */
export const Display = ({ className, ...props }: ComponentProps<"h1">) => (
  <h1
    className={cn(
      "font-display text-display font-semibold text-balance break-words",
      className,
    )}
    {...props}
  />
);

/** Groups page sections (kept as a wrapper so pages can add spacing). */
export const Sections = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={className} {...props} />
);

/** A page section: large display title (with an optional `aside` beside it), content underneath. */
export const Section = ({
  title,
  id,
  aside,
  children,
  className,
  hideTitle = false,
}: {
  title: string;
  id?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /**
   * Drop the visible heading, keep the accessible one.
   *
   * For a section whose page already names it — a tag page is headed `#react`
   * and followed by a row of stack filters, so a "Projects" heading under that
   * repeats what the reader just read. The `aria-label` stays either way: a
   * section with no name is worse to navigate by than a redundant one is to
   * look at.
   */
  hideTitle?: boolean;
}) => (
  <section
    id={id}
    aria-label={title}
    className={cn(
      "scroll-mt-24",
      // The top padding separates a section's heading from whatever precedes
      // it. With the whole header row suppressed there is nothing to separate,
      // and it reads as a hole between the page title and the first row.
      hideTitle && aside === undefined ? undefined : "pt-16 lg:pt-24",
      className,
    )}
  >
    {hideTitle && aside === undefined ? null : (
      <div className="relative z-20 flex flex-wrap items-center gap-x-6 gap-y-4">
        {hideTitle ? null : (
          <h2 className="font-display text-section font-bold">{title}</h2>
        )}
        {aside}
      </div>
    )}
    <div className={hideTitle ? undefined : "mt-8 lg:mt-10"}>{children}</div>
  </section>
);

/** "All work →" style link under a section: an outlined pill. */
export const MoreLink = ({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) => (
  <p className={cn("mt-8", className)}>
    <Link
      href={href}
      className="inline-flex items-center rounded-full border border-rule px-5 py-2.5 text-small font-semibold transition-colors hover:border-ink hover:bg-wash"
    >
      {children}
    </Link>
  </p>
);

/** A table-like row with a 1px top rule. Pass column spans to the children. */
export const Row = ({ className, ...props }: ComponentProps<"div">) => (
  <Grid className={cn("border-t border-rule py-5", className)} {...props} />
);
