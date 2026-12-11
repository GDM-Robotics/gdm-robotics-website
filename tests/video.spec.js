import { expect, test } from "@playwright/test";
import { playbackScript } from "./playback.js";

const HERO = ".hero video";
const HERO_TOGGLE = ".hero .video-toggle";
const SIMULATION = "#simulation-video";

async function expectPlaying(page, selector) {
  const result = await page.evaluate(
    ([script, sel]) => new Function("selector", `return (${script})(selector)`)(sel),
    [playbackScript, selector],
  );
  expect(result.error, `${result.error} (${result.source})`).toBeNull();
  return result;
}

test("hero video plays and covers the hero", async ({ page }) => {
  await page.goto("/");
  await expectPlaying(page, HERO);

  const hero = await page.locator(".hero").boundingBox();
  const video = await page.locator(HERO).boundingBox();
  expect(video.x).toBeLessThanOrEqual(hero.x + 1);
  expect(video.y).toBeLessThanOrEqual(hero.y + 1);
  expect(video.x + video.width).toBeGreaterThanOrEqual(hero.x + hero.width - 1);
  expect(video.y + video.height).toBeGreaterThanOrEqual(hero.y + hero.height - 1);
  await expect(page.locator(HERO)).toHaveCSS("object-fit", "cover");
});

for (const { name, width, height, panels } of [
  { name: "16:10 laptop", width: 1470, height: 870, panels: true },
  { name: "13-inch iPad landscape", width: 1366, height: 950, panels: true },
  { name: "4:3 window", width: 1024, height: 768, panels: true },
  { name: "small window", width: 900, height: 700, panels: false },
  { name: "landscape phone", width: 844, height: 390, panels: true },
  { name: "portrait phone", width: 390, height: 844, panels: false },
]) {
  for (const path of ["/", "/tr/"]) {
    test(`${path}: hero side panels ${panels ? "shown" : "hidden"} on a ${name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const hero = await page.locator(".hero").boundingBox();
      const video = await page.locator(HERO).boundingBox();
      if (panels) {
        expect(video.width).toBeCloseTo(hero.width, 0);
        await expect(page.locator(HERO)).toHaveCSS("object-position", "100% 50%");
        const drawn = Math.max(hero.width, (hero.height * 16) / 9);
        const copy = await page.locator(".hero-stack").boundingBox();
        expect(copy.x + copy.width).toBeLessThan(hero.x + hero.width - drawn / 4);
      } else {
        expect(video.width).toBeGreaterThan(hero.width * 1.3);
      }
    });
  }
}

test("comparison video plays in view, both pause out of view", async ({ page }) => {
  await page.goto("/");
  await page.locator(SIMULATION).scrollIntoViewIfNeeded();
  await expectPlaying(page, SIMULATION);

  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(page.locator(HERO)).toHaveJSProperty("paused", true);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator(SIMULATION)).toHaveJSProperty("paused", true);
  await expectPlaying(page, HERO);
});

test("no play/pause button where autoplay works", async ({ page }) => {
  await page.goto("/");
  await expectPlaying(page, HERO);
  await expect(page.locator(".video-toggle")).toHaveCount(0);
});

test("refused autoplay: the button starts the hero, the comparison follows", async ({ page }) => {
  // Safari in Low Power Mode refuses play() until the visitor taps, clicks or presses a key.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    let interacted = false;
    addEventListener("pointerdown", () => (interacted = true), true);
    HTMLMediaElement.prototype.play = function () {
      return interacted ? play.call(this) : Promise.reject(new DOMException("", "NotAllowedError"));
    };
  });
  await page.goto("/");
  await page.waitForTimeout(500);
  await expect(page.locator(HERO)).toHaveJSProperty("paused", true);
  await expect(page.locator(HERO_TOGGLE)).toHaveAttribute("aria-label", "Play video");

  await page.locator(HERO_TOGGLE).click();
  await expectPlaying(page, HERO);
  await expect(page.locator(HERO_TOGGLE)).toHaveAttribute("aria-label", "Pause video");

  await page.locator(HERO_TOGGLE).click();
  await expect(page.locator(HERO)).toHaveJSProperty("paused", true);
  await page.locator(HERO_TOGGLE).click();
  await expectPlaying(page, HERO);

  await page.locator(SIMULATION).scrollIntoViewIfNeeded();
  await expectPlaying(page, SIMULATION);
});

test("a source that fails to decode falls through to the next one", async ({ page }) => {
  await page.route(/-av1[^/]*\.mp4$/, async (route) => {
    const body = await (await route.fetch()).body();
    for (let i = body.indexOf("mdat") + 1000; i < body.length; i++) {
      body[i] = (i * 2654435761) >>> 24;
    }
    await route.fulfill({ body, contentType: "video/mp4" });
  });
  await page.goto("/");

  const takesBoth = await page.evaluate(() => {
    const video = document.createElement("video");
    return ['video/mp4; codecs="av01.0.08M.08"', 'video/mp4; codecs="avc1.640028"'].every(
      (type) => video.canPlayType(type) !== "",
    );
  });
  test.skip(!takesBoth, "needs a browser that takes AV1 and decodes H.264");

  const result = await expectPlaying(page, HERO);
  expect(result.source).not.toContain("-av1");
});
