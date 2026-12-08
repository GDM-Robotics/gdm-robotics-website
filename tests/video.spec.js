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
    expect(result.error, `${result.error} (${result.source})`).toBeNull();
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
    expect(result.error, `${result.error} (${result.source})`).toBeNull();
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

test("a source that fails to decode falls through to the next one", async ({ page }) => {
  await page.route(/-av1[^/]*\.mp4$/, async (route) => {
    const body = await (await route.fetch()).body();
    const start = body.indexOf("mdat") + 1000;
    for (let i = start; i < body.length; i++) body[i] = (i * 2654435761) >>> 24;
    await route.fulfill({ body, contentType: "video/mp4" });
  });
  await page.goto("/");

  const support = await page.evaluate(() => {
    const video = document.createElement("video");
    return {
      av1: video.canPlayType('video/mp4; codecs="av01.0.08M.08"') !== "",
      h264: video.canPlayType('video/mp4; codecs="avc1.640028"') !== "",
    };
  });
  test.skip(!support.av1 || !support.h264, "needs a browser that takes AV1 and decodes H.264");

  const result = await playback(page, HERO);
  expect(result.error, `${result.error} (${result.source})`).toBeNull();
  expect(result.advanced).toBe(true);
  expect(result.source).not.toContain("-av1");
});
