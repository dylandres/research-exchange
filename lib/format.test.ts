import { describe, expect, it } from "vitest";
import { formatDay, formatSlot, formatTime } from "@/lib/format";

// Dates always show in New York time, whatever time zone the server or browser is in.
describe("date formatting", () => {
  const slot = "2026-11-24T14:00:00-05:00";

  it("formats the day", () => {
    expect(formatDay(slot)).toBe("Tue, Nov 24");
  });

  it("formats the time", () => {
    expect(formatTime(slot)).toBe("2:00 PM");
  });

  it("formats an intro-call slot with the time zone", () => {
    expect(formatSlot(slot)).toBe("Tue, Nov 24, 2:00 PM ET");
  });

  it("converts other time zones to New York time", () => {
    expect(formatSlot("2026-11-25T03:30:00Z")).toBe("Tue, Nov 24, 10:30 PM ET");
  });

  it("accepts Date objects from the database", () => {
    expect(formatSlot(new Date(slot))).toBe("Tue, Nov 24, 2:00 PM ET");
  });
});
