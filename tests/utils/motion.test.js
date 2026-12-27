import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  conceal,
  fade,
  halt,
  rearrange,
  reveal,
  swap,
} from "@/utils/motion.js";

let steps;

const reduceMotion = (reduce) =>
  vi.stubGlobal("matchMedia", () => ({ matches: reduce }));

beforeEach(() => {
  steps = [];
  vi.stubGlobal(
    "DOMMatrixReadOnly",
    class {
      e = 0;
      f = 0;
    },
  );
  Element.prototype.animate = vi.fn(function (keyframes, options) {
    steps.push(`animate ${this.id}`);
    return {
      keyframes,
      options,
      finished: Promise.resolve(),
      cancel: () => steps.push(`cancel ${this.id}`),
    };
  });
  Element.prototype.getAnimations = () => [];
  document.body.innerHTML = '<div id="app"><div id="page"></div></div>';
});

afterEach(() => {
  delete Element.prototype.animate;
  delete Element.prototype.getAnimations;
});

const change = () => steps.push("change");

const running = (el, ...properties) => {
  el.getAnimations = () =>
    properties.map((property) => ({
      effect: { getKeyframes: () => [{ [property]: "none" }] },
      cancel: () => steps.push(`stop ${property}`),
    }));
};

describe("motion", () => {
  it("changes at once, without animating, when motion is reduced", async () => {
    reduceMotion(true);
    const page = document.getElementById("page");

    await rearrange(change);
    await swap([page], change);
    await conceal(page, 100, "#page", change);
    fade(page);
    reveal(page, 100, "#page");

    expect(steps).toEqual(["change", "change", "change"]);
  });

  it("swaps after fading out, then fades back in to its own opacity", async () => {
    reduceMotion(false);
    const page = document.getElementById("page");

    await swap([page], change);

    expect(steps).toEqual([
      "animate page",
      "change",
      "animate page",
      "cancel page",
    ]);
    const [, back] = Element.prototype.animate.mock.calls;
    expect(back[0]).toEqual([{ opacity: expect.anything(), offset: 0 }]);
  });

  it("settles what moves inside before fading back in", async () => {
    reduceMotion(false);
    const page = document.getElementById("page");
    page.innerHTML = '<div id="card" class="card-wrapper"></div>';
    running(document.getElementById("card"), "transform");

    await swap([page], change);

    expect(steps).toEqual([
      "animate page",
      "change",
      "stop transform",
      "animate page",
      "cancel page",
    ]);
  });

  it("conceals from where things are, leaving other animations alone", async () => {
    reduceMotion(false);
    const page = document.getElementById("page");
    running(page, "opacity", "transform", "clipPath");

    await conceal(page, 100, "#page", change);

    expect(steps).toEqual([
      "stop clipPath",
      "stop transform",
      "animate page",
      "animate page",
      "change",
      "cancel page",
      "cancel page",
    ]);
  });

  it("halts the drawer at once, leaving other animations alone", () => {
    const page = document.getElementById("page");
    running(page, "opacity", "transform", "clipPath");

    halt(page, "#page");

    expect(steps).toEqual(["stop clipPath", "stop transform"]);
  });

  it("leaves the page's own CSS animations and transitions running", () => {
    const page = document.getElementById("page");
    const css = (kind) => ({
      [kind]: "spin",
      effect: { getKeyframes: () => [{ transform: "none" }] },
      cancel: () => steps.push(`stop ${kind}`),
    });
    page.getAnimations = () => [
      css("animationName"),
      css("transitionProperty"),
    ];

    halt(page, "#page");

    expect(steps).toEqual([]);
  });

  it("conceals before changing, and lets go even when the change fails", async () => {
    reduceMotion(false);
    const page = document.getElementById("page");
    const failing = () => {
      steps.push("change");
      throw new Error("broken");
    };

    await expect(conceal(page, 100, "#page", failing)).rejects.toThrow(
      "broken",
    );

    expect(steps).toEqual([
      "animate page",
      "animate page",
      "change",
      "cancel page",
      "cancel page",
    ]);
  });

  it("conceals in step with the scroll the page loses, even when scrolled meanwhile", async () => {
    reduceMotion(false);
    document.body.innerHTML =
      '<div id="app"><div id="head"></div><div id="page"></div></div>';
    const head = document.getElementById("head");
    vi.stubGlobal("scrollY", 300);
    vi.stubGlobal("innerHeight", 700);
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(1050);

    const concealing = conceal(head, 100, "#page", () =>
      vi.stubGlobal("scrollY", 240),
    );
    vi.stubGlobal("scrollY", 280);
    await concealing;

    expect(
      Element.prototype.animate.mock.calls.map(([keyframes]) => keyframes),
    ).toEqual([
      [expect.anything(), { clipPath: "inset(0 0 100px 0)" }],
      [expect.anything(), { transform: "translateY(50px)" }],
      [expect.anything(), { transform: "translateY(-50px)" }],
      [{ transform: "translate(0px, 10px)" }, { transform: "none" }],
      [{ transform: "translate(0px, 10px)" }, { transform: "none" }],
    ]);
  });

  it("glides what moved from where it was", async () => {
    reduceMotion(false);
    document.getElementById("page").innerHTML =
      '<div id="card" class="card-wrapper"></div>';
    const card = document.getElementById("card");
    card.getClientRects = () => [{}];
    card.getBoundingClientRect = () => ({ left: 10, top: 300 });

    await rearrange(() => {
      card.getBoundingClientRect = () => ({ left: 40, top: 100 });
    });

    const [glide] = Element.prototype.animate.mock.results.map(
      (result) => result.value,
    );
    expect(glide.keyframes).toEqual([
      { transform: "translate(-30px, 200px)" },
      { transform: "none" },
    ]);
    expect(glide.options).toMatchObject({ composite: "add" });
  });

  it("glides a card that appears along with its group's title", async () => {
    reduceMotion(false);
    document.getElementById("page").innerHTML =
      '<div><h2 id="title" class="group-title"></h2><div><div id="card" class="card-wrapper"></div></div></div>';
    const title = document.getElementById("title");
    const card = document.getElementById("card");
    let changed = false;
    title.getClientRects = () => [{}];
    title.getBoundingClientRect = () => ({ left: changed ? 0 : 300, top: 0 });
    card.getClientRects = () => (changed ? [{}] : []);
    card.getBoundingClientRect = () => ({ left: 0, top: 50 });

    await rearrange(() => (changed = true));

    expect(
      Element.prototype.animate.mock.results.map(
        ({ value }) => value.keyframes[0],
      ),
    ).toEqual([
      { transform: "translate(300px, 0px)" },
      { transform: "translate(300px, 0px)" },
    ]);
    expect(steps).toEqual(["animate title", "animate card"]);
  });
});
