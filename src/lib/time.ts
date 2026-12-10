// Clock arithmetic shared by the build and the browser. Kept free of the
// schema (and so of zod) because the program page's script imports it.

/** The conference runs on Canberra time, whatever the visitor's device says. */
export const CONFERENCE_TIME_ZONE = "Australia/Sydney";

/** Minutes in one timetable row. Every start and end time sits on a multiple. */
export const SLOT_MINUTES = 5;

export function toMinutes(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** "9:00 am", "1:30 pm": the 12-hour clock, as the printed program uses. */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** "9:00–10:30 am" when both ends share a meridiem, else "11:00 am–1:00 pm". */
export function formatRange(start: number, end: number): string {
  const from = formatTime(start);
  const to = formatTime(end);
  const sameMeridiem = from.slice(-2) === to.slice(-2);
  return `${sameMeridiem ? from.slice(0, -3) : from}–${to}`;
}

/** 1-based timetable row line for a time, given the day's first start. */
export function rowFor(minutes: number, dayStart: number): number {
  return (minutes - dayStart) / SLOT_MINUTES + 1;
}

/** A wall-clock moment in the conference's time zone. */
export interface Moment {
  /** ISO calendar date, e.g. "2027-02-03". */
  date: string;
  /** Minutes since midnight. */
  minutes: number;
}

/** The conference-zone wall clock for an instant. */
export function momentAt(instant: Date, timeZone: string = CONFERENCE_TIME_ZONE): Moment {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minutes: Number(part("hour")) * 60 + Number(part("minute")),
  };
}

/**
 * Parses a `?now=2027-02-03T11:15` preview override, read as conference time.
 * Returns undefined for anything else, so a malformed value falls back to the
 * real clock.
 */
export function parseMoment(value: string | null | undefined): Moment | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? "");
  if (!match) return undefined;
  const [, date = "", hours, minutes] = match;
  return { date, minutes: Number(hours) * 60 + Number(minutes) };
}

export type SlotState = "past" | "now" | "upcoming";

/** Where a slot on `date` running `start`–`end` sits relative to `now`. */
export function slotState(
  slot: { date: string; start: number; end: number },
  now: Moment,
): SlotState {
  if (slot.date !== now.date) return slot.date < now.date ? "past" : "upcoming";
  if (now.minutes >= slot.end) return "past";
  return now.minutes >= slot.start ? "now" : "upcoming";
}

/**
 * From slots in chronological order, those running at `now` and those in the
 * next group to start (all sharing the earliest upcoming date and start).
 */
export function nowAndNext<T extends { date: string; start: number; end: number }>(
  slots: readonly T[],
  now: Moment,
): { current: T[]; next: T[] } {
  const current = slots.filter((s) => slotState(s, now) === "now");
  const upcoming = slots
    .filter((s) => slotState(s, now) === "upcoming")
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const first = upcoming[0];
  const next = first
    ? upcoming.filter((s) => s.date === first.date && s.start === first.start)
    : [];
  return { current, next };
}
