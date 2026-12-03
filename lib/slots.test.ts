import { describe, expect, it } from "vitest";
import { formatSlot } from "@/lib/format";
import { bookableDays, dayTimes, isBookable, MAX_DAYS_AHEAD, nextSlots } from "@/lib/slots";

const labels = (now: string) => nextSlots(new Date(now)).map(formatSlot);

describe("nextSlots", () => {
  it("offers the next three business days, one time each", () => {
    // Wednesday, Dec 2, 2026, 8 p.m. in New York.
    expect(labels("2026-12-02T20:00:00-05:00")).toEqual([
      "Thu, Dec 3, 2:00 PM ET",
      "Fri, Dec 4, 10:30 AM ET",
      "Mon, Dec 7, 4:00 PM ET",
    ]);
  });

  it("never offers today, even early in the morning", () => {
    expect(labels("2026-12-02T06:00:00-05:00")[0]).toBe("Thu, Dec 3, 2:00 PM ET");
  });

  it("skips the weekend", () => {
    // Friday afternoon.
    expect(labels("2026-12-04T15:00:00-05:00")).toEqual([
      "Mon, Dec 7, 2:00 PM ET",
      "Tue, Dec 8, 10:30 AM ET",
      "Wed, Dec 9, 4:00 PM ET",
    ]);
  });

  it("uses New York's date, not UTC's", () => {
    // 11 p.m. Wednesday in New York is already Thursday in UTC.
    expect(labels("2026-12-02T23:00:00-05:00")[0]).toBe("Thu, Dec 3, 2:00 PM ET");
  });

  it("keeps wall-clock times across daylight saving", () => {
    // Daylight saving ends Sunday, Nov 1, 2026.
    const slots = nextSlots(new Date("2026-10-29T12:00:00-04:00"));
    expect(slots.map(formatSlot)).toEqual([
      "Fri, Oct 30, 2:00 PM ET",
      "Mon, Nov 2, 10:30 AM ET",
      "Tue, Nov 3, 4:00 PM ET",
    ]);
    expect(slots[0]).toBe("2026-10-30T18:00:00.000Z"); // EDT, UTC-4
    expect(slots[1]).toBe("2026-11-02T15:30:00.000Z"); // EST, UTC-5
  });

  it("returns as many slots as asked for, all in the future", () => {
    const now = new Date("2026-12-02T20:00:00-05:00");
    const slots = nextSlots(now, 5);
    expect(slots).toHaveLength(5);
    for (const slot of slots) expect(isBookable(slot, now)).toBe(true);
  });
});

describe("isBookable", () => {
  const now = new Date("2026-12-02T20:00:00-05:00");

  it("rejects past times", () => {
    expect(isBookable("2026-11-25T10:30:00-05:00", now)).toBe(false);
  });

  it(`rejects times more than ${MAX_DAYS_AHEAD} days out`, () => {
    expect(isBookable("2027-01-15T10:00:00-05:00", now)).toBe(false);
  });

  it("rejects text that isn't a time", () => {
    expect(isBookable("next tuesday", now)).toBe(false);
  });

  it("accepts an offered slot", () => {
    expect(isBookable(nextSlots(now)[0], now)).toBe(true);
  });

  // New Dec 3 (#12c): any weekday time in working hours can be picked, so the rules are stricter.
  it("accepts any half hour in working hours on a weekday", () => {
    expect(isBookable("2026-12-07T09:00:00-05:00", now)).toBe(true); // Mon 9:00
    expect(isBookable("2026-12-08T16:30:00-05:00", now)).toBe(true); // Tue 16:30
  });

  it("rejects weekends, nights, odd minutes and today", () => {
    expect(isBookable("2026-12-05T10:00:00-05:00", now)).toBe(false); // Saturday
    expect(isBookable("2026-12-07T08:30:00-05:00", now)).toBe(false); // before 9
    expect(isBookable("2026-12-07T17:00:00-05:00", now)).toBe(false); // 17:00 is the end
    expect(isBookable("2026-12-07T10:15:00-05:00", now)).toBe(false); // not a half hour
    expect(isBookable("2026-12-02T21:00:00-05:00", now)).toBe(false); // later today, but at night
    expect(isBookable("2026-12-02T23:30:00-05:00", now)).toBe(false);
  });

  it(`stops after ${MAX_DAYS_AHEAD} days`, () => {
    expect(isBookable("2026-12-16T10:00:00-05:00", now)).toBe(true); // Wed, 14 days out
    expect(isBookable("2026-12-17T10:00:00-05:00", now)).toBe(false); // 15 days out
  });
});

describe("bookableDays and dayTimes", () => {
  const now = new Date("2026-12-02T20:00:00-05:00"); // Wednesday evening

  it("lists the business days from tomorrow for two weeks", () => {
    const days = bookableDays(now).map((d) => d.key);
    expect(days[0]).toBe("2026-12-03");
    expect(days).not.toContain("2026-12-05");
    expect(days).not.toContain("2026-12-06");
    expect(days.at(-1)).toBe("2026-12-16");
    expect(days).toHaveLength(10);
  });

  it("offers 16 half-hour starts from 9:00 to 16:30 New York time", () => {
    const times = dayTimes({ year: 2026, month: 12, day: 7 }).map(formatSlot);
    expect(times).toHaveLength(16);
    expect(times[0]).toBe("Mon, Dec 7, 9:00 AM ET");
    expect(times.at(-1)).toBe("Mon, Dec 7, 4:30 PM ET");
  });

  it("keeps wall-clock times in summer too", () => {
    expect(formatSlot(dayTimes({ year: 2027, month: 7, day: 6 })[0])).toBe("Tue, Jul 6, 9:00 AM ET");
  });

  it("every listed time is bookable", () => {
    for (const day of bookableDays(now)) {
      for (const time of dayTimes(day)) expect(isBookable(time, now)).toBe(true);
    }
  });
});
