// Enhancements for the program page. The page is complete without this: every
// day and session is in the HTML. The script adds the track filter, marks
// what's on now, and fills the "now and next" panel during the week.
//
// To preview a moment in the week, add ?now=2027-02-03T11:15 (Canberra time).
import {
  formatTime,
  type Moment,
  momentAt,
  nowAndNext,
  parseMoment,
  SLOT_MINUTES,
  slotState,
} from "../lib/time.ts";

const STORE_KEY = "acsw27:tracks";
const TICK_MS = 30_000;

interface TimedSlot {
  el: HTMLElement;
  kind: "session" | "break";
  date: string;
  start: number;
  end: number;
  title: string;
  room?: string;
  track?: string;
}

let stop: (() => void) | undefined;

function readTracks(): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]");
    return new Set(Array.isArray(stored) ? stored.filter((t) => typeof t === "string") : []);
  } catch {
    // Storage blocked or the value mangled: start with nothing selected.
    return new Set();
  }
}

function writeTracks(tracks: Set<string>): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...tracks]));
  } catch {
    // The filter still works for this visit; it just isn't remembered.
  }
}

function collectSlots(root: HTMLElement): TimedSlot[] {
  return Array.from(root.querySelectorAll<HTMLElement>(".slot[data-start]"), (node) => ({
    el: node,
    kind: node.dataset.kind === "break" ? "break" : "session",
    date: node.dataset.date ?? "",
    start: Number(node.dataset.start),
    end: Number(node.dataset.end),
    title: node.dataset.title ?? "",
    room: node.dataset.room,
    track: node.dataset.track,
  }));
}

/** A session shows when nothing is selected, its track is, or it's plenary. */
const isOn = (slot: TimedSlot, selected: Set<string>): boolean =>
  slot.kind === "break" ||
  selected.size === 0 ||
  slot.track === "plenary" ||
  (slot.track !== undefined && selected.has(slot.track));

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** One heading and its sessions for the now-and-next panel. */
function panelList(
  heading: string,
  items: TimedSlot[],
  detail: (slot: TimedSlot) => string,
): HTMLElement {
  const section = el("div");
  const ul = el("ul");
  for (const slot of items) {
    const li = el("li");
    if (slot.track) li.dataset.track = slot.track;
    const link = el("a", slot.title);
    link.href = `#${slot.el.id}`;
    li.append(link, el("span", detail(slot), "now-next-detail"));
    ul.append(li);
  }
  section.append(el("h3", heading), ul);
  return section;
}

const place = (slot: TimedSlot): string => (slot.room ? `, ${slot.room}` : "");

