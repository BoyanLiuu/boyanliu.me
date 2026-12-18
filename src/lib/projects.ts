import { siteConfig } from "@/config/site";
import { projectDateKey } from "@/lib/date";
import { allProjects } from "content-collections";
import { countValues, includeDrafts, pickBySlug, visible } from "./content";

export type Project = (typeof allProjects)[number];

/** Ordered by `order`, then newest date. Drafts only in development. */
export const getProjects = (): Project[] =>
  visible(allProjects, includeDrafts).sort(
    (a, b) =>
      (a.order ?? 99) - (b.order ?? 99) ||
      // `projectDateKey` pads a coarse value to the end of its period, so a
      // year-only project does not sort as 1 January.
      projectDateKey(b.date).localeCompare(projectDateKey(a.date)),
  );

export const getProjectBySlug = (slug: string): Project | undefined =>
  getProjects().find((project) => project.slug === slug);

/**
 * The home page's Selected work: hand-picked slugs from `site.featuredProjects`,
 * in the order they are listed there. Deliberately not date-ordered — the newest
 * case study is not always the one worth leading with.
 */
export const getFeaturedProjects = (): Project[] =>
  pickBySlug(
    getProjects(),
    siteConfig.featuredProjects,
    "site.json featuredProjects",
  );

/** Skills derived from project stacks: [["go", 2], ["postgres", 1], …]. */
export const getSkillCounts = (): [string, number][] =>
  countValues(getProjects(), (project) => project.stack);

/**
 * How many projects a stack tag has to cover before it earns a place in the
 * Work page's filter row.
 *
 * THREE, BECAUSE BELOW IT THE CONTROL LIES. Every stack tag used to be listed —
 * 26 of them over two wrapped lines — and twelve were on a single project, so
 * "filtering" by one narrowed the list to a project already visible in it. The
 * long tail is not deleted: it moves to each case study's Stack line, where a
 * tag is about the project you are reading rather than a facet of the archive.
 */
export const MIN_FILTER_PROJECTS = 3;

/** Stack tags worth filtering by, most used first, with their project counts. */
export const getStackFilters = (): [string, number][] =>
  getSkillCounts().filter(([, count]) => count >= MIN_FILTER_PROJECTS);

/** The project count for one stack tag, for a tag below the filter threshold. */
export const getStackCount = (tag: string): number =>
  getSkillCounts().find(([name]) => name === tag)?.[1] ?? 0;
