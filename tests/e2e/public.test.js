import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import publicDemo from "../../public/assets/config-demo.yml.dist?raw";
import additionalPage from "../../public/assets/additional-page.yml.dist?raw";
import { base, open } from "./helpers.js";

const groups = (config) => parse(config).services.map((group) => group.name);

const shown = () => ({
  title: document.querySelector(".dashboard-title h1")?.textContent.trim(),
  groups: [...document.querySelectorAll("h2.group-title")].map((heading) =>
    heading.textContent.trim(),
  ),
});

describe("public demo page", () => {
  let page, log;
  beforeAll(async () => ({ page, log } = await open(`${base}#public`)));
  afterAll(() => page?.close());

  it("shows the public demo, with its smart cards loaded from their mocks", async () => {
    expect(
      await page.evaluate(() => ({
        offline: [...document.querySelectorAll(".status")]
          .filter((status) => status.textContent.trim() === "offline")
          .map((status) =>
            status.closest(".card").querySelector(".title").textContent.trim(),
          ),
        broken: document.querySelectorAll(".component-error").length,
      })),
    ).toEqual({ offline: [], broken: 0 });
    expect(await page.evaluate(shown)).toEqual({
      title: parse(publicDemo).title,
      groups: groups(publicDemo),
    });
  });

  it("links to its additional page", async () => {
    await page.click(".navbar-start a[href='#additional-page']");
    await expect
      .poll(() => page.evaluate(shown))
      .toMatchObject({ groups: groups(additionalPage) });
  });

  it("logs nothing", () => {
    expect(log).toEqual({ errors: [], warnings: [], failed: [] });
  });
});
