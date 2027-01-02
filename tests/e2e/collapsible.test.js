import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import demo from "../../dummy-data/demo.yml?raw";
import { base, open, toggleGroup } from "./helpers.js";

const byName = (a, b) => a.name.localeCompare(b.name);
const groups = parse(demo).services;
const names = groups.map((group) => group.name);
const title = (item) =>
  item.type === "OpenWeather" ? item.location : item.name;
const startOpen = groups.filter((group) => group.collapsed === false);
const start = groups
  .flatMap((group) =>
    startOpen.includes(group)
      ? group.items.map((item) => ({ name: title(item), pin: false }))
      : group.items
          .filter((item) => item.pinned)
          .map((item) => ({ name: title(item), pin: true })),
  )
  .sort(byName);

const allCards = () => [...document.querySelectorAll(".card")];
const replaced = (cards) => cards.filter((card) => !card.isConnected).length;

describe("collapsible page", () => {
  let page, log;
  beforeAll(async () => ({ page, log } = await open(`${base}#collapsible`)));
  afterAll(() => page?.close());

  const shown = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".card")]
        .filter((card) => card.checkVisibility())
        .map((card) => ({
          name: card.querySelector(".title").textContent.trim(),
          pin: !!card.querySelector(".card-pin"),
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );

  const stacks = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".group-stack")].map((stack) =>
        [...stack.querySelectorAll("h2.group-title")].map((heading) =>
          heading.textContent.trim(),
        ),
      ),
    );

  const corners = (group) =>
    page.evaluate((group) => {
      const column = document
        .querySelector(`.group-toggle[aria-label="${group}"]`)
        .closest(".column");
      const cards = [...column.querySelectorAll(":scope > div .card")].filter(
        (card) => card.checkVisibility(),
      );
      const radius = (card, corner) =>
        parseFloat(getComputedStyle(card)[`border${corner}Radius`]) > 0;
      return cards.map(
        (card) => `${radius(card, "TopLeft")} ${radius(card, "BottomLeft")}`,
      );
    }, group);

  it("opens the groups that set collapsed: false, and collapses the others to their pinned cards, a thumbtack on each", async () => {
    expect(startOpen.map(({ name }) => name)).toEqual([
      "Network & security",
      "Infrastructure, storage and virtual machines",
      "Home",
    ]);
    expect(await shown()).toEqual(start);
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll(".group-toggle")]
          .map((button) => [
            button.getAttribute("aria-label"),
            button.getAttribute("aria-expanded"),
          ])
          .sort(),
      ),
    ).toEqual(
      groups
        .map(({ name }) => [
          name,
          String(startOpen.some((group) => group.name === name)),
        ])
        .sort(),
    );
    expect(log.errors).toEqual([]);
  });

  it("packs the groups by what they show, in their order", async () => {
    const packed = await stacks();

    expect(packed).toHaveLength(3);
    expect(packed.flat().sort()).toEqual([...names].sort());
    for (const stack of packed) {
      expect(stack).toEqual(names.filter((name) => stack.includes(name)));
    }
  });

  it("keeps a group's cards in one piece, square in the middle, while it expands and collapses", async () => {
    const packed = await stacks();
    const cards = await page.evaluateHandle(allCards);
    const monitoring = groups.find((group) => group.name === "Monitoring");

    expect(await toggleGroup(page, "Monitoring")).toEqual({
      rounded: null,
      gaps: [0],
      square: true,
    });
    expect(await corners("Monitoring")).toEqual([
      "true false",
      ...Array(monitoring.items.length - 2).fill("false false"),
      "false true",
    ]);
    expect(await toggleGroup(page, "Monitoring")).toEqual({
      rounded: true,
      gaps: [0],
      square: true,
    });
    expect(await corners("Monitoring")).toEqual(["true false", "false true"]);

    expect(await stacks()).toEqual(packed);
    expect(await cards.evaluate(replaced)).toBe(0);
  });

  it("remembers an expanded group after a reload, until it collapses again", async () => {
    const media = groups.find((group) => group.name === "Media");
    const expanded = () =>
      page.getAttribute('.group-toggle[aria-label="Media"]', "aria-expanded");

    await toggleGroup(page, "Media");
    await page.reload({ waitUntil: "networkidle" });
    expect(await expanded()).toBe("true");
    expect((await shown()).length).toBe(
      start.length + media.items.filter((item) => !item.pinned).length,
    );

    await toggleGroup(page, "Media");
    expect(await expanded()).toBe("false");
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).filter((key) => key.startsWith("collapsed:")),
      ),
    ).toEqual([]);
  });

  it("remembers a group that starts open once it collapses, until it opens again", async () => {
    const home = groups.find((group) => group.name === "Home");
    const expanded = () =>
      page.getAttribute('.group-toggle[aria-label="Home"]', "aria-expanded");

    await toggleGroup(page, "Home");
    await page.reload({ waitUntil: "networkidle" });
    expect(await expanded()).toBe("false");
    expect((await shown()).length).toBe(
      start.length - home.items.filter((item) => !item.pinned).length,
    );
    expect(
      await page.evaluate(() =>
        localStorage.getItem("collapsed:collapsible:Home"),
      ),
    ).toBe("true");

    await toggleGroup(page, "Home");
    expect(await expanded()).toBe("true");
    expect(await shown()).toEqual(start);
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).filter((key) => key.startsWith("collapsed:")),
      ),
    ).toEqual([]);
  });

  it("collapses a group with nothing pinned down to its title, and opens it again", async () => {
    const productivity = groups.find((group) => group.name === "Productivity");
    const cards = () =>
      page.evaluate(() => {
        const all = [
          ...document
            .querySelector('.group-toggle[aria-label="Productivity"]')
            .closest(".column")
            .querySelectorAll(":scope > div"),
        ];
        return {
          all: all.length,
          shown: all.filter((card) => card.checkVisibility()).length,
        };
      });

    expect(productivity.items.some((item) => item.pinned)).toBe(false);
    expect(await cards()).toMatchObject({ shown: 0 });
    expect(await toggleGroup(page, "Productivity")).toMatchObject({
      gaps: [0],
    });
    const opened = await cards();
    expect(opened.shown).toBe(opened.all);
    expect(opened.all).toBeGreaterThanOrEqual(productivity.items.length);
    expect(await toggleGroup(page, "Productivity")).toMatchObject({
      rounded: null,
      gaps: [0],
    });
    expect(await cards()).toMatchObject({ shown: 0 });
    expect(await shown()).toEqual(start);
  });

  it("shows every match while searching, then folds back when it clears, without reloading the cards", async () => {
    const cards = await page.evaluateHandle(allCards);

    await page.fill("#search", "glances");
    await expect.poll(shown).toEqual([{ name: "Glances", pin: false }]);
    expect(await page.locator(".group-toggle").count()).toBe(0);

    await page.fill("#search", "");
    await expect.poll(shown).toEqual(start);
    expect(await cards.evaluate(replaced)).toBe(0);
  });

  it("collapses in the list layout too, without reloading the cards", async () => {
    const cards = await page.evaluateHandle(allCards);

    await page.click(".navbar-item:has(.fa-list)");
    await page.click('.group-toggle[aria-label="Downloads"]');
    await expect
      .poll(async () => (await shown()).length)
      .toBeGreaterThan(start.length);
    await page.click('.group-toggle[aria-label="Downloads"]');
    await expect.poll(shown).toEqual(start);
    await page.click(".navbar-item:has(.fa-columns)");

    expect(await cards.evaluate(replaced)).toBe(0);
  });
});
