import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatMonthYear,
  formatMonthYearLong,
  formatProjectDate,
  isoDate,
  projectDateKey,
} from "./date";

describe("date helpers", () => {
  it("formats a full date in UTC", () => {
    expect(formatDate("2026-10-12", "en-US")).toBe("Oct 12, 2026");
  });

  it("does not shift the day for late-UTC timestamps", () => {
    expect(formatDate("2026-10-12T23:30:00Z", "en-US")).toBe("Oct 12, 2026");
  });

  it("formats month and year", () => {
    expect(formatMonthYear("2026-08-03", "en-US")).toBe("Aug 2026");
  });

  it("returns an ISO day for <time dateTime>", () => {
    expect(isoDate("2026-05-21T10:00:00Z")).toBe("2026-05-21");
  });

  it("formats a long month heading", () => {
    expect(formatMonthYearLong("2026-11-05", "en-US")).toBe("November 2026");
  });
});

describe("formatProjectDate", () => {
  it("renders a full date in full", () => {
    expect(formatProjectDate("2026-12-05", "en-GB")).toBe("5 Dec 2026");
  });

  it("renders a month-precision date as a month", () => {
    expect(formatProjectDate("2026-11", "en-GB")).toBe("Nov 2026");
  });

  it("renders a year-only date as a year", () => {
    /*
     * The case that decided the field's shape. `dark-room` is from 2019 and
     * only the year is known — a required full date would have meant inventing
     * a day, and a made-up "1 Jan 2019" reads as a fact.
     */
    expect(formatProjectDate("2019", "en-GB")).toBe("2019");
  });

  it("returns anything unparseable verbatim", () => {
    // A visible wrong string is easier to notice than "Invalid Date", and far
    // easier than a silently plausible one.
    expect(formatProjectDate("soon", "en-GB")).toBe("soon");
    expect(formatProjectDate("2026-13-45", "en-GB")).not.toContain("Invalid");
  });

  it("does not shift the day across time zones", () => {
    // `formatDate` formats in UTC for this reason; a build machine in Auckland
    // must not render the 5th as the 6th.
    expect(formatProjectDate("2026-12-05", "en-GB")).toContain("5");
  });
});

describe("projectDateKey", () => {
  it("sorts a bare year as the END of that year", () => {
    /*
     * `2026` sorts before `2026-11-30` as a plain string, which would put a
     * year-only project at the wrong end of the list. Neither is known to be
     * later, so the coarser value does not get to claim it is earlier.
     */
    expect(projectDateKey("2026")).toBe("2026-12-31");
    expect(projectDateKey("2026") > "2026-11-30").toBe(true);
  });

  it("leaves a full date alone", () => {
    expect(projectDateKey("2026-12-05")).toBe("2026-12-05");
  });

  it("orders mixed precisions sensibly", () => {
    const sorted = ["2019", "2026-11-30", "2021", "2026-11"]
      .map(projectDateKey)
      .sort()
      .reverse();

    expect(sorted).toEqual([
      "2026-11-31", // "2026-11" padded to the end of November
      "2026-11-30",
      "2021-12-31",
      "2019-12-31",
    ]);
  });
});
