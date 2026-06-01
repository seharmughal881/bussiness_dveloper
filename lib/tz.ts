/**
 * Timezone helpers. Storage is always UTC ISO; rendering is in a viewer TZ.
 *
 * Built on the platform's Intl API to avoid a date-fns-tz dependency.
 */

const LS_KEY = "calendar:viewTimezone";

export function browserTimezone(): string {
  if (typeof Intl === "undefined") return "UTC";
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function getViewerTimezone(): string {
  if (typeof window === "undefined") return "UTC";
  return window.localStorage.getItem(LS_KEY) || browserTimezone();
}

export function setViewerTimezone(tz: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LS_KEY, tz);
}

/**
 * Format an ISO instant in the given IANA timezone.
 * Accepts a subset of date-fns-style tokens we actually use in the calendar grid.
 */
export function formatInTZ(
  iso: string | Date,
  tz: string,
  pattern: string,
): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const parts = getDateParts(d, tz);
  return applyPattern(pattern, parts);
}

interface Parts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  second: number;
  weekday: number; // 0=Sun..6=Sat
}

function getDateParts(d: Date, tz: string): Parts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const m: Record<string, string> = {};
  for (const p of fmt.formatToParts(d)) m[p.type] = p.value;
  const hour = m.hour === "24" ? 0 : parseInt(m.hour, 10);
  return {
    year: parseInt(m.year, 10),
    month: parseInt(m.month, 10),
    day: parseInt(m.day, 10),
    hour,
    minute: parseInt(m.minute, 10),
    second: parseInt(m.second, 10),
    weekday: WEEKDAY_INDEX[m.weekday] ?? 0,
  };
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad(n: number, w = 2): string {
  return String(n).padStart(w, "0");
}

function applyPattern(pattern: string, p: Parts): string {
  // Replace tokens longest-first to avoid sub-token collisions.
  const tokens: [string, () => string][] = [
    ["yyyy", () => String(p.year)],
    ["MMMM", () => MONTH_LONG[p.month - 1]],
    ["MMM", () => MONTH_LONG[p.month - 1].slice(0, 3)],
    ["MM", () => pad(p.month)],
    ["EEEE", () => WEEKDAY_LONG[p.weekday]],
    ["EEE", () => WEEKDAY_LONG[p.weekday].slice(0, 3)],
    ["dd", () => pad(p.day)],
    ["d", () => String(p.day)],
    ["HH", () => pad(p.hour)],
    ["hh", () => pad(((p.hour + 11) % 12) + 1)],
    ["h", () => String(((p.hour + 11) % 12) + 1)],
    ["mm", () => pad(p.minute)],
    ["ss", () => pad(p.second)],
    ["a", () => (p.hour < 12 ? "AM" : "PM")],
  ];
  // Use a single-pass scanner so a literal "h" inside a longer token isn't double-replaced.
  let out = "";
  let i = 0;
  while (i < pattern.length) {
    let matched = false;
    for (const [tok, fn] of tokens) {
      if (pattern.startsWith(tok, i)) {
        out += fn();
        i += tok.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += pattern[i];
      i++;
    }
  }
  return out;
}

/** Minutes from local midnight in the viewer TZ (0..1440). */
export function minutesFromMidnightInTZ(iso: string, tz: string): number {
  const p = getDateParts(new Date(iso), tz);
  return p.hour * 60 + p.minute;
}

/** Returns true if the two ISO instants fall on the same calendar day in `tz`. */
export function isSameDayInTZ(a: string | Date, b: string | Date, tz: string): boolean {
  const pa = getDateParts(typeof a === "string" ? new Date(a) : a, tz);
  const pb = getDateParts(typeof b === "string" ? new Date(b) : b, tz);
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day;
}

/** Convert a local wall-clock (date string yyyy-mm-dd + time HH:mm) in `tz` to a UTC ISO instant. */
export function wallTimeToUTC(date: string, time: string, tz: string): string {
  // Strategy: build a Date at the same wall-clock in UTC, then adjust by the TZ's offset at that instant.
  const [y, mo, d] = date.split("-").map((s) => parseInt(s, 10));
  const [h, mi] = time.split(":").map((s) => parseInt(s, 10));
  // Initial guess: treat the wall time as if it were UTC.
  const guess = Date.UTC(y, mo - 1, d, h, mi, 0);
  // Find what wall time `tz` shows for that instant; offset is the difference.
  const parts = getDateParts(new Date(guess), tz);
  const tzMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const offset = tzMs - guess; // ms that tz is ahead of UTC at this instant
  const utcMs = guess - offset;
  return new Date(utcMs).toISOString();
}

/** "yyyy-MM-dd" in the given TZ, useful for bucketing events into day cells. */
export function dayKeyInTZ(iso: string | Date, tz: string): string {
  return formatInTZ(iso, tz, "yyyy-MM-dd");
}

/** True if the given instant falls on today (in `tz`). */
export function isTodayInTZ(iso: string | Date, tz: string): boolean {
  return dayKeyInTZ(iso, tz) === dayKeyInTZ(new Date(), tz);
}

/** Short TZ abbreviation like "EDT" or "PKT" for a given instant. */
export function tzAbbrev(iso: string | Date, tz: string): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    timeZoneName: "short",
  }).formatToParts(d);
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? tz;
  return name;
}

export const COMMON_TIMEZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Africa/Cairo",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];