function init(): void {
  stop?.();
  stop = undefined;

  const root = document.querySelector<HTMLElement>("[data-program]");
  if (!root) return;

  const slots = collectSlots(root);
  const days = [...root.querySelectorAll<HTMLElement>(".day")];
  const dayLinks = [...root.querySelectorAll<HTMLAnchorElement>("[data-day-link]")];
  const form = root.querySelector<HTMLFormElement>(".filters");
  const boxes = [...root.querySelectorAll<HTMLInputElement>('.filters input[name="track"]')];
  const status = root.querySelector<HTMLElement>(".filters-status");
  const reset = root.querySelector<HTMLElement>(".filters-reset");
  const panel = document.querySelector<HTMLElement>(".now-next");
  const panelLists = panel?.querySelector<HTMLElement>(".now-next-lists");
  const panelToday = panel?.querySelector<HTMLElement>(".now-next-today");
  const panelTodayLink = panelToday?.querySelector<HTMLAnchorElement>("a");

  const override = parseMoment(new URLSearchParams(location.search).get("now"));
  const clock = (): Moment => override ?? momentAt(new Date());
  const dayLabel = (date: string) => days.find((d) => d.dataset.date === date)?.dataset.label ?? "";

  let selected = readTracks();

  function renderPanel(now: Moment): void {
    if (!panel || !panelLists) return;
    const first = days[0]?.dataset.date;
    const visible = slots.filter((s) => isOn(s, selected));
    const { current, next } = nowAndNext(visible, now);
    const during = first !== undefined && now.date >= first && current.length + next.length > 0;
    panel.hidden = !during;
    if (!during) return;

    const when = (slot: TimedSlot) =>
      `${slot.date === now.date ? "" : `${dayLabel(slot.date)} `}${formatTime(slot.start)}`;

    panelLists.replaceChildren(
      ...(current.length
        ? [panelList("On now", current, (s) => `until ${formatTime(s.end)}${place(s)}`)]
        : []),
      ...(next.length ? [panelList("Next", next, (s) => `${when(s)}${place(s)}`)] : []),
    );

    const today = days.find((d) => d.dataset.date === now.date);
    if (panelToday) panelToday.hidden = !today;
    if (today && panelTodayLink) {
      panelTodayLink.href = `#${today.id}`;
      panelTodayLink.textContent = `All of ${today.dataset.label ?? "today"}`;
    }
  }

  function tick(): void {
    const now = clock();
    for (const slot of slots) {
      const state = slotState(slot, now);
      slot.el.dataset.state = state;
      const badge = slot.el.querySelector<HTMLElement>(".slot-now");
      if (badge) badge.hidden = state !== "now";
    }
    for (const day of days) {
      const today = day.dataset.date === now.date;
      const flag = day.querySelector<HTMLElement>(".day-today");
      if (flag) flag.hidden = !today;
      const link = dayLinks.find((a) => a.dataset.dayLink === day.dataset.day);
      link?.toggleAttribute("data-today", today);
      const label = link?.querySelector<HTMLElement>(".day-nav-today");
      if (label) label.hidden = !today;

      // The line across today's timetable, to the nearest row.
      const table = day.querySelector<HTMLElement>(".timetable");
      const line = day.querySelector<HTMLElement>(".now-line");
      if (!table || !line) continue;
      const start = Number(table.dataset.start);
      const end = Number(table.dataset.end);
      const showing = today && now.minutes >= start && now.minutes < end;
      line.hidden = !showing;
      if (showing) {
        const elapsed = now.minutes - start;
        line.style.setProperty("--row", String(Math.floor(elapsed / SLOT_MINUTES) + 1));
        line.style.setProperty("--offset", String((elapsed % SLOT_MINUTES) / SLOT_MINUTES));
      }
    }
    renderPanel(now);
  }

  function applyFilter(): void {
    for (const slot of slots) {
      const off = !isOn(slot, selected);
      slot.el.toggleAttribute("data-off", off);
      slot.el.inert = off;
    }
    for (const box of boxes) box.checked = selected.has(box.value);
    if (reset) reset.hidden = selected.size === 0;
    if (status) {
      const labels = boxes
        .filter((b) => b.checked)
        .map((b) => b.parentElement?.textContent.trim() ?? "");
      status.textContent = labels.length
        ? `Showing ${new Intl.ListFormat("en-AU").format(labels)}, with the plenary sessions.`
        : "";
    }
    renderPanel(clock());
  }

  const controller = new AbortController();
  const { signal } = controller;

  if (form) {
    form.hidden = false;
    // Folded away on a phone; open where the timetable grid has room.
    const details = form.querySelector("details");
    if (details) details.open = matchMedia("(width >= 60rem)").matches;
    form.addEventListener(
      "change",
      () => {
        selected = new Set(boxes.filter((b) => b.checked).map((b) => b.value));
        writeTracks(selected);
        applyFilter();
      },
      { signal },
    );
    form.addEventListener(
      "reset",
      (event) => {
        event.preventDefault();
        selected = new Set();
        writeTracks(selected);
        applyFilter();
      },
      { signal },
    );
  }

  // Mark the day being read in the day bar. Browsers with scroll-target-group
  // track it themselves and the script only mirrors it into aria-current;
  // elsewhere an observer watches a thin band under the bar.
  const markDay = (key: string | undefined): void => {
    for (const link of dayLinks) {
      if (key !== undefined && link.dataset.dayLink === key) {
        link.setAttribute("aria-current", "true");
      } else link.removeAttribute("aria-current");
    }
  };
  let spy: IntersectionObserver | undefined;
  if (CSS.supports("scroll-target-group: auto")) {
    const mirror = () =>
      markDay(root.querySelector<HTMLElement>("[data-day-link]:target-current")?.dataset.dayLink);
    mirror();
    document.addEventListener("scrollend", mirror, { signal });
  } else {
    const inBand = new Set<string>();
    spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!(entry.target instanceof HTMLElement)) continue;
          const key = entry.target.dataset.day ?? "";
          if (entry.isIntersecting) inBand.add(key);
          else inBand.delete(key);
        }
        // Between two days nothing is in the band: keep the last mark.
        const current = days.findLast((day) => inBand.has(day.dataset.day ?? ""));
        if (current) markDay(current.dataset.day);
      },
      { rootMargin: "-20% 0px -79% 0px" },
    );
    for (const day of days) spy.observe(day);
  }

  applyFilter();
  tick();
  const timer = setInterval(tick, TICK_MS);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (!document.hidden) tick();
    },
    { signal },
  );

  stop = () => {
    clearInterval(timer);
    spy?.disconnect();
    controller.abort();
  };
}

// The theme's client router swaps pages without a reload, so set up on each
// page load and tear down before the next.
document.addEventListener("astro:page-load", init);
