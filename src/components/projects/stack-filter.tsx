import Link from "next/link";
import { cn } from "@/lib/cn";
import { getStackCount, getStackFilters } from "@/lib/projects";

/**
 * The Work page's stack filter. Shown on /projects and on a tag page, so a
 * filtered view keeps a way back and says which tag it is in — "All" used to be
 * an unclickable span styled as the current item, on a row that disappeared
 * entirely once you followed one of its links.
 *
 * Counts are on the chips because the row is built from them: a tag's size is
 * the reason it is here, and seeing it saves a click into a one-item page.
 */
export const StackFilter = ({ active }: { active?: string }) => {
  const filters = getStackFilters();
  // An active tag below the threshold is appended rather than dropped, so a tag
  // page never renders this row with nothing marked in it.
  const tags =
    active && !filters.some(([tag]) => tag === active)
      ? [...filters, [active, getStackCount(active)] as [string, number]]
      : filters;
  const current = "font-bold text-accent underline underline-offset-4";

  return (
    <nav
      aria-label="Filter by stack"
      className="mt-8 flex flex-wrap gap-x-4 border-b border-rule pb-3 text-small"
    >
      <Link
        href="/projects"
        aria-current={active ? undefined : "page"}
        className={cn(
          "inline-block py-1.5",
          active ? "hover:text-accent" : current,
        )}
      >
        All
      </Link>
      {tags.map(([tag, count]) => (
        <Link
          key={tag}
          href={`/tags/${tag}`}
          aria-current={tag === active ? "page" : undefined}
          className={cn(
            "inline-block py-1.5",
            tag === active ? current : "hover:text-accent",
          )}
        >
          #{tag}
          <span className="ml-1 text-muted tabular-nums">{count}</span>
        </Link>
      ))}
    </nav>
  );
};
