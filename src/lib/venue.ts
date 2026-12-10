// The two buildings and which rooms are in each. Room keys are those in
// src/data/schedule.json; a test checks every scheduled room has a building.

export interface Building {
  key: string;
  name: string;
  /** How the building is referred to in passing. */
  short: string;
  /** Street address, as the ANU campus map gives it. */
  address: string;
  rooms: string[];
  /** Anything an attendee should know before walking over. */
  note?: string;
  /** The building's page on the ANU campus map. */
  campusMap: string;
  /** Latitude and longitude of the building, from the same page. */
  position: [number, number];
}

export const buildings: Building[] = [
  {
    key: "physics",
    name: "Research School of Physics",
    short: "Physics",
    address: "Building 160, at the end of Mills Road, Acton",
    rooms: ["physics-aud", "physics-sem", "physics-board"],
    note: "This is the Research School of Physics at the end of Mills Road, not the “Physics Building” on Science Road. The poster session is in the foyer.",
    campusMap: "https://www.anu.edu.au/maps/building-160",
    position: [-35.284126, 149.113024],
  },
  {
    key: "jcsmr",
    name: "John Curtin School of Medical Research",
    short: "JCSMR",
    address: "131 Garran Road, Acton",
    rooms: ["finkel", "jcsmr-1", "jcsmr-2"],
    note: "Seminar rooms 1 and 2 are behind a card-access door. A volunteer at the door lets you in and out.",
    campusMap: "https://www.anu.edu.au/maps/john-curtin-school-of-medical-research",
    position: [-35.282033, 149.114729],
  },
];

export function buildingOf(roomKey: string): Building {
  const building = buildings.find((b) => b.rooms.includes(roomKey));
  if (!building) throw new Error(`no building for room: ${roomKey}`);
  return building;
}

/** A link that opens the building in the visitor's maps app. */
export function mapsLink(building: Building): string {
  const [lat, lng] = building.position;
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
