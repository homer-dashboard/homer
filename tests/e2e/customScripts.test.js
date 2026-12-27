import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { base, open } from "./helpers.js";

describe("custom scripts", () => {
  let page;
  beforeAll(async () => {
    ({ page } = await open("about:blank"));
    await page.route("**/assets/config.yml", (route) =>
      route.fulfill({
        body: JSON.stringify({
          title: "Custom scripts",
          connectivityCheck: false,
          scripts: ["assets/first.js", "assets/second.js"],
          services: [],
        }),
      }),
    );
    await page.route("**/assets/other.yml", (route) =>
      route.fulfill({ body: "title: Other page\nservices: []\n" }),
    );
    await page.route("**/assets/first.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: 'window.customResults = [document.querySelector("#app h1").textContent];',
      }),
    );
    await page.route("**/assets/second.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: 'window.customResults.push("second");',
      }),
    );
    await page.goto(base, { waitUntil: "networkidle" });
  });
  afterAll(() => page?.close());

  it("executes after rendering, in order, once across page changes", async () => {
    expect(await page.evaluate(() => window.customResults)).toEqual([
      "Custom scripts",
      "second",
    ]);
    await page.evaluate(() => {
      window.location.hash = "other";
    });
    await page.waitForFunction(
      () => document.querySelector("#app h1")?.textContent === "Other page",
    );
    expect(await page.evaluate(() => window.customResults)).toEqual([
      "Custom scripts",
      "second",
    ]);
    expect(await page.locator('script[src$="assets/first.js"]').count()).toBe(
      1,
    );
  });
});
