import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { base, headerValues, open } from "./helpers.js";

describe("addresses written as a port", () => {
  const SERVICE = "http://127.0.0.1:9000";
  const CONFIG = `
logo: :9000/logo.svg
stylesheet: :9000/custom.css
colors:
  light: &colors { background-image: ":9000/background.svg" }
  dark: *colors
message: { url: ":9000/message" }
links:
  - { name: Link, icon: ":9000/icon.svg", url: ":9000/link" }
services:
  - items:
      - name: Card
        tag: app
        url: :9000/card
        quick:
          - { name: Quick, url: ":9000/quick" }
          - { name: Ask, url: ":{input}/asked", prompt: Port }
      - { name: Ping, type: Ping, endpoint: ":9000/ping" }
      - { name: Weather, type: OpenWeather, endpoint: ":9000/weather" }
      - { name: rTorrent, type: Rtorrent, url: ":9000/ui", xmlrpc: ":9000" }
`;
  let page;
  const asked = new Set();
  beforeAll(async () => {
    ({ page } = await open(`${base}#minimal`));
    await page.route("**/assets/ports.yml", (route) =>
      route.fulfill({ body: "externalConfig: :9000/homer.yml" }),
    );
    await page.route(`${SERVICE}/**`, (route) => {
      const path = route.request().url().slice(SERVICE.length);
      asked.add(path);
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        body: path === "/homer.yml" ? CONFIG : "{}",
      });
    });
    await page.evaluate(() => (window.location.hash = "ports"));
  });
  afterAll(() => page?.close());

  it("reach Homer's hostname from every setting", async () => {
    await expect
      .poll(() => [...asked].sort())
      .toEqual([
        "/RPC2",
        "/background.svg",
        "/custom.css",
        "/homer.yml",
        "/icon.svg",
        "/logo.svg",
        "/message",
        "/ping",
        "/weather",
      ]);
    await page.waitForSelector(".badge");
    expect(
      await page.$$eval('a[href*=":9000"]', (links) =>
        links.map((link) => link.href),
      ),
    ).toEqual(
      ["/link", "/card", "/quick", "/card", "/ui", "/ui"].map(
        (path) => SERVICE + path,
      ),
    );
  });

  it("open from the search and from a quick link asking for the port", async () => {
    await page.fill("#search", "card");
    await page.press("#search", "Enter");
    await page.waitForURL(`${SERVICE}/card`);

    await page.goBack();
    await page.click(".quicklinks button");
    await page.keyboard.type("9000");
    await page.keyboard.press("Enter");
    await page.waitForURL(`${SERVICE}/asked`);
  });
});

