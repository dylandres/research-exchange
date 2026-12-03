// Intro-call times offered to a company: one per business day for the next few
// business days, in New York time. Pure, so it's unit-tested (lib/slots.test.ts).

const ZONE = "America/New_York";

// Times of day offered, in order: day 1 gets the first, day 2 the second, and so on.
const TIMES: [hour: number, minute: number][] = [
  [14, 0],
  [10, 30],
  [16, 0],
];

// How far ahead a company may book.
export const MAX_DAYS_AHEAD = 14;

// Calendar date in New York for an instant.
function nyDate(instant: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

// Minutes New York is offset from UTC at an instant (e.g. -300 in winter).
function nyOffsetMinutes(instant: Date) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" })
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName")!.value; // "GMT-05:00"
  const match = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

// The instant for a New York wall-clock time, handling daylight saving.
function nyTime(year: number, month: number, day: number, hour: number, minute: number) {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offset = nyOffsetMinutes(new Date(asUtc));
  return new Date(asUtc - offset * 60_000);
}

// The next `count` business days after `now` (never today), one time each.
export function nextSlots(now: Date, count = TIMES.length): string[] {
  const today = nyDate(now);
  const slots: string[] = [];
  for (let ahead = 1; slots.length < count; ahead++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + ahead));
    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const [hour, minute] = TIMES[slots.length % TIMES.length];
    slots.push(
      nyTime(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), hour, minute).toISOString(),
    );
  }
  return slots;
}

// Whether a requested invite time is acceptable: a real time, in the future, within range.
export function isBookable(iso: string, now: Date) {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return false;
  return time > now.getTime() && time <= now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * 60_000;
}
