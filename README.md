# ACSW ’27 site

The program site for Australasian Computer Science Week 2027, held at the
Australian National University in Canberra, 1–5 February 2027. It has a landing
page, the program with every session's time and room, a page for each
conference and workshop, and venue, travel and registration pages. The fees,
hotels and travel notes are copied from the
[official ACSW site](https://acsw.core.edu.au), where bookings are made.

It is a static [Astro](https://astro.build) site on
[astro-theme-university](https://github.com/ANUcybernetics/astro-theme-university).

## Running it

Tool versions come from `mise.toml`. With [mise](https://mise.jdx.dev/)
installed:

```sh
mise install
pnpm install
pnpm dev      # local server
pnpm check    # typecheck, lint, format check and tests
pnpm build    # production build, with accessibility and link checks
```

## Updating the program

Days, rooms, sessions and times live in `src/data/schedule.json`, which is
generated: the organisers keep the program grid in their planning repository,
and `pnpm sync` copies the public part of it here. Don't edit the file by hand.

The description of each event is a Markdown file in `src/content/events/`, named
for the event's key in the schedule. An event's frontmatter can carry an
`agenda`, the running order inside its sessions, which the program draws in the
session's block.

## Previewing the conference week

During the week the program page marks what's on now and shows a "now and next"
panel. To see a moment in the week ahead of time, add `?now=` to the program
URL with a date and time in Canberra time:

```
/program/?now=2027-02-03T11:15
```