describe("features page", () => {
  let page, log, requests;
  beforeAll(
    async () => ({ page, log, requests } = await open(`${base}#features`)),
  );
  afterAll(() => page?.close());

  it("loads through externalConfig, with its headers", async () => {
    expect(
      await page.evaluate(() => document.querySelector("h1")?.textContent),
    ).toBe("Features");
    expect(
      headerValues(requests, "/dummy-data/external/features.yml", "x-demo"),
    ).toEqual(["external-config"]);
  });

  it("applies the page's defaults and message, keeping the demo's links", async () => {
    expect(
      await page.evaluate(() => {
        const app = document.querySelector("#app");
        return {
          title: document.title,
          dark: app.classList.contains("dark"),
          iconWidth: app.classList.contains("fa-width-fixed"),
          list: !document.querySelector(".layout-vertical"),
          links: [...document.querySelectorAll(".navbar-start a")].map((link) =>
            link.textContent.trim(),
          ),
          message: document
            .querySelector(".message-header")
            ?.textContent.trim(),
          messageStyle: document
            .querySelector(".message")
            ?.classList.contains("is-success"),
        };
      }),
    ).toEqual({
      title: "Homer demo: features",
      dark: true,
      iconWidth: true,
      list: true,
      links: [
        "Default",
        "Packed",
        "Collapsible",
        "Features",
        "Walkxcode",
        "Minimal",
        "Public demo",
      ],
      message: "Static message",
      messageStyle: true,
    });
  });

  it("shows the page icon in the header, with room for its glyph", async () => {
    expect(
      await page.evaluate(() => {
        const icon = document.querySelector(".first-line .logo i");
        const style = getComputedStyle(icon);
        const room =
          icon.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight);
        return {
          logo: !!document.querySelector(".first-line .logo img"),
          icon: icon.classList.contains("fa-list-check"),
          fits: room >= parseFloat(style.fontSize),
        };
      }),
    ).toEqual({ logo: false, icon: true, fits: true });
  });

  it("styles groups: classes, logo, and a group without a header", async () => {
    expect(
      await page.evaluate(() => ({
        groupClasses: ["purple", "green", "orange", "blue"].filter((color) =>
          document.querySelector(`.highlight-${color}`),
        ),
        groupLogo: !!document.querySelector("h2 img"),
        groups: [...document.querySelectorAll("h2")]
          .map((heading) => heading.textContent.trim())
          .filter(Boolean),
      })),
    ).toEqual({
      groupClasses: ["purple", "green", "orange", "blue"],
      groupLogo: true,
      groups: ["Cards and links", "Smart card options", "Long subtitles"],
    });
  });

  it("styles cards: logo, tag, quick links, background and class", async () => {
    expect(
      await page.evaluate(() => {
        const card = (name) =>
          [...document.querySelectorAll(".card")].find(
            (element) =>
              element.querySelector(".title")?.textContent.trim() === name,
          );
        const bookmark = card("Bookmark");
        const styled = card("Styled card");
        const wiki = [...bookmark.querySelectorAll("a")].find((link) =>
          link.href.endsWith("/wiki/"),
        );
        return {
          logo: !!bookmark.querySelector("img"),
          tag: bookmark.textContent.includes("app"),
          quickLinks: [...bookmark.querySelectorAll(".quicklinks a")].map(
            (link) => link.textContent.trim(),
          ),
          wikiColor: getComputedStyle(wiki).backgroundColor,
          background: getComputedStyle(styled).backgroundColor,
          stylesheet: getComputedStyle(styled.querySelector(".title")).color,
          noLink: !card("No link").querySelector("a[href]"),
          portLink: card("Another port").querySelector("a").href,
          copyButton: !!card("Copy to clipboard").querySelector("button"),
        };
      }),
    ).toEqual({
      logo: true,
      tag: true,
      quickLinks: ["Wiki", "New"],
      wikiColor: "rgb(232, 240, 254)",
      background: "rgb(91, 63, 140)",
      stylesheet: "rgb(255, 255, 255)",
      noLink: true,
      portLink: "http://127.0.0.1:443/#minimal",
      copyButton: true,
    });
  });

  it("keeps three quick links and a long tag on one line", async () => {
    const lane = await page.evaluate(() => {
      const card = [...document.querySelectorAll(".card")].find(
        (element) =>
          element.querySelector(".title")?.textContent.trim() === "Quick links",
      );
      const links = [...card.querySelectorAll(".quicklinks a")];
      const tops = links.map((link) => link.getBoundingClientRect().top);
      return {
        links: links.map((link) => link.textContent.trim()),
        tag: card.querySelector(".tag-text").textContent,
        lines: new Set(tops).size,
        tagWidth: card.querySelector(".tag-slot").offsetWidth >= 32,
      };
    });

    expect(lane).toEqual({
      links: ["📖 Docs", "🐛 Issues", "🚀 Releases"],
      tag: "#documentation-and-community",
      lines: 1,
      tagWidth: true,
    });
  });

  it("draws an SVG icon like a Font Awesome icon, in the same colour", async () => {
    const look = (name) =>
      page.evaluate((name) => {
        const icon = [...document.querySelectorAll(".card")]
          .find(
            (card) => card.querySelector(".title")?.textContent.trim() === name,
          )
          .querySelector(".card-icon i");
        const svg = getComputedStyle(icon, "::before");
        const { width, height } = icon.getBoundingClientRect();
        return {
          size: `${width}x${height}`,
          color: icon.classList.contains("icon-url")
            ? svg.backgroundColor
            : getComputedStyle(icon).color,
          mask: svg.maskImage,
        };
      }, name);
    const hovered = async (name) => {
      await page
        .locator(".card")
        .filter({ has: page.getByText(name, { exact: true }) })
        .hover();
      const result = await look(name);
      await page.mouse.move(0, 0);
      return result;
    };

    const svg = await look("SVG icon");
    const fontAwesome = await look("No link");

    expect(svg.mask).toMatch(/^url\("data:image\/svg\+xml,/);
    expect(svg.size).toBe(fontAwesome.size);
    expect(svg.color).toBe(fontAwesome.color);
    expect((await hovered("SVG icon")).color).toBe(
      (await hovered("No link")).color,
    );
  });

  it("lines up a group's name with its icon or logo", async () => {
    const titles = await page.evaluate(() =>
      [...document.querySelectorAll("h2.group-title")].map((heading) => {
        const mark = heading
          .querySelector("i, .group-logo")
          .getBoundingClientRect();
        const name = heading.querySelector("span").getBoundingClientRect();
        return {
          gap: Math.round(name.left - mark.right),
          centred:
            Math.abs(name.top + name.bottom - mark.top - mark.bottom) / 2 < 2,
        };
      }),
    );

    expect(titles).toEqual(Array(3).fill({ gap: 8, centred: true }));
  });

  it("leaves a gap between a quick link's icon and its name", async () => {
    const gap = await page.evaluate(() => {
      const icon = document.querySelector(".quicklinks a > span");
      const name = document.createRange();
      name.selectNode(icon.nextSibling);
      return Math.round(
        name.getBoundingClientRect().left - icon.getBoundingClientRect().right,
      );
    });

    expect(gap).toBe(4);
  });

  it("switches logos and colours with the theme", async () => {
    const DARK = {
      dark: true,
      logo: "assets/tools/sample2.png",
      background: "rgb(91, 63, 140)",
      quickLink: "rgb(232, 240, 254)",
    };
    const LIGHT = {
      dark: false,
      logo: "assets/tools/sample.png",
      background: "rgb(138, 107, 194)",
      quickLink: "rgb(210, 227, 252)",
    };
    const looks = () =>
      page.evaluate(() => {
        const card = (name) =>
          [...document.querySelectorAll(".card")].find(
            (element) =>
              element.querySelector(".title")?.textContent.trim() === name,
          );
        const bookmark = card("Bookmark");
        const wiki = bookmark.querySelector(".quicklinks a");
        return {
          dark: document.querySelector("#app").classList.contains("dark"),
          logo: bookmark.querySelector("img").getAttribute("src"),
          background: card("Styled card").style.backgroundColor,
          quickLink: wiki.style.backgroundColor,
        };
      });
    const toggle = () => page.click('[aria-label="Toggle dark mode"]');

    expect(await looks()).toEqual(DARK);
    await toggle();
    await expect.poll(looks).toEqual(LIGHT);
    await toggle();
    await toggle();
    await expect.poll(looks).toEqual(DARK);
    await page.waitForFunction(() => document.getAnimations().length === 0);
  });

  it("shows the current theme in the ThemeChooser, in the theme's text colour", async () => {
    expect(
      await page.evaluate(() => {
        const select = document.querySelector(".card select");
        const probe = document.createElement("span");
        probe.style.color = "var(--text)";
        document.querySelector("#app").append(probe);
        const text = getComputedStyle(probe).color;
        probe.remove();
        return {
          theme: select.value,
          readable: getComputedStyle(select).color === text,
        };
      }),
    ).toEqual({ theme: "theme-classic", readable: true });
  });

  it("draws the focused search in the theme's colours", async () => {
    await page.focus("#search");
    await page.waitForFunction(() => document.getAnimations().length === 0);
    expect(
      await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--text)";
        probe.style.backgroundColor = "var(--background)";
        document.querySelector("#app").append(probe);
        const theme = getComputedStyle(probe);
        const search = getComputedStyle(document.querySelector("#search"));
        const colours = [
          search.color === theme.color,
          search.backgroundColor === theme.backgroundColor,
        ];
        probe.remove();
        return colours;
      }),
    ).toEqual([true, true]);
    await page.evaluate(() => document.activeElement.blur());
  });

  it("applies smart card options: headers, credentials and hide", async () => {
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll(".card")]
          .filter((card) => card.textContent.includes("Ping"))
          .map((card) => card.querySelector(".status")?.textContent.trim()),
      ),
    ).toEqual(["online", "online"]);
    expect(headerValues(requests, "/dummy-data/ping", "x-demo").sort()).toEqual(
      ["ping", "proxy"],
    );
    expect(
      headerValues(
        requests,
        "/dummy-data/freshrss/api/greader.php/accounts/ClientLogin",
        "x-demo",
      ),
    ).toEqual(["proxy"]);
    expect(
      await page.evaluate(() =>
        [
          ...[...document.querySelectorAll(".card")]
            .find((card) => card.textContent.includes("FreshRSS"))
            .querySelectorAll(".badge"),
        ].map((badge) => badge.getAttribute("title") ?? badge.textContent),
      ),
    ).not.toContainEqual(expect.stringMatching(/subscription/i));
  });

  it("runs a long subtitle under the badges, but not into the status", async () => {
    const cards = await page.evaluate(() =>
      Object.fromEntries(
        ["Healthchecks", "NetAlertX", "Traefik"].map((name) => {
          const card = [...document.querySelectorAll(".card")].find(
            (element) =>
              element.querySelector(".title")?.textContent.trim() === name,
          );
          const box = (selector) =>
            card.querySelector(selector)?.getBoundingClientRect().toJSON();
          const subtitle = card.querySelector(".subtitle");
          return [
            name,
            {
              title: box(".title"),
              subtitle: box(".subtitle"),
              badges: box(".card-badges"),
              status: box(".card-aside"),
              cut: subtitle.scrollWidth > subtitle.clientWidth,
            },
          ];
        }),
      ),
    );
    for (const name of ["Healthchecks", "NetAlertX"]) {
      const { title, subtitle, badges, cut } = cards[name];
      expect(title.right).toBeLessThanOrEqual(badges.left);
      expect(subtitle.right).toBeGreaterThan(badges.left);
      expect(subtitle.top).toBeGreaterThanOrEqual(badges.bottom);
      expect(cut).toBe(true);
    }
    const { subtitle, badges, status, cut } = cards.Traefik;
    expect(subtitle.right).toBeGreaterThan(badges.left);
    expect(subtitle.right).toBeLessThanOrEqual(status.left);
    expect(cut).toBe(true);
  });

  it("doesn't refresh smart cards on a quick return to the tab", async () => {
    const pings = await page.evaluate(() => {
      let hidden = true;
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => hidden,
      });
      document.dispatchEvent(new Event("visibilitychange"));

      const nativeFetch = window.fetch.bind(window);
      let calls = 0;
      window.fetch = (...args) => {
        const url = new URL(args[0], window.location.href);
        if (url.pathname === "/dummy-data/ping") calls++;
        return nativeFetch(...args);
      };
      hidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
      window.fetch = nativeFetch;
      return calls;
    });

    expect(pings).toBe(0);
  });

  it("asks for a value before opening a quick link, and puts it in the url", async () => {
    const context = page.context();
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ body: "" }),
    );
    const pill = page.locator(".quicklinks button", {
      hasText: "Search",
    });
    const dialog = () =>
      page.evaluate(() => {
        const dialog = document.querySelector("#app > dialog[open]");
        return {
          title: dialog?.querySelector(".modal-card-title").textContent,
          label: dialog?.querySelector(".label").textContent,
          button: dialog?.querySelector("[type=submit]").textContent.trim(),
          focus: document.activeElement.matches("[aria-haspopup]")
            ? "quick link"
            : document.activeElement.tagName,
          search: document.querySelector("#search").value,
        };
      });
    const closed = () =>
      page.waitForFunction(() => !document.querySelector("dialog"));

    await page.fill("#search", "ask before");
    await pill.dblclick();
    await page.keyboard.type("   ");
    await page.keyboard.press("Enter");
    expect(await dialog()).toEqual({
      title: "Ask before opening",
      label: "Search the issues for",
      button: "Search",
      focus: "INPUT",
      search: "ask before",
    });

    await page.keyboard.press("Escape");
    await closed();
    expect(await dialog()).toMatchObject({
      focus: "quick link",
      search: "ask before",
    });

    await pill.click();
    const field = await page.locator("dialog[open] input").boundingBox();
    await page.mouse.move(field.x + 10, field.y + field.height / 2);
    await page.mouse.down();
    await page.mouse.move(5, 5, { steps: 5 });
    await page.mouse.up();
    expect((await dialog()).title).toBe("Ask before opening");
    await page.mouse.click(5, 5);
    await closed();

    await pill.click();
    await page.keyboard.type("Pinned cards");
    await page.click("dialog[open] .delete");
    await closed();

    await pill.click();
    await page.keyboard.type("  Pinned cards / search  ");
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      page.keyboard.press("Enter"),
    ]);
    await popup.waitForLoadState();
    await closed();

    expect(popup.url()).toBe(
      "https://github.com/homer-dashboard/homer/issues?q=Pinned%20cards%20%2F%20search",
    );
    expect(await popup.evaluate(() => document.referrer)).toBe("");
    expect((await dialog()).focus).toBe("quick link");
    await popup.close();
    expect(context.pages()).toEqual([page]);
    await context.unrouteAll();
    await page.keyboard.press("Escape");
  });

  it("puts the value in the url as typed when encode is false", async () => {
    const context = page.context();
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ body: "" }),
    );

    await page.locator(".quicklinks button", { hasText: "Open" }).click();
    await page.keyboard.type("search?q=$&type=code");
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      page.keyboard.press("Enter"),
    ]);
    await popup.waitForLoadState();
    await page.waitForFunction(() => !document.querySelector("dialog"));

    expect(popup.url()).toBe(
      "https://github.com/homer-dashboard/homer/search?q=$&type=code",
    );
    await popup.close();
    await context.unrouteAll();
  });

  it("focuses search on the hotkey and finds cards by keyword, in their groups", async () => {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Shift");
    await page.waitForFunction(() => document.activeElement?.id === "search");
    await page.keyboard.type("reddit");
    const found = await page.waitForFunction(() => {
      const shown = [...document.querySelectorAll(".group-title, .card .title")]
        .filter((title) => title.checkVisibility())
        .map((title) => title.textContent.trim());
      return !shown.includes("Styled card") && shown;
    });

    expect(await found.jsonValue()).toEqual([
      "reddit",
      "Cards and links",
      "Bookmark",
      "Search for reddit",
    ]);
  });

  it("logs nothing", () => {
    expect(log).toEqual({ errors: [], warnings: [], failed: [] });
  });
});
