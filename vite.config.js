import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import handlebars from "vite-plugin-handlebars";

const root = import.meta.dirname;

const site = {
  name: "GDM Robotics",
  url: "https://gdmrobotics.com",
  email: "info@gdmrobotics.com",
  // Profiles, in the order the footer, the social page and the Organization list them. `icon` is
  // a partial in src/partials.
  social: [
    { name: "Instagram", url: "https://www.instagram.com/gdmrobotics/", icon: "icon-instagram" },
    {
      name: "LinkedIn",
      url: "https://www.linkedin.com/company/gdm-robotics/",
      icon: "icon-linkedin",
    },
    { name: "YouTube", url: "https://www.youtube.com/@GDMRobotics", icon: "icon-youtube" },
    { name: "X", url: "https://x.com/gdmrobotics", icon: "icon-x" },
  ],
};

const strings = Object.fromEntries(
  ["en", "tr"].map((lang) => [
    lang,
    JSON.parse(readFileSync(resolve(root, `src/i18n/${lang}.json`), "utf8")),
  ]),
);

// Every page and its language. A translated page lists all its versions as hreflang alternates;
// English is the x-default. 404.html is one page for every path, so it is bilingual. The social
// page (the printed QR code's address) has no words to translate and is kept out of search.
const pages = {
  "/index.html": { lang: "en", path: "/", translated: true },
  "/tr/index.html": { lang: "tr", path: "/tr/", translated: true },
  "/social/index.html": { lang: "en", path: "/social/" },
  "/404.html": { lang: "en", path: "/404" },
};

// Languages whose letters (ğ, ş, ı, İ) are in Archivo's latin-ext file, preloaded on their pages.
const LATIN_EXT_LANGS = ["tr"];

const alternates = Object.values(strings)
  .map((s) => ({ hreflang: s.lang, href: s.home }))
  .concat({ hreflang: "x-default", href: strings.en.home });

function pageContext(pagePath) {
  const page = pages[pagePath];
  if (!page) throw new Error(`No language set for ${pagePath} in vite.config.js`);
  const t = strings[page.lang];
  const other = Object.values(strings).find((s) => s.lang !== page.lang);
  return {
    site,
    year: new Date().getFullYear(),
    path: page.path,
    t,
    strings,
    other,
    languages: Object.values(strings).map((s) => ({
      ...s,
      code: s.lang.toUpperCase(),
      current: s.lang === page.lang,
    })),
    extendedLatin: LATIN_EXT_LANGS.includes(page.lang),
    alternates: page.translated ? alternates : [],
  };
}

// sitemap.xml: every translated page with all its versions as alternates, by canonical URL
// (with the trailing slash GitHub Pages redirects to).
function sitemap() {
  const links = alternates
    .map(
      (a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${site.url}${a.href}"/>`,
    )
    .join("");
  const urls = Object.values(pages)
    .filter((page) => page.translated)
    .map((page) => `<url><loc>${site.url}${page.path}</loc>${links}</url>`)
    .join("");
  return {
    name: "sitemap",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>\n`,
      });
    },
  };
}

// The strings are read with the config, so the dev server restarts to pick up an edited language file.
function reloadStrings() {
  const dir = resolve(root, "src/i18n");
  return {
    name: "reload-strings",
    apply: "serve",
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on("change", (file) => {
        if (file.startsWith(dir)) server.restart();
      });
    },
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [
    handlebars({
      partialDirectory: resolve(root, "src/partials"),
      context: pageContext,
    }),
    sitemap(),
    reloadStrings(),
  ],
  build: {
    rolldownOptions: {
      input: Object.keys(pages).map((page) => resolve(root, page.slice(1))),
    },
  },
});
