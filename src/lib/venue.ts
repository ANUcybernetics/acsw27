// The two buildings and which rooms are in each. Room keys are those in
// src/data/schedule.json; a test checks every scheduled room has a building.

export interface Building {
  key: string;
  name: string;
  /** How the building is referred to in passing. */
  short: string;
  rooms: string[];
  /** Anything an attendee should know before walking over. */
  note?: string;
  /** A map pin for the building's entrance. */
  map?: string;
}

export const buildings: Building[] = [
  {
    key: "physics",
    name: "Physics Building",
    short: "Physics",
    rooms: ["physics-aud", "physics-sem", "physics-board"],
    note: "The poster session is in the foyer.",
  },
  {
    key: "jcsmr",
    name: "John Curtin School of Medical Research",
    short: "JCSMR",
    rooms: ["finkel", "jcsmr-1", "jcsmr-2"],
    note: "Seminar rooms 1 and 2 are behind a card-access door. A volunteer at the door lets you in and out.",
  },
];

export function buildingOf(roomKey: string): Building {
  const building = buildings.find((b) => b.rooms.includes(roomKey));
  if (!building) throw new Error(`no building for room: ${roomKey}`);
  return building;
}
