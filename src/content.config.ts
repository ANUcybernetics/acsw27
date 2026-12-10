import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Public copy for each event in the program. The file name is the event key
// in src/data/schedule.json; days, times and rooms come from there.
const events = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/events" }),
  schema: z.object({
    /** The event's full public name. */
    title: z.string(),
    /** One or two sentences, shown on cards and at the top of the event page. */
    summary: z.string(),
    /** Chairs or organisers, as a phrase: "A (Somewhere) and B (Elsewhere)". */
    people: z.string().optional(),
    /** The event's own site, for calls, papers and its detailed program. */
    url: z.url().optional(),
    /** Label for the `url` link, when "the X site" doesn't fit. */
    urlLabel: z.string().optional(),
    /** Not yet confirmed to run; marked as such wherever it appears. */
    tentative: z.boolean().default(false),
    /** Running order inside the event's sessions. */
    agenda: z
      .array(
        z.object({
          day: z.string(),
          time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
          title: z.string(),
          who: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

export const collections = { events };
