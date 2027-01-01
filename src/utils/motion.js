const DURATION = 300;
const FADE_OUT = 100;
const FADE_AWAY = 200;
const timing = { duration: DURATION, easing: "cubic-bezier(0.4, 0, 0.2, 1)" };
const MOVING = ".card-wrapper, .group-title";
const PAGE = "#app > *";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const joined = (card) =>
  Boolean(card?.closest(".layout-vertical")) &&
  !parseFloat(getComputedStyle(card).marginBottom);

const fadingOut = new WeakMap();

const scrolling = () =>
  [...document.querySelectorAll(PAGE)].filter(
    (el) => getComputedStyle(el).position !== "fixed",
  );

function box(el) {
  if (!el.getClientRects().length) {
    return null;
  }
  const { left, top } = el.getBoundingClientRect();
  const { e, f } = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return { left: left - e + scrollX, top: top - f + scrollY };
}

function slide(el, x, y) {
  if (Math.abs(x) >= 0.5 || Math.abs(y) >= 0.5) {
    el.animate(
      [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
      { ...timing, composite: "add" },
    );
  }
}

const scripted = (animation) =>
  !("animationName" in animation || "transitionProperty" in animation);

const stop = (el, property) =>
  el
    .getAnimations()
    .filter(
      (animation) =>
        scripted(animation) &&
        animation.effect.getKeyframes().some((frame) => property in frame),
    )
    .forEach((animation) => animation.cancel());

function glide(el, from, to) {
  if (!to) {
    stop(el, "transform");
  } else if (from) {
    slide(el, from.left - to.left, from.top - to.top);
  }
}

const finished = (animations) =>
  Promise.allSettled(animations.map((animation) => animation.finished));

const gliding = (elements) =>
  elements
    .flatMap((el) => el.getAnimations())
    .filter(
      (animation) =>
        scripted(animation) &&
        animation.playState === "running" &&
        animation.effect.getKeyframes().some((frame) => "transform" in frame),
    );

export function cancelFadeOut(el) {
  fadingOut.get(el)?.cancel();
  fadingOut.delete(el);
}

export function fade(el) {
  const out = fadingOut.get(el);
  if (out?.playState === "running") {
    fadingOut.delete(el);
    out.reverse();
    return;
  }
  cancelFadeOut(el);
  if (!reduced()) {
    el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }], timing);
  }
}

export function fadeOut(el) {
  if (reduced()) {
    return Promise.resolve();
  }
  const animation = el.animate(
    [{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }],
    { ...timing, duration: FADE_AWAY, fill: "forwards" },
  );
  fadingOut.set(el, animation);
  return animation.finished.then(
    () => {},
    () => {},
  );
}

const folding = new WeakMap();
const SHUT = { height: 0, boxShadow: "none" };

function resize(elements, opening) {
  const now = elements.map((el) =>
    folding.has(el)
      ? {
          height: el.getBoundingClientRect().height,
          boxShadow: getComputedStyle(el).boxShadow,
        }
      : null,
  );
  release(elements);
  elements.forEach((el) => (el.style.overflow = "hidden"));
  const full = elements.map((el) => ({
    height: el.offsetHeight,
    boxShadow: getComputedStyle(el.querySelector(".card")).boxShadow,
  }));
  elements.forEach((el) => (el.style.overflow = ""));
  const options = { ...timing, fill: opening ? "none" : "forwards" };
  return elements.flatMap((el, index) => {
    const from = now[index] ?? (opening ? SHUT : full[index]);
    const to = opening ? full[index] : SHUT;
    const play = (part, frame) =>
      part.animate([frame(from), frame(to)], options);
    const animations = [
      play(el, ({ height, boxShadow }) => ({
        height: `${height}px`,
        boxShadow,
        isolation: "isolate",
      })),
      play(el.querySelector(".card-wrapper"), ({ height }) => {
        const beside = 0.2 * (height / full[index].height || 0);
        return {
          height: "100%",
          overflow: "hidden",
          paddingInlineEnd: `${beside}rem`,
          marginInlineEnd: `${-beside}rem`,
        };
      }),
      play(el.querySelector(".card"), () => ({ boxShadow: "none" })),
    ];
    folding.set(el, animations);
    return animations;
  });
}

