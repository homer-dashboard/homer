import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import demo from "../../dummy-data/demo.yml?raw";
import bookmarks from "../../dummy-data/linkding/api/bookmarks/index.html?raw";
import { PHONE, base, headerValues, open, serve } from "./helpers.js";

const items = parse(demo).services.flatMap((group) => group.items);
const cardCount = items.length - 1 + JSON.parse(bookmarks).results.length;

const allCards = () => [...document.querySelectorAll(".card")];
const replaced = (cards) => cards.filter((card) => !card.isConnected).length;

const SANITIZED =
  "XSS protection removed potentially unsafe HTML from the message at /dummy-data/message/motd";

describe("demo page", () => {
  let page, log, requests;
  beforeAll(async () => ({ page, log, requests } = await open(base)));
  afterAll(() => page?.close());

  it("shows every card of demo.yml, loaded from its mock", async () => {
    const cards = await page.evaluate(() => {
      const title = (element) =>
        element.closest(".card")?.querySelector(".title")?.textContent.trim();
      return {
        count: document.querySelectorAll(".card").length,
        offline: [...document.querySelectorAll(".status")]
          .filter((status) => status.textContent.trim() === "offline")
          .map(title),
        connectionErrors: [
          ...document.querySelectorAll("[title^='Connection error']"),
        ].map(title),
        garbled: [...document.querySelectorAll(".card")]
          .filter((card) =>
            /\b(undefined|null|NaN)\b|\[object /.test(card.innerText),
          )
          .map(title),
        broken: document.querySelectorAll(".component-error").length,
      };
    });

    expect(cards).toEqual({
      count: cardCount,
      offline: [],
      connectionErrors: [],
      garbled: [],
      broken: 0,
    });
  });

  it("rings the whole logo when Tab reaches its link", async () => {
    await page.focus(".navbar-start a");
    await page.keyboard.press("Shift+Tab");

    expect(
      await page.evaluate(() => {
        const link = document.activeElement;
        return [
          link.matches(".logo a"),
          getComputedStyle(link).outlineStyle,
          getComputedStyle(link.querySelector("img")).outlineStyle,
        ];
      }),
    ).toEqual([true, "none", "solid"]);
  });

  it("reaches the theme and layout toggles with Tab, which keep the focus", async () => {
    const focused = () =>
      page.evaluate(() => document.activeElement.getAttribute("aria-label"));
    await page.focus("#search");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => !document.querySelector(".layout-vertical"),
    );
    const layout = await focused();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() =>
      document.querySelector(".layout-vertical"),
    );
    await page.keyboard.press("Shift+Tab");
    for (let press = 0; press < 3; press++) {
      await page.keyboard.press("Enter");
    }
    await page.waitForFunction(
      () =>
        !document
          .getAnimations()
          .some(
            (animation) =>
              animation.playState === "running" &&
              animation.effect.getTiming().iterations !== Infinity,
          ),
    );

    expect([layout, await focused()]).toEqual([
      "Toggle layout",
      "Toggle dark mode",
    ]);
  });

  it("renders the page configuration", async () => {
    expect(
      await page.evaluate(() => ({
        title: document.title,
        logo: !!document.querySelector(".first-line .logo img"),
        footer: document.querySelector("footer")?.textContent.trim(),
        links: [...document.querySelectorAll(".navbar-start a")].map(
          (link) =>
            `${link.textContent.trim()}${link.target ? ` (${link.target})` : ""}`,
        ),
        columns: !!document.querySelector(".layout-vertical"),
      })),
    ).toEqual({
      title: "Homer demo",
      logo: true,
      footer: "Homer demo: every card runs on mock data.",
      links: [
        "Default",
        "Packed",
        "Collapsible",
        "Features",
        "Walkxcode",
        "Minimal",
        "Public demo",
      ],
      columns: true,
    });
  });

  it("leaves its groups open, showing no chevron or pin", async () => {
    expect(
      await page.evaluate(
        () =>
          document.querySelectorAll(".group-toggle, .group-pin, .is-foldable")
            .length,
      ),
    ).toBe(0);
  });

  it("maps and sanitizes the remote message", async () => {
    const message = await page.evaluate(() => ({
      className: document.querySelector(".message")?.className,
      title: document.querySelector(".message-header")?.textContent.trim(),
      body: document.querySelector(".message-body")?.innerHTML,
    }));

    expect(message.className).toContain("is-info");
    expect(message.title).toContain("Remote message");
    expect(message.body).toContain("nested");
    expect(message.body).toMatch(/<img [^>]*src="logo.png"/);
    expect(message.body).not.toMatch(/<script|onerror/i);
    expect(await page.evaluate(() => document.title)).toBe("Homer demo");
    expect(
      headerValues(requests, "/dummy-data/message/motd", "x-demo"),
    ).toEqual(["message"]);
  });

  it("keeps the columns layout, the groups and the cards while searching", async () => {
    const cards = await page.evaluateHandle(allCards);
    await page.fill("#search", "home");
    const found = await page.waitForFunction(() => {
      const groups = [...document.querySelectorAll(".group-title")]
        .filter((title) => title.checkVisibility())
        .map((title) => title.textContent.trim());
      return (
        groups.length < 4 && {
          groups,
          columns: !!document.querySelector(".layout-vertical"),
        }
      );
    });
    await page.fill("#search", "");
    await page.waitForFunction(
      () => !document.querySelector(".columns .is-hidden"),
    );

    expect(await found.jsonValue()).toEqual({
      groups: ["home", "Network & security", "Home"],
      columns: true,
    });
    expect(await cards.evaluate(replaced)).toBe(0);
  });

  it("switches the layout and back without reloading the cards", async () => {
    const cards = await page.evaluateHandle(allCards);
    await page.click(".navbar-item:has(.fa-list)");
    await page.waitForFunction(
      () => !document.querySelector(".layout-vertical"),
    );
    const list = await cards.evaluate(replaced);
    await page.click(".navbar-item:has(.fa-columns)");
    await page.waitForFunction(() =>
      document.querySelector(".layout-vertical"),
    );

    expect(list).toBe(0);
    expect(await cards.evaluate(replaced)).toBe(0);
  });

  it("logs nothing but the sanitizer warning", () => {
    expect(log).toEqual({
      errors: [],
      warnings: [expect.stringContaining(SANITIZED)],
      failed: [],
    });
  });
});

