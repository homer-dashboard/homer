import fs from "node:fs";
import { chromium } from "playwright-core";
import { preview } from "vite";

export const DIST = new URL("../../dist/", import.meta.url);

export const PHONE = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};

const servers = [];
let browser;
export let base;

export async function serve(options) {
  const server = await preview({
    mode: "demo",
    logLevel: "silent",
    preview: { host: "127.0.0.1", port: 4173 },
    ...options,
  });
  servers.push(server);
  return server.resolvedUrls.local[0];
}

export async function start() {
  if (!fs.existsSync(new URL("index.html", DIST))) {
    throw new Error("No build to test: run pnpm build first");
  }
  base = await serve();
  browser = await chromium.launch({
    args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
}

export async function stop() {
  await browser?.close();
  await Promise.all(servers.map((server) => server.close()));
}

export async function open(url, options) {
  const page = await browser.newPage(options);
  const { origin } = new URL(url);
  const log = { errors: [], warnings: [], failed: [] };
  const requests = [];
  page.on("request", (request) => requests.push(request));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().startsWith(origin)) {
      log.failed.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on("console", (message) => {
    if (!message.location().url.startsWith(origin)) return;
    if (message.type() === "error") log.errors.push(message.text());
    if (message.type() === "warning") log.warnings.push(message.text());
  });
  page.on("pageerror", (error) => log.errors.push(error.message));
  await page.goto(url, { waitUntil: "networkidle" });
  page.setDefaultTimeout(5000);
  return { page, log, requests };
}

export const dashboard = (page) =>
  page.evaluate(() => ({
    warning: !!document.querySelector(".offline-message"),
    cards: document.querySelectorAll(".card").length,
  }));

export const headerValues = (requests, path, name) => [
  ...new Set(
    requests
      .filter((request) => new URL(request.url()).pathname === path)
      .map((request) => request.headers()[name] ?? "(none)"),
  ),
];

export const toggleGroup = (page, group) =>
  page.evaluate(async (group) => {
    const button = document.querySelector(
      `.group-toggle[aria-label="${group}"]`,
    );
    const column = button.closest(".column");
    const radius = (card, corner) =>
      parseFloat(
        getComputedStyle(card.querySelector(".card"))[`border${corner}Radius`],
      );
    const frames = [];
    button.click();
    const start = performance.now();
    do {
      await new Promise(requestAnimationFrame);
      const cards = [...column.children].filter(
        (element) =>
          element.matches("div:not(.is-hidden)") &&
          getComputedStyle(element).opacity === "1",
      );
      const boxes = cards.map((card) => card.getBoundingClientRect());
      const staying = cards.filter((card) => !card.matches(".is-ending"));
      frames.push({
        ends:
          staying.length && staying.length < cards.length
            ? radius(staying[0], "TopLeft") > 0 &&
              radius(staying.at(-1), "BottomLeft") > 0
            : null,
        gaps: boxes
          .slice(1)
          .map((box, index) => Math.round(box.top - boxes[index].bottom)),
        middle: cards
          .slice(
            cards.findIndex((card) => !card.matches(".is-ending")) + 1,
            cards.findLastIndex((card) => !card.matches(".is-ending")),
          )
          .map((card) => radius(card, "TopLeft") + radius(card, "BottomLeft")),
      });
    } while (
      column
        .getAnimations({ subtree: true })
        .some(
          (animation) =>
            animation.effect.getComputedTiming().iterations !== Infinity,
        ) &&
      performance.now() - start < 3000
    );
    return {
      rounded: frames.findLast((frame) => frame.ends !== null)?.ends ?? null,
      gaps: [...new Set(frames.flatMap((frame) => frame.gaps))],
      square: !frames.some((frame) => frame.middle.some(Boolean)),
    };
  }, group);
