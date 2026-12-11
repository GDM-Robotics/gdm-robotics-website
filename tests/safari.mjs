// Real Safari on macOS through safaridriver: both videos must play, the hero video must cover
// the hero and show its side panels exactly where the window is 3:2 or wider. Needs `sudo safaridriver --enable` once and the site served at BASE_URL.
import { mkdirSync, writeFileSync } from "node:fs";
import { Builder } from "selenium-webdriver";
import { playbackScript } from "./playback.js";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:4173";
const OUT = "test-results/safari";
const PAGES = ["/", "/tr/"];
const SIZES = [
  { name: "desktop", width: 1440, height: 900, panels: true },
  { name: "narrow", width: 600, height: 900, panels: false },
];

const playback = (driver, selector) =>
  driver.executeScript(`return (${playbackScript})(arguments[0]);`, selector);

const covers = (driver) =>
  driver.executeScript(`
    const hero = document.querySelector(".hero").getBoundingClientRect();
    const video = document.querySelector(".hero video").getBoundingClientRect();
    return video.left <= hero.left + 1 && video.top <= hero.top + 1 &&
      video.right >= hero.right - 1 && video.bottom >= hero.bottom - 1 &&
      getComputedStyle(document.querySelector(".hero video")).objectFit === "cover";
  `);

// The side panels are the right quarter of the hero video: shown when the video is drawn no wider
// than the hero, cropped away when it is drawn a third wider.
const showsPanels = (driver) =>
  driver.executeScript(`
    const hero = document.querySelector(".hero").getBoundingClientRect();
    const video = document.querySelector(".hero video").getBoundingClientRect();
    return Math.abs(video.width - hero.width) < 2;
  `);

mkdirSync(OUT, { recursive: true });
const driver = await new Builder().forBrowser("safari").build();
const failures = [];

try {
  const caps = await driver.getCapabilities();
  console.log(`Safari ${caps.get("browserVersion")} on ${caps.get("platformName")}`);

  for (const [path, size] of PAGES.flatMap((p) => SIZES.map((s) => [p, s]))) {
    await driver.manage().window().setRect({ x: 0, y: 0, width: size.width, height: size.height });
    await driver.get(`${BASE_URL}${path}`);
    const name = `${path === "/" ? "en" : path.replaceAll("/", "")}-${size.name}`;

    const hero = await playback(driver, ".hero video");
    console.log(`[${name}] hero: ${hero.error ?? "playing"} (${hero.source})`);
    if (hero.error) failures.push(`${name} hero: ${hero.error}`);
    if (!(await covers(driver))) failures.push(`${name} hero video does not cover the hero`);
    if ((await showsPanels(driver)) !== size.panels) {
      failures.push(`${name} hero side panels should be ${size.panels ? "shown" : "hidden"}`);
    }
    writeFileSync(`${OUT}/${name}-hero.png`, await driver.takeScreenshot(), "base64");

    await driver.executeScript(
      'document.getElementById("simulation-video").scrollIntoView({ block: "center" });',
    );
    const comparison = await playback(driver, "#simulation-video");
    console.log(`[${name}] comparison: ${comparison.error ?? "playing"} (${comparison.source})`);
    if (comparison.error) failures.push(`${name} comparison: ${comparison.error}`);
    writeFileSync(`${OUT}/${name}-comparison.png`, await driver.takeScreenshot(), "base64");
  }
} finally {
  await driver.quit();
}

if (failures.length) {
  console.error(`FAILED:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("Safari: all videos play");
