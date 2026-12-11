import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SITE = "https://gdmrobotics.com";
const strings = Object.fromEntries(
  ["en", "tr"].map((lang) => [
    lang,
    JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.json`, import.meta.url), "utf8")),
  ]),
);

const flatten = (object, prefix = "") =>
  Object.entries(object).flatMap(([key, value]) =>
    typeof value === "object" ? flatten(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]],
  );

test("both languages define the same strings", () => {
  const keys = (lang) => flatten(strings[lang]).map(([key]) => key);
  expect(keys("tr")).toEqual(keys("en"));
});

for (const [lang, other] of [
  ["en", "tr"],
  ["tr", "en"],
]) {
  const t = strings[lang];

  test(`${lang}: language, canonical URL and alternates`, async ({ page }) => {
    await page.goto(t.home);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", SITE + t.home);
    const alternates = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((links) => links.map((l) => [l.hreflang, l.getAttribute("href")]));
    expect(alternates).toEqual([
      ["en", `${SITE}/`],
      ["tr", `${SITE}/tr/`],
      ["x-default", `${SITE}/`],
    ]);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", t.locale);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      t.description,
    );
  });

  test(`${lang}: page text is all in its own language`, async ({ page }) => {
    await page.goto(t.home);
    await expect(page.locator("h1")).toHaveText(`${t.hero.titleLine1}${t.hero.titleLine2}`);
    // Markup and text, not scripts: the JSON-LD's "inLanguage" key is not page text.
    const html = await page.evaluate(() => {
      const copy = document.documentElement.cloneNode(true);
      copy.querySelectorAll("script").forEach((script) => script.remove());
      return copy.outerHTML;
    });
    const own = flatten(t)
      .map(([, value]) => value)
      .join("\n");
    for (const [key, value] of flatten(strings[other])) {
      if (["lang", "locale", "home", "name"].includes(key) || key.startsWith("notFound.")) continue;
      // Names such as ZIMBA are the same in every language.
      if (own.includes(value)) continue;
      expect(html, `${other} string ${key} on the ${lang} page`).not.toContain(value);
    }
  });

  test(`${lang}: the switcher marks this version and opens the other, the logo stays`, async ({
    page,
  }) => {
    await page.goto(t.home);
    const switcher = page.locator(".site-header").getByRole("group", { name: t.header.language });
    await expect(switcher).toHaveText(/^\s*EN\s*TR\s*$/);
    await expect(switcher.locator("[aria-current]")).toHaveText(lang.toUpperCase());
    const link = switcher.locator("a");
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("hreflang", other);
    await link.click();
    await expect(page).toHaveURL(strings[other].home);
    await expect(page.locator("html")).toHaveAttribute("lang", other);

    await page.goto(t.home);
    // Below the 80 px at which the header hides.
    await page.evaluate(() => window.scrollTo(0, 60));
    await page.locator(".nav-logo").click();
    await expect(page).toHaveURL(t.home);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test(`${lang}: the comparison video is this language's render`, async ({ page }) => {
    await page.goto(t.home);
    const video = page.locator("#simulation-video");
    const file = (path) =>
      path
        .split("/")
        .pop()
        .replace(/\.\w+$/, "");
    // Built names carry an 8-character hash: simulation-tr-av1-AbCd1234.mp4.
    const built = (path) => new RegExp(`/${file(path)}-[\\w-]{8}\\.\\w+$`);
    await expect(video).toHaveAttribute("poster", built(t.simulation.poster));
    await expect(video.locator("source").nth(0)).toHaveAttribute(
      "src",
      built(t.simulation.videoAv1),
    );
    await expect(video.locator("source").nth(1)).toHaveAttribute(
      "src",
      built(t.simulation.videoH264),
    );
    await video.scrollIntoViewIfNeeded();
    await expect
      .poll(() => video.evaluate((v) => v.currentSrc))
      .toMatch(new RegExp(`/${file(t.simulation.videoH264)}-(av1-)?[\\w-]{8}\\.mp4$`));
  });

  test(`${lang}: play/pause button labels`, async ({ page }) => {
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = () =>
        Promise.reject(new DOMException("", "NotAllowedError"));
    });
    await page.goto(t.home);
    await expect(page.locator(".hero .video-toggle")).toHaveAttribute("aria-label", t.video.play);
  });
}

test("tr: Turkish letters' font file is preloaded, and only there", async ({ page }) => {
  const preloaded = async (path) => {
    await page.goto(path);
    return page.locator('link[rel="preload"][as="font"][href*="latin-ext"]').count();
  };
  expect(await preloaded("/tr/")).toBe(1);
  expect(await preloaded("/")).toBe(0);
});

test("tr: uppercase labels use Turkish casing, the brand keeps its own", async ({ page }) => {
  await page.goto("/tr/");
  const label = page.locator(".contact-row .label");
  expect(await label.evaluate((el) => el.innerText)).toBe(
    strings.tr.contact.reachUs.toLocaleUpperCase("tr"),
  );
  const footer = await page.locator(".site-footer .label").evaluate((el) => el.innerText);
  expect(footer).toContain("GDM ROBOTICS");
});

test("404 page speaks both languages and links to both homes", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex");
  for (const lang of ["en", "tr"]) {
    await expect(page.locator(".not-found")).toContainText(strings[lang].notFound.lede);
    await expect(
      page.locator(`.not-found a[href="${strings[lang].home}"]`, {
        hasText: strings[lang].notFound.back,
      }),
    ).toHaveCount(1);
  }
});

test("sitemap lists both versions with their alternates", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const loc of ["/", "/tr/"]) expect(xml).toContain(`<loc>${SITE}${loc}</loc>`);
  expect(xml.match(/hreflang="x-default"/g)).toHaveLength(2);
});

for (const width of [360, 820, 1470]) {
  test(`switching language at ${width} px moves nothing in the header`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const boxes = {};
    for (const t of Object.values(strings)) {
      await page.goto(t.home);
      await page.evaluate(() => document.fonts.ready);
      boxes[t.lang] = await page.evaluate(() =>
        [".nav-lang", ".nav-actions .btn"].map((selector) => {
          const { x, width } = document.querySelector(selector).getBoundingClientRect();
          return { selector, x: Math.round(x), width: Math.round(width) };
        }),
      );
    }
    expect(boxes.tr).toEqual(boxes.en);
  });
}

for (const width of [320, 360, 390, 430]) {
  for (const t of Object.values(strings)) {
    test(`${t.lang} at ${width} px: header fits, language switch sits beside Contact`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(t.home);
      await page.evaluate(() => document.fonts.ready);
      const box = (selector) =>
        page.evaluate((s) => document.querySelector(s).getBoundingClientRect().toJSON(), selector);
      const logo = await box(".nav-logo");
      const lang = await box(".nav-lang");
      const contact = await box(".nav-actions .btn");
      const gutter = await box(".nav");
      expect(contact.right).toBeLessThanOrEqual(gutter.right + 0.5);
      expect(contact.left - lang.right).toBeLessThanOrEqual(8);
      expect(lang.left).toBeGreaterThan(logo.right);
    });
  }
}
