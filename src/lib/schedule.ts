// Schema and pure helpers for the program data. No data import here, so the
// sync script and the tests can reuse it; `program.ts` binds it to
// `src/data/schedule.json`.
import { z } from "astro/zod";
import { SLOT_MINUTES, toMinutes } from "./time.ts";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "expected HH:MM");
const dayKey = z.string().min(1);

/** A paper or talk inside a session, as an event's program file lists it. */
export const talkSchema = z.object({
  title: z.string(),
  authors: z.array(z.string()).optional(),
  /** Who gives the talk, when not every author does. */
  presenter: z.string().optional(),
  time: time.optional(),
});

export const scheduleSchema = z.object({
  days: z.array(
    z.object({
      key: dayKey,
      label: z.string(),
      /** ISO calendar date, e.g. "2027-02-01". */
      date: z.iso.date(),
    }),
  ),
  rooms: z.array(z.object({ key: z.string(), name: z.string() })),
  breaks: z.array(z.object({ label: z.string(), start: time, end: time, days: z.array(dayKey) })),
  events: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      group: z.enum(["conference", "plenary", "workshop"]),
      name: z.string().optional(),
    }),
  ),
  sessions: z.array(
    z.object({
      day: dayKey,
      room: z.string(),
      start: time,
      end: time,
      event: z.string(),
      label: z.string().optional(),
      chair: z.string().optional(),
      talks: z.array(talkSchema).optional(),
    }),
  ),
  evening: z.array(z.object({ day: dayKey, label: z.string(), event: z.string().optional() })),
});

export type Schedule = z.infer<typeof scheduleSchema>;
export type Day = Schedule["days"][number];
export type Room = Schedule["rooms"][number];
export type ProgramEvent = Schedule["events"][number];
export type Session = Schedule["sessions"][number];
export type Talk = z.infer<typeof talkSchema>;

