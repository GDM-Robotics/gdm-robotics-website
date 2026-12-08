import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("every description of the site says the same thing", async ({ page }) => {
  await page.goto("/");
  const meta = await page.locator('meta[name="description"]').getAttribute("content");
  const og = await page.locator('meta[property="og:description"]').getAttribute("content");
  const jsonLd = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const organization = jsonLd["@graph"].find((node) => node["@type"] === "Organization");
  const llms = readFileSync("public/llms.txt", "utf8");

  expect(meta.length).toBeGreaterThan(0);
  expect(og).toBe(meta);
  expect(organization.description).toBe(meta);
  expect(llms).toContain(`> ${meta}`);
});
