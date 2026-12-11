import { expect, test } from "@playwright/test";

const PROFILES = {
  LinkedIn: "https://www.linkedin.com/company/gdm-robotics/",
  YouTube: "https://www.youtube.com/@GDMRobotics",
  Instagram: "https://www.instagram.com/gdmrobotics/",
  X: "https://x.com/gdmrobotics",
};

for (const path of ["/", "/tr/"]) {
  test(`${path}: footer links every profile, and the Organization lists them`, async ({ page }) => {
    await page.goto(path);
    const links = page.locator(".site-footer .social a");
    await expect(links).toHaveCount(Object.keys(PROFILES).length);
    expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute("aria-label")))).toEqual(
      Object.keys(PROFILES),
    );
    for (const [name, url] of Object.entries(PROFILES)) {
      const link = page.getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", url);
      await expect(link.locator("svg")).toBeVisible();
    }
    const graph = JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent(),
    )["@graph"];
    const organization = graph.find((node) => node["@type"] === "Organization");
    expect(organization.sameAs).toEqual(Object.values(PROFILES));
  });
}
