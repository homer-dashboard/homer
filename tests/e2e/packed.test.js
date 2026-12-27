import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import demo from "../../dummy-data/demo.yml?raw";
import { base, open } from "./helpers.js";

const names = parse(demo).services.map((group) => group.name);

const allCards = () => [...document.querySelectorAll(".card")];
const replaced = (cards) => cards.filter((card) => !card.isConnected).length;

describe("packed page", () => {
  let page;
  beforeAll(async () => ({ page } = await open(`${base}#packed`)));
  afterAll(() => page?.close());

  const stacks = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".group-stack")].map((stack) =>
        [...stack.querySelectorAll("h2.group-title")].map((heading) =>
          heading.textContent.trim(),
        ),
      ),
    );

  it("stacks the demo's groups in three columns side by side, in their order", async () => {
    const groups = await stacks();
    const boxes = await page.evaluate(() =>
      [...document.querySelectorAll(".group-stack")].map((stack) => {
        const { top, width } = stack.getBoundingClientRect();
        return `${Math.round(top)} ${Math.round(width)}`;
      }),
    );

    expect(groups).toHaveLength(3);
    expect(groups.flat().sort()).toEqual([...names].sort());
    for (const stack of groups) {
      expect(stack).toEqual(names.filter((name) => stack.includes(name)));
    }
    expect(new Set(boxes).size).toBe(1);
  });

  it("lines up every card with the cards in the other stacks", async () => {
    const offsets = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".group-stack .card")];
      const tops = cards.map((card) => card.getBoundingClientRect().top);
      return tops.map(
        (top) => Math.round(top - tops[0]) % cards[0].offsetHeight,
      );
    });

    expect(new Set(offsets)).toEqual(new Set([0]));
  });

  it("keeps the demo's links in the navbar", async () => {
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll(".navbar-start a")].map((link) =>
          link.textContent.trim(),
        ),
      ),
    ).toEqual([
      "Main",
      "Packed",
      "Features",
      "Minimal",
      "Walkxcode",
      "Public demo",
      "Homer on GitHub",
    ]);
  });

  it("unstacks below the tablet width, in order, without reloading the cards", async () => {
    const packed = await stacks();
    const cards = await page.evaluateHandle(allCards);
    const order = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("h2.group-title")].map((heading) =>
          heading.textContent.trim(),
        ),
      );

    await page.setViewportSize({ width: 768, height: 720 });
    await expect.poll(stacks).toEqual([[], [], []]);
    expect(await order()).toEqual(names);

    await page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(stacks).toEqual(packed);
    expect(await cards.evaluate(replaced)).toBe(0);
  });

  it("unstacks while searching and in the list layout, then stacks again, without reloading the cards", async () => {
    const packed = await stacks();
    const cards = await page.evaluateHandle(allCards);

    await page.fill("#search", "home");
    await expect.poll(stacks).toEqual([[], [], []]);
    await page.fill("#search", "");
    await expect.poll(stacks).toEqual(packed);
    await page.click(".navbar-item:has(.fa-list)");
    await expect.poll(stacks).toEqual([[], [], []]);
    await page.click(".navbar-item:has(.fa-columns)");
    await expect.poll(stacks).toEqual(packed);

    expect(await cards.evaluate(replaced)).toBe(0);
  });
});
