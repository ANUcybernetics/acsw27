import { defineConfig } from "astro/config";
import universityTheme from "astro-theme-university";

export default defineConfig({
  compressHTML: true,
  // The Pages workflow sets both. Locally the site builds at the root.
  site: process.env.SITE_URL ?? "https://anucybernetics.github.io",
  base: process.env.BASE_PATH ?? "/",
  // Pages build as directories, so every route URL ends in a slash; declaring
  // it makes the dev server reject the slash-less form GitHub Pages would 301.
  trailingSlash: "always",
  integrations: [
    universityTheme({
      name: "ACSW ’27",
      brandCss: "astro-theme-anu/anu.css",
      // A dozen pages, all reachable from the program: no search index.
      search: false,
      citation: false,
    }),
  ],
});
