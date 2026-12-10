import { anuBranding } from "astro-theme-anu";
import { defineSiteConfig } from "astro-theme-university/types";
import favicon from "./assets/favicon.svg";
import logoDark from "./assets/wordmark-dark.svg";
import logo from "./assets/wordmark.svg";

/** The official ACSW site, run by Conference Design. The fees, hotels and
 *  travel notes on the register and travel pages are copied from it. */
export const OFFICIAL_SITE = "https://acsw.core.edu.au";
export const TERMS_URL = `${OFFICIAL_SITE}/registration`;

/** Conference Design's booking forms. */
const BOOKINGS = "https://cdesign.eventsair.com/2027-acsw";
export const REGISTER_URL = `${BOOKINGS}/registration`;
export const GROUP_REGISTER_URL = `${BOOKINGS}/group-booking-form`;
export const HEADS_REGISTER_URL = `${BOOKINGS}/hods-profs-core-agm`;

export const ENQUIRIES = {
  name: "Conference Design",
  email: "mail@conferencedesign.com.au",
  phone: "+61 3 6231 2999",
};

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
    { text: "Travel", href: "/travel/" },
    { text: "Register", href: "/register/" },
  ],
  acknowledgement: {
    title: anuBranding.acknowledgement.title,
    text: anuBranding.acknowledgement.text,
  },
  meta: [
    "ACSW ’27 is hosted by the ANU School of Computing and the ANU School of Cybernetics, and sponsored by CORE and ACDICT.",
    `Conference Design manages registration: <a href="mailto:${ENQUIRIES.email}">${ENQUIRIES.email}</a>. The <a href="${OFFICIAL_SITE}">official ACSW site</a> has the terms and conditions.`,
  ],
});
