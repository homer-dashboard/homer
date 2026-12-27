import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { base, open } from "./helpers.js";

describe("minimal page", () => {
  let page, log;
  beforeAll(async () => ({ page, log } = await open(`${base}#minimal`)));
  afterAll(() => page?.close());

  it("hides the header, navbar, footer and inherited message", async () => {
    expect(
      await page.evaluate(() => ({
        title: document.title,
        header: !!document.querySelector(".first-line"),
        navbar: [...document.querySelectorAll("nav.navbar")].some(
          (navbar) => navbar.getClientRects().length > 0,
        ),
        footer: !!document.querySelector("footer")?.offsetParent,
        message: !!document.querySelector(".message"),
        cards: document.querySelectorAll(".card").length,
      })),
    ).toEqual({
      title: "Homer demo: minimal",
      header: false,
      navbar: false,
      footer: false,
      message: false,
      cards: 2,
    });
  });

  it("uses the neon theme with custom colors and a background image", async () => {
    expect(
      await page.evaluate(() => {
        const app = document.querySelector("#app");
        const color = (name) =>
          getComputedStyle(app).getPropertyValue(`--${name}`).trim();
        return {
          neon: app.classList.contains("theme-neon"),
          link: color("link"),
          highlight: color("highlight-primary"),
          text: color("text"),
          shadow: color("card-shadow"),
          image: color("background-image"),
        };
      }),
    ).toEqual({
      neon: true,
      link: expect.stringMatching(/#b5422e|#f08a5d/i),
      highlight: expect.stringMatching(/#b5422e|#f08a5d/i),
      text: expect.stringMatching(/#3b2a20|#f3e6dc/i),
      shadow: expect.stringMatching(/rgba\(/),
      image: expect.stringMatching(/wallpaper(-light)?\.webp/),
    });
  });

  it("logs nothing", () => {
    expect(log).toEqual({ errors: [], warnings: [], failed: [] });
  });
});

describe("minimal page, opened during a search", () => {
  let page, log;
  beforeAll(async () => ({ page, log } = await open(base)));
  afterAll(() => page?.close());

  it("drops the search with the navbar and shows its cards", async () => {
    await page.fill("#search", "home");
    await page.waitForFunction(() =>
      document.querySelector(".columns .is-hidden"),
    );
    await page.evaluate(() => (location.hash = "#minimal"));
    await page.waitForFunction(
      () =>
        document.title === "Homer demo: minimal" &&
        document.querySelector(".card")?.checkVisibility(),
    );

    expect(
      await page.$$eval(
        ".card",
        (cards) => cards.filter((card) => card.checkVisibility()).length,
      ),
    ).toBe(2);
    expect(log.errors).toEqual([]);
  });
});
