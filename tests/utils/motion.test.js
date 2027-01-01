import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelFadeOut,
  conceal,
  fade,
  fadeOut,
  halt,
  midway,
  open,
  rearrange,
  release,
  reveal,
  shut,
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
    await shut([page]);
    await open([page]);
    await midway();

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

  it("fades out from where it is, holding until it fades back in", async () => {
    reduceMotion(false);
    const page = document.getElementById("page");

    await fadeOut(page);
    fade(page);

    const [out, back] = Element.prototype.animate.mock.results.map(
      (result) => result.value,
    );
    expect(out.keyframes).toEqual([
      { opacity: expect.anything() },
      { opacity: 0 },
    ]);
    expect(out.options).toMatchObject({ fill: "forwards" });
    expect(back.keyframes).toEqual([
      { opacity: 0 },
      { opacity: 0, offset: 0.4 },
    ]);
    expect(steps).toEqual(["animate page", "cancel page", "animate page"]);
  });

  it("lets go of a fade-out once it's no longer needed", async () => {
    reduceMotion(false);
    const page = document.getElementById("page");

    await fadeOut(page);
    cancelFadeOut(page);
    cancelFadeOut(page);

    expect(steps).toEqual(["animate page", "cancel page"]);
  });

  it("fades back in by turning a running fade-out around", () => {
    reduceMotion(false);
    const page = document.getElementById("page");
    const reverse = vi.fn();
    Element.prototype.animate = vi.fn(() => ({
      playState: "running",
      finished: new Promise(() => {}),
      reverse,
    }));

    fadeOut(page);
    fade(page);

    expect(Element.prototype.animate).toHaveBeenCalledOnce();
    expect(reverse).toHaveBeenCalledOnce();
  });

  it("settles once every glide on what moved has landed, later ones too", async () => {
    reduceMotion(false);
    document.getElementById("page").innerHTML =
      '<div id="card" class="card-wrapper"></div>';
    const card = document.getElementById("card");
    card.getClientRects = () => [{}];
    card.getBoundingClientRect = () => ({ left: 0, top: 0 });
    const glide = () => {
      const animation = {
        playState: "running",
        effect: { getKeyframes: () => [{ transform: "none" }] },
      };
      animation.finished = new Promise((resolve) => (animation.land = resolve));
      return animation;
    };
    const first = glide();
    const later = glide();
    let gliding = [first];
    card.getAnimations = () => gliding;
    let settled = false;

    const rearranging = rearrange(() => {}).then(() => (settled = true));
    await new Promise((resolve) => setTimeout(resolve));
    gliding = [later];
    first.land();
    await new Promise((resolve) => setTimeout(resolve));
    expect(settled).toBe(false);

    gliding = [];
    later.land();
    await rearranging;
    expect(settled).toBe(true);
  });

  it("settles without waiting on the page's own CSS animations", async () => {
    reduceMotion(false);
    document.getElementById("page").innerHTML =
      '<div id="card" class="card-wrapper"></div>';
    const card = document.getElementById("card");
    card.getClientRects = () => [{}];
    card.getBoundingClientRect = () => ({ left: 0, top: 0 });
    card.getAnimations = () => [
      {
        animationName: "spin",
        playState: "running",
        effect: { getKeyframes: () => [{ transform: "none" }] },
        finished: new Promise(() => {}),
      },
    ];

    await rearrange(() => {});
  });

  describe("folding a card", () => {
    const shadow = "rgba(0, 0, 0, 0.4) 0px 2px 15px";
    const card = (height, boxShadow) => ({
      height,
      boxShadow,
      isolation: "isolate",
    });
    let page;

    beforeEach(() => {
      reduceMotion(false);
      page = document.getElementById("page");
      page.innerHTML = `<div id="wrapper" class="card-wrapper"><div id="card" class="card" style="box-shadow: ${shadow}"></div></div>`;
      Object.defineProperty(page, "offsetHeight", { value: 85 });
    });

    const keyframes = () =>
      Element.prototype.animate.mock.results.map(
        ({ value }) => value.keyframes,
      );

    it("shuts from its full height, shadow and tag included, and holds there until let go", async () => {
      await shut([page]);

      expect(keyframes()).toEqual([
        [card("85px", shadow), card("0px", "none")],
        [
          {
            height: "100%",
            overflow: "hidden",
            paddingInlineEnd: "0.2rem",
            marginInlineEnd: "-0.2rem",
          },
          {
            height: "100%",
            overflow: "hidden",
            paddingInlineEnd: "0rem",
            marginInlineEnd: "0rem",
          },
        ],
        [{ boxShadow: "none" }, { boxShadow: "none" }],
      ]);
      const [fold] = Element.prototype.animate.mock.results;
      expect(fold.value.options).toMatchObject({ fill: "forwards" });
      expect(page.style.overflow).toBe("");

      release([page]);
      release([page]);
      expect(steps).toEqual([
        "animate page",
        "animate wrapper",
        "animate card",
        "cancel page",
        "cancel wrapper",
        "cancel card",
      ]);
    });

    it("opens from where a fold left it, to its full height", async () => {
      page.getBoundingClientRect = () => ({ height: 30 });

      await open([page]);
      page.style.boxShadow = "rgba(0, 0, 0, 0.1) 0px 1px 5px";
      shut([page]);
      await open([page]);

      const folds = keyframes().filter((frames) => "isolation" in frames[0]);
      expect(folds).toEqual([
        [card("0px", "none"), card("85px", shadow)],
        [card("30px", "rgba(0, 0, 0, 0.1) 0px 1px 5px"), card("0px", "none")],
        [card("30px", "rgba(0, 0, 0, 0.1) 0px 1px 5px"), card("85px", shadow)],
      ]);
      const [first] = Element.prototype.animate.mock.results;
      expect(first.value.options).toMatchObject({ fill: "none" });
      expect(steps.filter((step) => step.endsWith("page"))).toEqual([
        "animate page",
        "cancel page",
        "animate page",
        "cancel page",
        "animate page",
      ]);
    });
  });

  it("waits half a fold midway", async () => {
    reduceMotion(false);
    vi.useFakeTimers();
    let done = false;
    midway().then(() => (done = true));

    await vi.advanceTimersByTimeAsync(149);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    vi.useRealTimers();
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