describe("demo page on a phone", () => {
  let page;
  beforeAll(async () => ({ page } = await open(base, PHONE)));
  afterAll(() => page?.close());

  it("fits the screen, one card per row, cutting long group names", async () => {
    expect(
      await page.evaluate(
        (width) => ({
          overflows: document.documentElement.scrollWidth > width,
          narrow: [...document.querySelectorAll(".card")].filter(
            (card) => card.clientWidth < width * 0.8,
          ).length,
          cut: [...document.querySelectorAll("h2.group-title")]
            .filter((heading) => heading.scrollWidth > heading.clientWidth)
            .map((heading) => heading.textContent.trim()),
        }),
        PHONE.viewport.width,
      ),
    ).toEqual({
      overflows: false,
      narrow: 0,
      cut: ["Infrastructure, storage and virtual machines"],
    });
  });

  it("opens the navbar links from the keyboard", async () => {
    const shown = () =>
      page.$$eval(".navbar-start a", (links) =>
        links.some((link) => link.checkVisibility()),
      );
    await page.focus(".navbar-brand a");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    const first = await page.evaluate(
      () =>
        document.activeElement === document.querySelector(".navbar-start a"),
    );
    await page.focus(".navbar-brand a");
    await page.keyboard.press("Enter");
    await expect.poll(shown).toBe(false);

    expect(first).toBe(true);
  });

  it("ends cut card text with an ellipsis", async () => {
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll(".card *")]
          .filter((element) => {
            const style = getComputedStyle(element);
            return (
              style.overflowX === "hidden" &&
              element.scrollWidth > element.clientWidth &&
              (style.textOverflow !== "ellipsis" ||
                [...element.children].some(
                  (child) =>
                    !getComputedStyle(child).display.startsWith("inline"),
                ))
            );
          })
          .map((element) =>
            element.closest(".card").querySelector(".title").textContent.trim(),
          ),
      ),
    ).toEqual([]);
  });

  it("opens and closes the navbar links from the menu button", async () => {
    const links = () =>
      page.$$eval(".navbar-start a", (elements) =>
        elements
          .filter((link) => link.checkVisibility())
          .map((link) => link.textContent.trim()),
      );

    expect(await links()).toEqual([]);
    await page.tap(".navbar-brand a");
    await expect
      .poll(links)
      .toEqual([
        "Default",
        "Packed",
        "Collapsible",
        "Features",
        "Walkxcode",
        "Minimal",
        "Public demo",
      ]);
    await page.tap(".navbar-brand a");
    await expect.poll(links).toEqual([]);
    expect(
      await page.evaluate(() => ({
        navbar: getComputedStyle(document.querySelector(".container-fluid"))
          .clipPath,
        main: getComputedStyle(document.querySelector("#main-section"))
          .transform,
      })),
    ).toEqual({ navbar: "none", main: "none" });
  });

  it("keeps the last card clear of the footer, however tall", async () => {
    const gap = () =>
      page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const cards = [...document.querySelectorAll(".card")];
        return (
          document.querySelector("footer").getBoundingClientRect().top -
          Math.max(...cards.map((card) => card.getBoundingClientRect().bottom))
        );
      });

    expect(await gap()).toBeGreaterThanOrEqual(0);
    await page.evaluate(() =>
      document.querySelector("footer").append("A longer footer. ".repeat(20)),
    );
    await expect.poll(gap).toBeGreaterThanOrEqual(0);
  });
});

describe("demo page in a subfolder", () => {
  let page, log, requests, url;
  beforeAll(async () => {
    url = await serve({ base: "/homer/" });
    ({ page, log, requests } = await open(url));
  });
  afterAll(() => page?.close());

  it("loads Homer's files from the subfolder, and every card", async () => {
    const { origin } = new URL(url);
    expect(
      requests
        .map((request) => new URL(request.url()))
        .filter((address) => address.origin === origin)
        .map((address) => address.pathname)
        .filter((pathname) => !/^\/(homer|dummy-data)\//.test(pathname)),
    ).toEqual([]);
    expect(
      await page.evaluate(async () => ({
        cards: document.querySelectorAll(".card").length,
        scope: (await navigator.serviceWorker.ready).scope,
      })),
    ).toEqual({ cards: cardCount, scope: url });
    expect(log).toEqual({
      errors: [],
      warnings: [expect.stringContaining(SANITIZED)],
      failed: [],
    });
  });
});
