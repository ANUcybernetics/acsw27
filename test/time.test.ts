import { describe, expect, it } from "vitest";
import {
  formatRange,
  formatTime,
  momentAt,
  nowAndNext,
  parseMoment,
  rowFor,
  slotState,
  toMinutes,
} from "../src/lib/time.ts";

describe("clock formatting", () => {
  it("reads HH:MM as minutes", () => {
    expect(toMinutes("08:30")).toBe(510);
    expect(toMinutes("13:05")).toBe(785);
  });

  it("writes the 12-hour clock", () => {
    expect(formatTime(510)).toBe("8:30 am");
    expect(formatTime(720)).toBe("12:00 pm");
    expect(formatTime(785)).toBe("1:05 pm");
    expect(formatTime(0)).toBe("12:00 am");
  });

  it("states the meridiem once when a range stays inside it", () => {
    expect(formatRange(540, 600)).toBe("9:00–10:00 am");
    expect(formatRange(630, 1020)).toBe("10:30 am–5:00 pm");
  });

  it("maps a time to its timetable row", () => {
    expect(rowFor(510, 510)).toBe(1);
    expect(rowFor(540, 510)).toBe(7);
  });
});

describe("momentAt", () => {
  it("reads an instant as Canberra wall-clock time, across the date line", () => {
    // 00:15 UTC on 3 Feb is 11:15 the same morning in Canberra (UTC+11).
    expect(momentAt(new Date("2027-02-03T00:15:00Z"))).toEqual({
      date: "2027-02-03",
      minutes: 675,
    });
    // 22:00 UTC on 2 Feb is already 9:00 on the 3rd.
    expect(momentAt(new Date("2027-02-02T22:00:00Z"))).toEqual({
      date: "2027-02-03",
      minutes: 540,
    });
  });
});

describe("parseMoment", () => {
  it("reads a preview override", () => {
    expect(parseMoment("2027-02-03T11:15")).toEqual({ date: "2027-02-03", minutes: 675 });
  });

  it("ignores anything malformed", () => {
    expect(parseMoment("tomorrow")).toBeUndefined();
    expect(parseMoment("2027-02-03T25:00")).toBeUndefined();
    expect(parseMoment(null)).toBeUndefined();
  });
});

const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe("now and next", () => {
  const slots = [
    { id: "tue-am", date: "2027-02-02", start: 540, end: 600 },
    { id: "wed-a", date: "2027-02-03", start: 540, end: 600 },
    { id: "wed-b", date: "2027-02-03", start: 630, end: 1020 },
    { id: "wed-c", date: "2027-02-03", start: 630, end: 750 },
    { id: "thu-am", date: "2027-02-04", start: 540, end: 1020 },
  ];
  it("places a slot before, during and after its time", () => {
    const slot = { date: "2027-02-03", start: 540, end: 600 };
    expect(slotState(slot, { date: "2027-02-03", minutes: 539 })).toBe("upcoming");
    expect(slotState(slot, { date: "2027-02-03", minutes: 540 })).toBe("now");
    expect(slotState(slot, { date: "2027-02-03", minutes: 600 })).toBe("past");
    expect(slotState(slot, { date: "2027-02-04", minutes: 0 })).toBe("past");
    expect(slotState(slot, { date: "2027-02-02", minutes: 1200 })).toBe("upcoming");
  });

  it("finds what's running and the next group to start", () => {
    const { current, next } = nowAndNext(slots, { date: "2027-02-03", minutes: 570 });
    expect(ids(current)).toEqual(["wed-a"]);
    expect(ids(next)).toEqual(["wed-b", "wed-c"]);
  });

  it("looks to the next morning once the day is over", () => {
    const { current, next } = nowAndNext(slots, { date: "2027-02-03", minutes: 1100 });
    expect(current).toEqual([]);
    expect(ids(next)).toEqual(["thu-am"]);
  });

  it("has nothing to show after the last session", () => {
    expect(nowAndNext(slots, { date: "2027-02-04", minutes: 1020 })).toEqual({
      current: [],
      next: [],
    });
  });
});