export function midway() {
  return reduced()
    ? Promise.resolve()
    : new Promise((resolve) => setTimeout(resolve, DURATION / 2));
}

export function release(elements) {
  elements.forEach((el) => {
    folding.get(el)?.forEach((animation) => animation.cancel());
    folding.delete(el);
  });
}

export async function shut(elements) {
  if (!reduced()) {
    await finished(resize(elements, false));
  }
}

export async function open(elements) {
  if (!reduced()) {
    await finished(resize(elements, true));
  }
}

export function reveal(el, height, below) {
  if (!reduced()) {
    el.animate(
      [{ clipPath: `inset(0 0 ${height}px 0)` }, { clipPath: "inset(0)" }],
      timing,
    );
    document
      .querySelectorAll(below)
      .forEach((other) => slide(other, 0, -height));
  }
}

export function halt(el, below) {
  stop(el, "clipPath");
  document.querySelectorAll(below).forEach((other) => stop(other, "transform"));
}

export async function conceal(el, height, below, change) {
  if (reduced()) {
    return change();
  }
  const end = Math.max(
    0,
    document.documentElement.scrollHeight - height - innerHeight,
  );
  const drop = Math.max(0, scrollY - end);
  const lower = [...document.querySelectorAll(below)];
  const others = drop ? [...new Set([...scrolling(), ...lower])] : lower;
  const clip = getComputedStyle(el).clipPath;
  const shifts = others.map((other) => getComputedStyle(other).transform);
  const moves = others.map((other) =>
    lower.includes(other) ? drop - height : drop,
  );
  stop(el, "clipPath");
  others.forEach((other) => stop(other, "transform"));
  const held = { ...timing, fill: "forwards" };
  const animations = [
    el.animate(
      [
        { clipPath: clip === "none" ? "inset(0)" : clip },
        { clipPath: `inset(0 0 ${height}px 0)` },
      ],
      held,
    ),
    ...others.map((other, index) =>
      other.animate(
        [
          { transform: shifts[index] },
          { transform: `translateY(${moves[index]}px)` },
        ],
        held,
      ),
    ),
  ];
  await finished(animations);
  const top = scrollY;
  try {
    await change();
  } finally {
    animations.forEach((animation) => animation.cancel());
  }
  const missed = scrollY - top + drop;
  scrolling().forEach((other) => slide(other, 0, missed));
}

export async function swap(targets, change) {
  if (reduced()) {
    return change();
  }
  const opacity = (el) => getComputedStyle(el).opacity;
  const out = { ...timing, duration: FADE_OUT, fill: "forwards" };
  const back = { ...timing, duration: DURATION - FADE_OUT };
  const fading = targets.map((el) =>
    el.animate([{ opacity: opacity(el) }, { opacity: 0 }], out),
  );
  await finished(fading);
  try {
    await change();
  } finally {
    targets.forEach((el) => {
      el.querySelectorAll(MOVING).forEach((inner) => stop(inner, "transform"));
      el.animate([{ opacity: opacity(el), offset: 0 }], back);
    });
    fading.forEach((animation) => animation.cancel());
  }
}

export async function rearrange(change) {
  if (reduced()) {
    return change();
  }
  const moving = [...document.querySelectorAll(MOVING)];
  const before = moving.map(box);
  const top = scrollY;
  await change();
  const clamped = scrollY - top;
  const after = moving.map(box);
  const page = scrolling();
  const from = moving.map((el, index) => {
    if (before[index] || !after[index]) {
      return before[index];
    }
    let group = el.parentElement;
    while (group && !group.querySelector(":scope > .group-title")) {
      group = group.parentElement;
    }
    const lead = moving.indexOf(group?.querySelector(":scope > .group-title"));
    return before[lead] && after[lead]
      ? {
          left: after[index].left + before[lead].left - after[lead].left,
          top: after[index].top + before[lead].top - after[lead].top,
        }
      : null;
  });
  moving.forEach((el, index) => glide(el, from[index], after[index]));
  page.forEach((el) => slide(el, 0, clamped));
  let running = gliding(moving);
  while (running.length) {
    await finished(running);
    running = gliding(moving);
  }
}
