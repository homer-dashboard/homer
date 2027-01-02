import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DOMWrapper,
  flushPromises,
  mount,
  shallowMount,
} from "@vue/test-utils";
import ServiceGroup from "@/components/ServiceGroup.vue";
import Service from "@/components/Service.vue";
import GroupHeader from "@/components/GroupHeader.vue";
import Generic from "@/components/services/Generic.vue";
import {
  fade,
  fadeOut,
  midway,
  open,
  rearrange,
  release,
  shut,
} from "@/utils/motion.js";

vi.mock("@/components/services/Gatus.vue", () => new Promise(() => {}));

vi.mock("@/components/services/Linkding.vue", async () => {
  const { h } = await import("vue");
  return {
    __esModule: true,
    default: {
      render: () => [h("div", "Bookmark one"), h("div", "Bookmark two")],
    },
  };
});

vi.mock("@/utils/motion.js", async (importOriginal) => ({
  cancelFadeOut: vi.fn(),
  fade: vi.fn(),
  fadeOut: vi.fn(() => Promise.resolve()),
  joined: (await importOriginal()).joined,
  midway: vi.fn(() => Promise.resolve()),
  open: vi.fn(() => Promise.resolve()),
  rearrange: vi.fn((change) => change()),
  release: vi.fn(),
  shut: vi.fn(() => Promise.resolve()),
}));

const group = {
  name: "Apps",
  items: [{ name: "Wiki" }, { name: "Jira", class: "is-work" }],
};

const mountGroup = (props) =>
  shallowMount(ServiceGroup, {
    props: { group, columns: "3", groupIndex: 0, isVertical: true, ...props },
  });

const cards = (wrapper) => wrapper.findAllComponents(Service);

beforeEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  fade.mockReset();
  fadeOut.mockReset();
  fadeOut.mockImplementation(() => Promise.resolve());
  rearrange.mockReset();
  rearrange.mockImplementation((change) => change());
  for (const helper of [midway, open, shut]) {
    helper.mockReset();
    helper.mockImplementation(() => Promise.resolve());
  }
  release.mockReset();
});

describe("ServiceGroup", () => {
  it("hides the services a search leaves out, without rebuilding them", async () => {
    const wrapper = mountGroup();
    const before = cards(wrapper).map((card) => card.vm);

    await wrapper.setProps({ filter: "jira" });

    expect(cards(wrapper).map((card) => card.props("shown"))).toEqual([
      false,
      true,
    ]);
    expect(cards(wrapper).map((card) => card.vm)).toEqual(before);
    expect(wrapper.classes()).not.toContain("is-hidden");
  });

  it("hides itself when none of its services match", async () => {
    const wrapper = mountGroup({ filter: "zzz" });

    expect(wrapper.classes()).toContain("is-hidden");
  });

  it("makes room for a title in the columns layout only", async () => {
    const wrapper = mountGroup({ titleSpace: true });
    expect(wrapper.classes()).toContain("has-title-space");

    await wrapper.setProps({ isVertical: false });
    expect(wrapper.classes()).toEqual(["is-contents"]);
  });

  it("keeps its services when the layout changes", async () => {
    const wrapper = mountGroup();
    const before = cards(wrapper).map((card) => card.vm);

    await wrapper.setProps({ isVertical: false });

    expect(cards(wrapper).map((card) => card.vm)).toEqual(before);
    expect(wrapper.classes()).toEqual(["is-contents"]);
    expect(wrapper.findComponent(GroupHeader).classes()).toEqual([
      "column",
      "is-full",
      "group-title",
    ]);
    expect(cards(wrapper).map((card) => card.classes())).toEqual([
      ["column", "is-4"],
      ["column", "is-4", "is-work"],
    ]);

    await wrapper.setProps({ isVertical: true });

    expect(wrapper.classes()).toEqual(["column", "is-4"]);
    expect(cards(wrapper).map((card) => card.classes())).toEqual([
      [],
      ["is-work"],
    ]);
  });
});

