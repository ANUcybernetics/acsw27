// Copies the public part of the planning repo's program grid into this site.
//
//   pnpm sync [path/to/schedule.json]
//
// The planning repo's `program/schedule.json` is the one source for days,
// rooms, bookings and times, and the event program files it names (such as
// `program/events/ace.yaml`) for sessions, chairs and papers. This writes an
// allow-list of their fields to `src/data/schedule.json`; drafts and the
// committee-facing blurbs, capacities and notes stay behind. Public
// descriptions live in `src/content/events/`.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "astro/zod";
import { parse as parseYaml } from "yaml";
import {
  integrityProblems,
  placeSessions,
  type Schedule,
  scheduleSchema,
  type Session,
} from "../src/lib/schedule.ts";

const YEAR = 2027;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const siteRoot = path.resolve(import.meta.dirname, "..");
const source = path.resolve(process.argv[2] ?? path.join(siteRoot, "../program/schedule.json"));
const target = path.join(siteRoot, "src/data/schedule.json");

// The planning repo writes `---`, `--` and straight apostrophes, which its
// typst template converts; do the same here.
const smart = (text: string): string =>
  text.replaceAll("---", "—").replaceAll("--", "–").replaceAll("'", "’");

/** "1 Feb" to "2027-02-01". */
function isoDate(label: string): string {
  const [day = "", month = ""] = label.split(" ");
  const monthIndex = MONTHS.indexOf(month);
  if (monthIndex === -1 || !/^\d{1,2}$/.test(day)) throw new Error(`can't read date: ${label}`);
  return `${YEAR}-${String(monthIndex + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

const text = (value: string): string => smart(value);
const optional = (value: string | undefined): string | undefined =>
  value === undefined ? undefined : smart(value);

// The fields read from the planning file. Anything else in it is ignored.
const sourceSchema = z.object({
  days: z.array(z.object({ key: z.string(), label: z.string(), date: z.string() })),
  rooms: z.array(z.object({ key: z.string(), name: z.string(), bookable: z.boolean().optional() })),
  breaks: z.array(
    z.object({ label: z.string(), start: z.string(), end: z.string(), days: z.array(z.string()) }),
  ),
  events: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      group: z.string(),
      name: z.string().optional(),
      program: z.string().optional(),
      draft: z.boolean().optional(),
    }),
  ),
  bookings: z.array(
    z.object({
      day: z.string(),
      room: z.string(),
      start: z.string(),
      end: z.string(),
      event: z.string(),
      label: z.string().optional(),
      draft: z.boolean().optional(),
    }),
  ),
  evening: z.array(
    z.object({
      day: z.string(),
      label: z.string(),
      detail: z.string().optional(),
      event: z.string().optional(),
      draft: z.boolean().optional(),
    }),
  ),
});

// An event's own program: its sessions, each inside one of its bookings.
const programSchema = z.object({
  room: z.string().optional(),
  sessions: z.array(
    z.object({
      day: z.string(),
      room: z.string().optional(),
      start: z.string(),
      end: z.string(),
      title: z.string(),
      chair: z.string().optional(),
      talks: z
        .array(
          z.object({
            title: z.string(),
            authors: z.array(z.string()).optional(),
            presenter: z.string().optional(),
            time: z.string().optional(),
          }),
        )
        .optional(),
    }),
  ),
});

const raw = sourceSchema.parse(JSON.parse(readFileSync(source, "utf-8")));

// A draft is in the planning PDF but not yet public. A draft event takes its
// bookings, sessions and evening entries with it.
const drafts = new Set(raw.events.filter((e) => e.draft).map((e) => e.key));
const published = (item: { draft?: boolean; event?: string }): boolean =>
  !item.draft && !(item.event !== undefined && drafts.has(item.event));
const events = raw.events.filter((e) => !e.draft);

const listed: Session[] = events.flatMap((e) => {
  if (!e.program) return [];
  const file = path.resolve(path.dirname(source), e.program);
  const program = programSchema.parse(parseYaml(readFileSync(file, "utf-8")));
  return program.sessions.map((s) => {
    const room = s.room ?? program.room;
    if (!room) throw new Error(`${file}: ${s.day} ${s.start} has no room`);
    return {
      day: s.day,
      room,
      start: s.start,
      end: s.end,
      event: e.key,
      label: text(s.title),
      chair: optional(s.chair),
      talks: s.talks?.map((t) => ({
        title: text(t.title),
        authors: t.authors?.map(text),
        presenter: optional(t.presenter),
        time: t.time,
      })),
    };
  });
});

const bookings: Session[] = raw.bookings.filter(published).map((s) => ({
  day: s.day,
  room: s.room,
  start: s.start,
  end: s.end,
  event: s.event,
  label: optional(s.label),
}));
const placed = placeSessions(bookings, listed);
if (placed.problems.length) {
  throw new Error(`program files don't fit the bookings:\n  ${placed.problems.join("\n  ")}`);
}

const picked: Schedule = scheduleSchema.parse({
  days: raw.days.map((d) => ({ key: d.key, label: d.label, date: isoDate(d.date) })),
  // "Off site" is a placeholder in the planning grid, not a room to find.
  rooms: raw.rooms
    .filter((r) => r.bookable !== false)
    .map((r) => ({ key: r.key, name: text(r.name) })),
  breaks: raw.breaks.map((b) => ({ ...b, label: text(b.label) })),
  events: events.map((e) => ({
    key: e.key,
    label: text(e.label),
    group: e.group,
    name: optional(e.name),
  })),
  sessions: placed.sessions,
  evening: raw.evening.filter(published).map((e) => ({
    day: e.day,
    label: text(e.detail ? `${e.label}, ${e.detail}` : e.label),
    event: e.event,
  })),
});

const problems = integrityProblems(picked);
if (problems.length) {
  throw new Error(`schedule doesn't hold together:\n  ${problems.join("\n  ")}`);
}

writeFileSync(target, `${JSON.stringify(picked, null, 2)}\n`);
console.log(
  `${path.relative(siteRoot, target)}: ${picked.sessions.length} sessions, ` +
    `${picked.events.length} events, ${picked.rooms.length} rooms`,
);
