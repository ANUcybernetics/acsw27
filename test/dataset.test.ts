// The synced schedule and the hand-written copy have to agree: these are the
// checks that catch an event added on one side and not the other.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { integrityProblems, scheduleSchema } from "../src/lib/schedule.ts";
import { buildingOf } from "../src/lib/venue.ts";

const root = path.resolve(import.meta.dirname, "..");
const schedule = scheduleSchema.parse(
  JSON.parse(readFileSync(path.join(root, "src/data/schedule.json"), "utf-8")),
);
const copyKeys = readdirSync(path.join(root, "src/content/events"))
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.replace(/\.md$/, ""));

describe("src/data/schedule.json", () => {
  it("holds together", () => {
    expect(integrityProblems(schedule)).toEqual([]);
  });

  it("has a building for every room", () => {
    for (const room of schedule.rooms) expect(() => buildingOf(room.key)).not.toThrow();
  });

  it("runs Monday to Friday of the conference week", () => {
    expect(schedule.days.map((d) => d.date)).toEqual([
      "2027-02-01",
      "2027-02-02",
      "2027-02-03",
      "2027-02-04",
      "2027-02-05",
    ]);
  });
});

describe("src/content/events", () => {
  it("has public copy for every event, and none for events that don't exist", () => {
    expect(copyKeys.toSorted()).toEqual(schedule.events.map((e) => e.key).toSorted());
  });
});
