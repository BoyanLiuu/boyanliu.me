import { siteConfig } from "@/config/site";

type DateInput = string | Date;

const toDate = (value: DateInput) =>
  value instanceof Date ? value : new Date(value);

/** "Oct 12, 2026". Formatted in UTC so build machines in any time zone agree. */
export const formatDate = (
  value: DateInput,
  locale: string = siteConfig.locale,
): string =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(toDate(value));

/** "Oct 2026". */
export const formatMonthYear = (
  value: DateInput,
  locale: string = siteConfig.locale,
): string =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(toDate(value));

/** "2026-10-12", for <time dateTime>. */
export const isoDate = (value: DateInput): string =>
  toDate(value).toISOString().slice(0, 10);

/** "November 2026", for section headings. */
export const formatMonthYearLong = (
  value: DateInput,
  locale: string = siteConfig.locale,
): string =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(toDate(value));

/**
 * A project's date, formatted to WHATEVER PRECISION IT WAS GIVEN.
 *
 * `2026-12-05` → "Dec 5, 2026", `2026-11` → "Nov 2026", `2019` → "2019".
 *
 * THE PRECISION IS PART OF THE DATA, not a formatting choice. Projects
 * replaced a bare `year` with a date, and two of them are old enough that only
 * the year is known — `dark-room` (2019) and `frontend-mentor` (2021). A
 * required full date would have meant inventing a day for those, which is
 * worse than saying less: a made-up "Jan 1, 2019" reads as a fact.
 *
 * So the field accepts three widths and this renders each honestly. Anything
 * unparseable comes back verbatim rather than as "Invalid Date", because a
 * visible wrong string is easier to notice and fix than a silently plausible
 * one.
 */
export const formatProjectDate = (
  value: string,
  locale: string = siteConfig.locale,
): string => {
  const trimmed = value.trim();

  if (/^\d{4}$/.test(trimmed)) return trimmed;

  /*
   * SHAPE IS NOT VALIDITY, which this learned the hard way: `2026-13-45`
   * matches the pattern below and `Intl.DateTimeFormat` throws `RangeError:
   * Invalid time value` on it, so the version that only checked the shape did
   * not return the value verbatim — it crashed the page rendering it. My own
   * test caught it.
   */
  const real = (value: string) => !Number.isNaN(new Date(value).getTime());

  if (/^\d{4}-\d{2}$/.test(trimmed) && real(`${trimmed}-01`)) {
    return formatMonthYear(`${trimmed}-01`, locale);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && real(trimmed)) {
    return formatDate(trimmed, locale);
  }

  return trimmed;
};

/**
 * A sortable key for a project date of any precision.
 *
 * `2026` alone sorts BEFORE `2026-11-30` lexicographically, which would put a
 * year-only project at the wrong end of a list of dated ones. Padding to the
 * END of the year makes a bare year sort as the latest thing in it, which is
 * the right reading of "sometime in 2026" against "5 December 2026" — neither
 * is known to be later, so the coarser one does not get to claim it is
 * earlier.
 */
export const projectDateKey = (value: string): string => {
  const trimmed = value.trim();
  if (/^\d{4}$/.test(trimmed)) return `${trimmed}-12-31`;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-31`;
  return trimmed;
};
