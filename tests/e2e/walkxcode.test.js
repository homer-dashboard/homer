import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { base, open } from "./helpers.js";

describe("walkxcode page", () => {
  let page, log;
  beforeAll(
    async () =>
      ({ page, log } = await open(`${base}#walkxcode`, {
        colorScheme: "dark",
      })),
  );
  afterAll(() => page?.close());

  it("uses the walkxcode theme in light mode, even on a dark system, with the demo's links", async () => {
    expect(
      await page.evaluate(() => {
        const app = document.querySelector("#app");
        return {
          title: document.title,
          walkxcode: app.classList.contains("theme-walkxcode"),
          light: app.classList.contains("light"),
          image: getComputedStyle(app)
            .getPropertyValue("--background-image")
            .trim(),
          links: [...document.querySelectorAll(".navbar-start a")].map((link) =>
            link.textContent.trim(),
          ),
        };
      }),
    ).toEqual({
      title: "Homer demo: walkxcode",
      walkxcode: true,
      light: true,
      image: expect.stringContaining("wallpaper-light.webp"),
      links: [
        "Main",
        "Packed",
        "Features",
        "Minimal",
        "Walkxcode",
        "Public demo",
        "Homer on GitHub",
      ],
    });
  });

  it("sizes the columns automatically", async () => {
    expect(
      await page.evaluate(() => {
        const columns = [
          ...document.querySelectorAll(".columns.is-multiline > .column"),
        ];
        return {
          columns: columns.length,
          auto: columns.every((column) => column.classList.contains("is-auto")),
        };
      }),
    ).toEqual({ columns: 2, auto: true });
  });

  it("loads its smart cards from their mocks", async () => {
    expect(
      await page.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll(".card")].map((card) => [
            card.querySelector(".title")?.textContent.trim(),
            {
              status: card.querySelector(".status")?.textContent.trim() ?? null,
              badges: card.querySelectorAll(".badge").length > 0,
            },
          ]),
        ),
      ),
    ).toMatchObject({
      Healthchecks: { badges: true },
      NetAlertX: { badges: true },
      Traefik: { status: "online", badges: true },
    });
  });

  it("logs nothing", () => {
    expect(log).toEqual({ errors: [], warnings: [], failed: [] });
  });
});