describe("ServiceGroup collapsing", () => {
  const KEY = "collapsed:default:Monitoring";

  const items = () => [
    { name: "Healthchecks", pinned: true },
    { name: "NetAlertX" },
    { name: "Traefik" },
  ];

  const groupProps = (props) => ({
    group: { name: "Monitoring", items: items() },
    columns: 3,
    groupIndex: 0,
    isVertical: true,
    ...props,
  });

  const mountMonitoring = (props) =>
    shallowMount(ServiceGroup, { props: groupProps(props) });

  const mountWithCards = (props) => {
    const page = document.createElement("div");
    page.className =
      props?.isVertical === false ? "layout-horizontal" : "layout-vertical";
    document.body.append(page);
    return mount(ServiceGroup, {
      props: groupProps(props),
      global: { components: { Generic } },
      attachTo: page,
    });
  };

  const header = (wrapper) => wrapper.findComponent(GroupHeader).props();

  const roots = (wrapper) =>
    wrapper.findAllComponents(Generic).map(({ vm }) => vm.$refs.root);

  const contents = (wrapper) =>
    roots(wrapper).map((root) => root.querySelector(".card-content"));

  const ending = (wrapper) =>
    roots(wrapper).map((root) => root.classList.contains("is-ending"));

  const drawApart = (wrapper) =>
    wrapper
      .findAll(".card")
      .forEach(({ element }) => (element.style.marginBottom = "12px"));

  const later = () => {
    let resolve;
    const promise = new Promise((done) => (resolve = done));
    return { promise, resolve };
  };

  const shown = (wrapper) =>
    roots(wrapper).map((root) => !root.classList.contains("is-hidden"));

  const summary = (wrapper) =>
    roots(wrapper).map((root) => {
      const card = new DOMWrapper(root);
      return {
        name: card.get(".title").text(),
        shown: !root.classList.contains("is-hidden"),
        pinned: card.find(".card-pin").exists(),
      };
    });

  it.each([
    ["without collapsed", {}, false],
    ["with collapsed: false", { collapsed: false }, true],
    ["with collapsed: true", { collapsed: true }, true],
  ])("is collapsible %s -> %s", (_, props, collapsible) => {
    expect(mountMonitoring(props).vm.collapsible).toBe(collapsible);
  });

  it("saves the chevron's choice only while it differs from the config", async () => {
    const wrapper = mountMonitoring({ collapsed: false });

    await wrapper.findComponent(GroupHeader).vm.$emit("toggle");
    expect(header(wrapper).folded).toBe(true);
    expect(localStorage.getItem(KEY)).toBe("true");

    await wrapper.findComponent(GroupHeader).vm.$emit("toggle");
    expect(header(wrapper).folded).toBe(false);
    expect(localStorage.getItem(KEY)).toBe(null);
  });

  it("reads the saved choice of its own page", () => {
    localStorage.setItem("collapsed:media:Monitoring", "true");

    expect(mountMonitoring({ collapsed: false }).vm.folded).toBe(false);
    expect(mountMonitoring({ collapsed: false, page: "media" }).vm.folded).toBe(
      true,
    );
  });

  it("ignores a saved choice once the group isn't collapsible", () => {
    localStorage.setItem(KEY, "true");

    expect(mountMonitoring().vm.folded).toBe(false);
  });

  it("counts the failing cards it hides, but not the pinned ones", async () => {
    const wrapper = mountMonitoring({ collapsed: true });
    const [pinned, hidden] = wrapper.props("group").items;

    wrapper.vm.reportError(pinned, true);
    wrapper.vm.reportError(hidden, true);
    await flushPromises();
    expect(header(wrapper).errors).toBe(1);

    await wrapper.setProps({ collapsed: false });
    expect(header(wrapper).errors).toBe(0);

    await wrapper.setProps({ collapsed: true });
    wrapper.vm.reportError(hidden, false);
    await flushPromises();
    expect(header(wrapper).errors).toBe(0);
  });

  it("starts with its cards hidden, pinning the ones that stay", () => {
    const wrapper = mountWithCards({ collapsed: true });

    expect(summary(wrapper)).toEqual([
      { name: "Healthchecks", shown: true, pinned: true },
      { name: "NetAlertX", shown: false, pinned: false },
      { name: "Traefik", shown: false, pinned: false },
    ]);
    expect(fade).not.toHaveBeenCalled();
    expect(fadeOut).not.toHaveBeenCalled();
  });

  it("folds its cards in place in the columns layout, rounding the pinned ones halfway", async () => {
    const shutting = later();
    const half = later();
    shut.mockImplementation(() => shutting.promise);
    midway.mockImplementation(() => half.promise);
    const wrapper = mountWithCards({ collapsed: false });
    const [, ...hiding] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    expect(shown(wrapper)).toEqual([true, true, true]);
    expect(shut).toHaveBeenCalledExactlyOnceWith(hiding);
    expect(fadeOut.mock.calls).toEqual(
      contents(wrapper)
        .slice(1)
        .map((content) => [content]),
    );
    expect(ending(wrapper)).toEqual([false, false, false]);

    half.resolve();
    await flushPromises();
    expect(ending(wrapper)).toEqual([false, true, true]);
    expect(shown(wrapper)).toEqual([true, true, true]);

    shutting.resolve();
    await flushPromises();
    expect(shown(wrapper)).toEqual([true, false, false]);
    expect(ending(wrapper)).toEqual([false, false, false]);
    expect(release).toHaveBeenCalledExactlyOnceWith(hiding);
    expect(rearrange).not.toHaveBeenCalled();
  });

  it("finishes a fold in the layout it started in", async () => {
    const shutting = later();
    shut.mockImplementation(() => shutting.promise);
    const wrapper = mountWithCards({ collapsed: false });
    const [, ...hiding] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    await wrapper.setProps({ isVertical: false });
    shutting.resolve();
    await flushPromises();

    expect(shown(wrapper)).toEqual([true, false, false]);
    expect(release).toHaveBeenCalledExactlyOnceWith(hiding);
    expect(rearrange).not.toHaveBeenCalled();
  });

  it("folds only the cards that aren't pinned, whatever loads first", async () => {
    const wrapper = mountWithCards({
      collapsed: false,
      group: {
        name: "Monitoring",
        items: [
          { name: "Gatus", type: "Gatus" },
          { name: "NetAlertX" },
          { name: "Traefik", pinned: true },
        ],
      },
    });
    const netalertx = roots(wrapper).find((root) =>
      root.textContent.includes("NetAlertX"),
    );

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();

    expect(shut.mock.calls[0][0]).toContain(netalertx);
    expect(shut.mock.calls[0][0]).not.toContain(
      roots(wrapper).find((root) => root.textContent.includes("Traefik")),
    );
  });

  it("folds every card a service renders, when it renders several", async () => {
    const wrapper = mountWithCards({
      collapsed: false,
      group: {
        name: "Reading",
        items: [{ name: "Linkding", type: "Linkding" }, { name: "NetAlertX" }],
      },
    });
    await flushPromises();

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();

    expect(
      shut.mock.calls[0][0].map((element) => element.textContent.trim()).sort(),
    ).toEqual(["Bookmark one", "Bookmark two", "NetAlertX"]);
  });

  it("unfolds its cards in place in the columns layout, fading their content in", async () => {
    const wrapper = mountWithCards({ collapsed: true });
    const [, ...hidden] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    expect(summary(wrapper)).toEqual([
      { name: "Healthchecks", shown: true, pinned: false },
      { name: "NetAlertX", shown: true, pinned: false },
      { name: "Traefik", shown: true, pinned: false },
    ]);
    expect(open).toHaveBeenCalledExactlyOnceWith(hidden);
    expect(fade.mock.calls).toEqual(
      contents(wrapper)
        .slice(1)
        .map((content) => [content]),
    );
    expect(rearrange).not.toHaveBeenCalled();
  });

  it("fades its cards out, then moves the others in the list layout", async () => {
    const fading = [];
    fadeOut.mockImplementation(
      () => new Promise((resolve) => fading.push(resolve)),
    );
    const wrapper = mountWithCards({ collapsed: false, isVertical: false });
    const [, ...hiding] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    expect(fadeOut.mock.calls).toEqual(hiding.map((card) => [card]));
    expect(rearrange).not.toHaveBeenCalled();
    expect(shown(wrapper)).toEqual([true, true, true]);

    fading.forEach((resolve) => resolve());
    await flushPromises();
    expect(rearrange).toHaveBeenCalledOnce();
    expect(shown(wrapper)).toEqual([true, false, false]);
    expect(shut).not.toHaveBeenCalled();
    expect(midway).not.toHaveBeenCalled();
  });

  it("moves the others, then fades its cards in, in the list layout", async () => {
    const wrapper = mountWithCards({ collapsed: true, isVertical: false });
    const [, ...hidden] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    expect(shown(wrapper)).toEqual([true, true, true]);
    expect(rearrange).toHaveBeenCalledOnce();
    expect(fade.mock.calls).toEqual(hidden.map((card) => [card]));
    expect(open).not.toHaveBeenCalled();
  });

  it("fades its cards out, then moves the others, when the theme draws the columns' cards apart", async () => {
    const fading = [];
    fadeOut.mockImplementation(
      () => new Promise((resolve) => fading.push(resolve)),
    );
    const wrapper = mountWithCards({ collapsed: false });
    drawApart(wrapper);
    const [, ...hiding] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    expect(fadeOut.mock.calls).toEqual(hiding.map((card) => [card]));
    expect(rearrange).not.toHaveBeenCalled();

    fading.forEach((resolve) => resolve());
    await flushPromises();
    expect(rearrange).toHaveBeenCalledOnce();
    expect(shown(wrapper)).toEqual([true, false, false]);
    expect(ending(wrapper)).toEqual([false, false, false]);
    expect(shut).not.toHaveBeenCalled();
    expect(midway).not.toHaveBeenCalled();
  });

  it("moves the others, then fades its cards in, when the theme draws the columns' cards apart", async () => {
    const wrapper = mountWithCards({ collapsed: true });
    drawApart(wrapper);
    const [, ...hidden] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    expect(shown(wrapper)).toEqual([true, true, true]);
    expect(rearrange).toHaveBeenCalledOnce();
    expect(fade.mock.calls).toEqual(hidden.map((card) => [card]));
    expect(open).not.toHaveBeenCalled();
  });

  it("stays expanded when expanded again mid-fold, fading back in", async () => {
    const shutting = later();
    shut.mockImplementation(() => shutting.promise);
    const wrapper = mountWithCards({ collapsed: false });
    const [, ...hiding] = roots(wrapper);

    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    await wrapper.get(".group-toggle").trigger("click");
    await flushPromises();
    shutting.resolve();
    await flushPromises();

    expect(shown(wrapper)).toEqual([true, true, true]);
    expect(ending(wrapper)).toEqual([false, false, false]);
    expect(open).toHaveBeenCalledExactlyOnceWith(hiding);
    expect(fade.mock.calls).toEqual(
      contents(wrapper)
        .slice(1)
        .map((content) => [content]),
    );
    expect(release).not.toHaveBeenCalled();
  });

  it("unfolds for a search and folds back when it clears, at once", async () => {
    const wrapper = mountWithCards({ collapsed: true });

    await wrapper.setProps({ collapsed: null, filter: "netalertx" });
    expect(shown(wrapper)).toEqual([false, true, false]);
    expect(wrapper.find(".group-toggle").exists()).toBe(false);

    await wrapper.setProps({ collapsed: true, filter: "" });
    expect(shown(wrapper)).toEqual([true, false, false]);
    expect(fadeOut).not.toHaveBeenCalled();
    expect(shut).not.toHaveBeenCalled();
    expect(rearrange).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
  });

  it.each([
    [
      "a search",
      (wrapper) => wrapper.setProps({ collapsed: null, filter: "traefik" }),
      { collapsed: false, filter: "" },
    ],
    [
      "a second click",
      (wrapper) => wrapper.findComponent(GroupHeader).vm.$emit("toggle"),
      { collapsed: true },
    ],
  ])(
    "only animates what a click asked for, after a click lands with %s",
    async (_, land, later) => {
      const wrapper = mountMonitoring({ collapsed: false });

      wrapper.findComponent(GroupHeader).vm.$emit("toggle");
      land(wrapper);
      await flushPromises();
      await wrapper.setProps(later);
      await flushPromises();

      expect(shut).not.toHaveBeenCalled();
      expect(rearrange).not.toHaveBeenCalled();
      expect(release).toHaveBeenCalled();
    },
  );

  it("counts a card that fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = mountWithCards({
      collapsed: true,
      group: { name: "Monitoring", items: [{ name: "Old", type: "Missing" }] },
    });

    await vi.waitFor(() => expect(header(wrapper).errors).toBe(1));
  });
});
