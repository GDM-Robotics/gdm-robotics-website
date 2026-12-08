import { expect, test } from "@playwright/test";
import { playbackScript } from "./playback.js";

const HERO = ".hero video";
const SIMULATION = "#simulation-video";

async function playback(page, selector) {
  return page.evaluate(
    ([script, sel]) => new Function("selector", `return (${script})(selector)`)(sel),
    [playbackScript, selector],
  );
}

test.describe("videos", () => {
  test("hero video autoplays and covers the hero", async ({ page }, testInfo) => {
    await page.goto("/");

    const result = await playback(page, HERO);
    testInfo.annotations.push({ type: "hero source", description: result.source });
    expect(result.error, result.error).toBeNull();
    expect(result.advanced).toBe(true);

    const hero = await page.locator(".hero").boundingBox();
    const video = await page.locator(HERO).boundingBox();
    expect(video.x).toBeLessThanOrEqual(hero.x + 1);
    expect(video.y).toBeLessThanOrEqual(hero.y + 1);
    expect(video.x + video.width).toBeGreaterThanOrEqual(hero.x + hero.width - 1);
    expect(video.y + video.height).toBeGreaterThanOrEqual(hero.y + hero.height - 1);
    await expect(page.locator(HERO)).toHaveCSS("object-fit", "cover");

    await testInfo.attach("hero", { body: await page.screenshot(), contentType: "image/png" });
  });

  test("comparison video plays when scrolled into view", async ({ page }, testInfo) => {
    await page.goto("/");
    await page.locator(SIMULATION).scrollIntoViewIfNeeded();

    const result = await playback(page, SIMULATION);
    testInfo.annotations.push({ type: "comparison source", description: result.source });
    expect(result.error, result.error).toBeNull();
    expect(result.advanced).toBe(true);

    await testInfo.attach("comparison", {
      body: await page.locator(".comparison").screenshot(),
      contentType: "image/png",
    });
  });

  test("each browser takes the best format it can decode", async ({ page }) => {
    await page.goto("/");
    const { av1, chosen } = await page.evaluate((sel) => {
      const video = document.querySelector(sel);
      const type = video.querySelector("source").type;
      return { av1: video.canPlayType(type) !== "", chosen: video.currentSrc };
    }, HERO);
    if (av1) expect(chosen).toContain("-av1");
    else expect(chosen).not.toContain("-av1");
  });
});
