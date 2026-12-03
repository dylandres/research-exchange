// Dates are shown in New York time so the demo reads the same wherever it's opened.
const format = (iso: string | Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", ...options }).format(
    new Date(iso),
  );

export const formatDay = (iso: string | Date) =>
  format(iso, { weekday: "short", month: "short", day: "numeric" });

export const formatTime = (iso: string | Date) => format(iso, { hour: "numeric", minute: "2-digit" });

export const formatSlot = (iso: string | Date) => `${formatDay(iso)}, ${formatTime(iso)} ET`;
