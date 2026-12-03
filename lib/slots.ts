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
    slots.push(nyTime(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), hour, minute).toISOString());
  }
  return slots;
}

// Calls are booked on weekdays, 9:00 to 17:00 New York time, in 30-minute steps (the last
// start is 16:30), from tomorrow up to MAX_DAYS_AHEAD days out.
export const WORK_START = 9 * 60;
export const WORK_END = 17 * 60;
export const STEP_MINUTES = 30;

// Weekday (0 = Sunday) and minutes since midnight in New York at an instant.
function nyClock(instant: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export type BookableDay = { key: string; year: number; month: number; day: number; weekday: number };

// Business days a call can be booked on: tomorrow (New York date) through MAX_DAYS_AHEAD days.
export function bookableDays(now: Date): BookableDay[] {
  const today = nyDate(now);
  const days: BookableDay[] = [];
  for (let ahead = 1; ahead <= MAX_DAYS_AHEAD; ahead++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + ahead));
    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const [year, month, day] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    days.push({ key, year, month, day, weekday });
  }
  return days;
}

// Every start time on a day, as ISO instants: 9:00, 9:30, ... 16:30 New York time.
export function dayTimes({ year, month, day }: Pick<BookableDay, "year" | "month" | "day">): string[] {
  const times: string[] = [];
  for (let m = WORK_START; m < WORK_END; m += STEP_MINUTES) {
    times.push(nyTime(year, month, day, Math.floor(m / 60), m % 60).toISOString());
  }
  return times;
}

// Whether a requested invite time is acceptable: a real time on a bookable day, during
// working hours, on a 30-minute step. The server checks this before saving an invite.
export function isBookable(iso: string, now: Date) {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return false;
  const day = nyDate(instant);
  if (!bookableDays(now).some((d) => d.year === day.year && d.month === day.month && d.day === day.day)) {
    return false;
  }
  const { weekday, minutes } = nyClock(instant);
  return (
    weekday >= 1 &&
    weekday <= 5 &&
    minutes >= WORK_START &&
    minutes < WORK_END &&
    minutes % STEP_MINUTES === 0 &&
    instant.getUTCSeconds() === 0 &&
    instant.getUTCMilliseconds() === 0
  );
}
