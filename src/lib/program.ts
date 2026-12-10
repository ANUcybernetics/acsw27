// Binds the schema to the synced data. Parsing here means a malformed
// schedule.json fails the build, not a visitor's page.
import raw from "../data/schedule.json";
import { integrityProblems, scheduleSchema } from "./schedule.ts";

export const schedule = scheduleSchema.parse(raw);

const problems = integrityProblems(schedule);
if (problems.length) {
  throw new Error(`src/data/schedule.json doesn't hold together:\n  ${problems.join("\n  ")}`);
}
