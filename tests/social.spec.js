import { expect, test } from "@playwright/test";

// The page the printed QR code opens. It has no words to translate, so it is one page.
const PATH = "/social/";
const LINKS = [
  ["Instagram", "https://www.instagram.com/gdmrobotics/"],
  ["LinkedIn", "https://www.linkedin.com/company/gdm-robotics/"],
  ["YouTube", "https://www.youtube.com/@GDMRobotics"],
  ["X", "https://x.com/gdmrobotics"],
];

test("social page lists every link, kept out of search", async ({ page, request }) => {
  await page.goto(PATH);
  await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex");
  const rows = page.locator(".social-buttons a");
  expect(
    await rows.evaluateAll((all) => all.map((a) => [a.textContent.trim(), a.getAttribute("href")])),
  ).toEqual(LINKS);
  for (const height of await rows.evaluateAll((all) =>
    all.map((a) => a.getBoundingClientRect().height),
  )) {
    expect(height).toBeGreaterThanOrEqual(44);
  }
  // The site's own header and footer; the language switch is hidden here (one language).
  await expect(page.locator(".site-header .nav-logo")).toHaveAttribute("href", "/");
  await expect(page.locator(".site-header .nav-lang")).toHaveCount(0);
  await expect(page.locator(".site-footer")).toBeVisible();
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain(PATH);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [820, 1180],
  [1470, 920],
  [2560, 1440],
]) {
  test(`social page at ${width}x${height}: no sideways scroll, rows share one width`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(PATH);
    await page.evaluate(() => document.fonts.ready);
    const { scroll, rows } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth - window.innerWidth,
      rows: [...document.querySelectorAll(".social-buttons a")].map((a) => {
        const r = a.getBoundingClientRect();
        return `${Math.round(r.left)},${Math.round(r.right)}`;
      }),
    }));
    expect(scroll).toBe(0);
    expect(new Set(rows).size).toBe(1);
  });
}
