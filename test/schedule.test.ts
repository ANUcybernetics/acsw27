import { describe, expect, it } from "vitest";
import {
  filterTracks,
  integrityProblems,
  planDay,
  type Schedule,
  sessionsFor,
} from "../src/lib/schedule.ts";

const fixture: Schedule = {
  days: [
    { key: "tue", label: "Tuesday", date: "2027-02-02" },
    { key: "wed", label: "Wednesday", date: "2027-02-03" },
  ],
  rooms: [
    { key: "big", name: "Big room" },
    { key: "small", name: "Small room" },
    { key: "spare", name: "Spare room" },
  ],
  breaks: [
    { label: "morning tea", start: "10:00", end: "10:30", days: ["tue", "wed"] },
    { label: "lunch", start: "12:30", end: "13:30", days: ["tue"] },
    { label: "afternoon tea", start: "17:00", end: "17:30", days: ["tue"] },
  ],
  events: [
    { key: "open", label: "Opening", group: "plenary" },
    { key: "aaa", label: "AAA", group: "conference", name: "the AAA conference" },
    { key: "bbb", label: "BBB", group: "conference" },
    { key: "wsh", label: "Workshop", group: "workshop" },
  ],
  sessions: [
    { day: "tue", room: "small", start: "10:30", end: "17:00", event: "bbb" },
    { day: "tue", room: "big", start: "10:30", end: "17:00", event: "aaa" },
    { day: "tue", room: "big", start: "09:00", end: "10:00", event: "open", label: "Welcome" },
  ],
  evening: [{ day: "tue", label: "Dinner" }],
};

describe("planDay", () => {
  const plan = planDay(fixture, "tue");

  it("lists only the rooms in use, in the schedule's order", () => {
    expect(plan.rooms.map((r) => r.key)).toEqual(["big", "small"]);
  });

  it("orders slots by start time, then room column", () => {
    expect(plan.slots.map((s) => s.title)).toEqual([
      "Welcome",
      "morning tea",
      "AAA",
      "BBB",
      "lunch",
    ]);
  });

  it("stretches a session nothing runs against across every room", () => {
    const [welcome, , aaa, bbb] = plan.slots;
    expect(welcome).toMatchObject({ column: 1, span: 2 });
    expect(aaa).toMatchObject({ column: 1, span: 1 });
    expect(bbb).toMatchObject({ column: 2, span: 1 });
  });

  it("keeps the breaks inside the day's sessions and drops the rest", () => {
    const breaks = plan.slots.filter((s) => s.kind === "break").map((s) => s.title);
    expect(breaks).toEqual(["morning tea", "lunch"]);
  });

  it("titles a labelled session by its label, with the event beneath", () => {
    expect(plan.slots[0]).toMatchObject({ title: "Welcome", subtitle: "Opening" });
    expect(plan.slots[2]).toMatchObject({ title: "AAA", subtitle: "the AAA conference" });
  });

  it("groups slots that start together", () => {
    expect(plan.groups.map((g) => [g.start, g.slots.length])).toEqual([
      [540, 1],
      [600, 1],
      [630, 2],
      [750, 1],
    ]);
  });

  it("gives an empty day no bounds and no breaks", () => {
    const empty = planDay(fixture, "wed");
    expect(empty).toMatchObject({ slots: [], rooms: [], start: undefined, end: undefined });
  });

  it("rejects a day the schedule doesn't have", () => {
    expect(() => planDay(fixture, "sat")).toThrow("unknown day");
  });
});

describe("sessionsFor", () => {
  it("returns an event's sessions with their day", () => {
    expect(sessionsFor(fixture, "aaa").map((s) => [s.day.key, s.room.key, s.start])).toEqual([
      ["tue", "big", 630],
    ]);
  });
});

describe("filterTracks", () => {
  it("offers each conference and one entry for all the workshops", () => {
    expect(filterTracks(fixture).map((t) => t.key)).toEqual(["aaa", "bbb", "workshop"]);
  });
});

describe("integrityProblems", () => {
  it("passes a schedule that holds together", () => {
    expect(integrityProblems(fixture)).toEqual([]);
  });

  it("reports dangling references, off-grid times and double bookings", () => {
    const broken: Schedule = {
      ...fixture,
      sessions: [
        ...fixture.sessions,
        { day: "tue", room: "attic", start: "09:00", end: "10:00", event: "zzz" },
        { day: "tue", room: "big", start: "16:03", end: "16:30", event: "aaa" },
      ],
    };
    const problems = integrityProblems(broken).join("\n");
    expect(problems).toContain("unknown room");
    expect(problems).toContain("unknown event zzz");
    expect(problems).toContain("16:03 is off the 5-minute grid");
    expect(problems).toContain("tue big: 10:30 and 16:03 overlap");
  });
});
