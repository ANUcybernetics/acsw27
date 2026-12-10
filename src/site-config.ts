import { anuBranding } from "astro-theme-anu";
import { defineSiteConfig } from "astro-theme-university/types";
import favicon from "./assets/favicon.svg";
import logoDark from "./assets/wordmark-dark.svg";
import logo from "./assets/wordmark.svg";

/** The official ACSW site, run by Conference Design: registration, fees and
 *  accommodation live there and are linked, never copied. */
export const OFFICIAL_SITE = "https://acsw.core.edu.au";
export const REGISTRATION_URL = `${OFFICIAL_SITE}/registration`;
export const ACCOMMODATION_URL = `${OFFICIAL_SITE}/2027-accommodation`;
export const VISITING_URL = `${OFFICIAL_SITE}/canberra`;

export const SITE_DESCRIPTION =
  "Australasian Computer Science Week 2027: the program, rooms and venue for the week of 1–5 February at the Australian National University, Canberra.";

export const siteConfig = defineSiteConfig({
  name: "ACSW ’27",
  favicon,
  logo,
  logoDark,
  links: [
    { text: "Program", href: "/program/" },
    { text: "Venue", href: "/venue/" },
    { text: "Register", href: REGISTRATION_URL },
  ],
  acknowledgement: {
    title: anuBranding.acknowledgement.title,
    text: anuBranding.acknowledgement.text,
  },
  meta: [
    "ACSW ’27 is hosted by the ANU School of Computing and the ANU School of Cybernetics, and sponsored by CORE and ACDICT.",
    `Registration, fees and accommodation are on the <a href="${OFFICIAL_SITE}">official ACSW site</a>.`,
  ],
});