/** "Monday 1 February" from a day's ISO date. */
export function formatDate(day: Day): string {
  const [, month = 1, date = 1] = day.date.split("-").map(Number);
  const months = [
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
  return `${day.label} ${date} ${months[month - 1]}`;
}

/** Stable id for a session, used for anchors and DOM hooks. */
export function sessionId(session: Session): string {
  return `${session.day}-${session.room}-${session.start.replace(":", "")}`;
}

export interface SessionSlot {
  kind: "session";
  id: string;
  start: number;
  end: number;
  event: ProgramEvent;
  room: Room;
  /** What the block is called: the session's own label, or the event's. */
  title: string;
  /** The event's full name, when the title is only its short label. */
  subtitle?: string;
  chair?: string;
  talks: Talk[];
  /** 1-based room column, and how many columns the block covers. */
  column: number;
  span: number;
}

export interface BreakSlot {
  kind: "break";
  id: string;
  start: number;
  end: number;
  title: string;
}

export type Slot = SessionSlot | BreakSlot;

export interface EveningItem {
  label: string;
  event?: ProgramEvent;
}

export interface DayPlan {
  day: Day;
  /** Rooms in use on the day, in the schedule's room order. */
  rooms: Room[];
  /** Sessions and breaks, ordered by start time then room column. */
  slots: Slot[];
  /** Slots grouped by start time, for the agenda view. */
  groups: { start: number; slots: Slot[] }[];
  evening: EveningItem[];
  /** First start and last end, in minutes; undefined when nothing is on. */
  start?: number;
  end?: number;
}

const columnOf = (slot: Slot) => (slot.kind === "session" ? slot.column : 0);

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end;

/**
 * Everything the page needs to draw one day: which rooms are in use, where
 * each session sits in the timetable, and the breaks that fall inside the
 * day's sessions. A session nothing else runs against covers every column.
 */
export function planDay(schedule: Schedule, dayKeyWanted: string): DayPlan {
  const day = schedule.days.find((d) => d.key === dayKeyWanted);
  if (!day) throw new Error(`unknown day: ${dayKeyWanted}`);

  const eventByKey = new Map(schedule.events.map((e) => [e.key, e]));
  const lookupEvent = (key: string): ProgramEvent => {
    const event = eventByKey.get(key);
    if (!event) throw new Error(`unknown event: ${key}`);
    return event;
  };

  const sessions = schedule.sessions.filter((s) => s.day === day.key);
  const rooms = schedule.rooms.filter((r) => sessions.some((s) => s.room === r.key));
  const timed = sessions.map((s) => ({ ...s, start: toMinutes(s.start), end: toMinutes(s.end) }));

  const sessionSlots: SessionSlot[] = sessions.map((session, i) => {
    const event = lookupEvent(session.event);
    const column = rooms.findIndex((r) => r.key === session.room) + 1;
    const room = rooms[column - 1];
    const self = timed[i];
    if (!room || !self) throw new Error(`unknown room: ${session.room}`);
    const alone = timed.every((other, j) => j === i || !overlaps(self, other));
    return {
      kind: "session",
      id: sessionId(session),
      start: self.start,
      end: self.end,
      event,
      room,
      title: session.label ?? event.label,
      subtitle: session.label ? event.label : event.name,
      chair: session.chair,
      talks: session.talks ?? [],
      column: alone ? 1 : column,
      span: alone ? rooms.length : 1,
    };
  });

  const start = sessionSlots.length ? Math.min(...sessionSlots.map((s) => s.start)) : undefined;
  const end = sessionSlots.length ? Math.max(...sessionSlots.map((s) => s.end)) : undefined;

  const breakSlots: BreakSlot[] = schedule.breaks
    .filter((b) => b.days.includes(day.key))
    .map((b) => ({
      kind: "break" as const,
      id: `${day.key}-break-${b.start.replace(":", "")}`,
      start: toMinutes(b.start),
      end: toMinutes(b.end),
      title: b.label,
    }))
    .filter((b) => start !== undefined && end !== undefined && b.start >= start && b.end <= end);

  const slots = [...sessionSlots, ...breakSlots].toSorted(
    (a, b) => a.start - b.start || columnOf(a) - columnOf(b),
  );

  const groups: DayPlan["groups"] = [];
  for (const slot of slots) {
    const last = groups.at(-1);
    if (last && last.start === slot.start) last.slots.push(slot);
    else groups.push({ start: slot.start, slots: [slot] });
  }

  const evening = schedule.evening
    .filter((e) => e.day === day.key)
    .map((e) => ({ label: e.label, event: e.event ? lookupEvent(e.event) : undefined }));

  return { day, rooms, slots, groups, evening, start, end };
}

/** Each event's sessions, in day then time order, for the event pages. */
export function sessionsFor(schedule: Schedule, eventKey: string): (SessionSlot & { day: Day })[] {
  return schedule.days.flatMap((day) =>
    planDay(schedule, day.key)
      .slots.filter((s): s is SessionSlot => s.kind === "session" && s.event.key === eventKey)
      .map((s) => ({ ...s, day })),
  );
}

const within = (inner: Session, outer: Session) =>
  inner.event === outer.event &&
  inner.day === outer.day &&
  inner.room === outer.room &&
  toMinutes(outer.start) <= toMinutes(inner.start) &&
  toMinutes(inner.end) <= toMinutes(outer.end);

/**
 * The sessions to show, from the planning file's room bookings and the
 * sessions events list in their own program files. A listed session replaces
 * the booking it sits inside; a booking with none is shown whole. A listed
 * session outside every booking of its event is a problem.
 */
export function placeSessions(
  bookings: Session[],
  listed: Session[],
): { sessions: Session[]; problems: string[] } {
  const problems = listed
    .filter((s) => !bookings.some((b) => within(s, b)))
    .map((s) => `${s.event} ${s.day} ${s.start} (${s.label}) is outside every ${s.event} booking`);
  const sessions = bookings.flatMap((b) => {
    const mine = listed.filter((s) => within(s, b));
    return mine.length ? mine : [b];
  });
  return { sessions, problems };
}

/** Cross-reference checks the schema can't express. Returns the problems found. */
export function integrityProblems(schedule: Schedule): string[] {
  const days = new Set(schedule.days.map((d) => d.key));
  const rooms = new Set(schedule.rooms.map((r) => r.key));
  const events = new Set(schedule.events.map((e) => e.key));
  const problems: string[] = [];

  for (const s of schedule.sessions) {
    const where = `session ${s.day} ${s.room} ${s.start}`;
    if (!days.has(s.day)) problems.push(`${where}: unknown day`);
    if (!rooms.has(s.room)) problems.push(`${where}: unknown room`);
    if (!events.has(s.event)) problems.push(`${where}: unknown event ${s.event}`);
    if (toMinutes(s.end) <= toMinutes(s.start)) problems.push(`${where}: ends before it starts`);
    for (const t of [s.start, s.end]) {
      if (toMinutes(t) % SLOT_MINUTES) problems.push(`${where}: ${t} is off the 5-minute grid`);
    }
  }
  for (const e of schedule.evening) {
    if (!days.has(e.day)) problems.push(`evening ${e.label}: unknown day`);
    if (e.event && !events.has(e.event)) problems.push(`evening ${e.label}: unknown event`);
  }
  for (const b of schedule.breaks) {
    for (const d of b.days) if (!days.has(d)) problems.push(`break ${b.label}: unknown day ${d}`);
  }

  const byRoom = Map.groupBy(schedule.sessions, (s) => `${s.day} ${s.room}`);
  for (const [where, list] of byRoom) {
    const sorted = list.toSorted((a, b) => toMinutes(a.start) - toMinutes(b.start));
    sorted.forEach((s, i) => {
      const next = sorted[i + 1];
      if (next && toMinutes(next.start) < toMinutes(s.end)) {
        problems.push(`${where}: ${s.start} and ${next.start} overlap`);
      }
    });
  }
  return problems;
}

/**
 * The colour and filter track an event belongs to: each sub-conference is its
 * own track, the workshops share one, and plenary sessions are for everyone.
 */
export function trackOf(event: ProgramEvent): string {
  return event.group === "conference" ? event.key : event.group;
}

/** The tracks a visitor can filter by. Plenary sessions always show. */
export function filterTracks(schedule: Schedule): { key: string; label: string }[] {
  const conferences = schedule.events
    .filter((e) => e.group === "conference")
    .map((e) => ({ key: e.key, label: e.label }));
  const hasWorkshops = schedule.events.some((e) => e.group === "workshop");
  return [...conferences, ...(hasWorkshops ? [{ key: "workshop", label: "Workshops" }] : [])];
}
