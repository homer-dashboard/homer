import { beforeEach, describe, expect, it, vi } from "vitest";
import { shallowMount } from "@vue/test-utils";
import ServiceGroups from "@/components/ServiceGroups.vue";
import ServiceGroup from "@/components/ServiceGroup.vue";

const group = (name, count) => ({
  ...(name && { name }),
  items: Array.from({ length: count }, (_, index) => ({
    name: `${name || "Card"} ${index}`,
  })),
});

const mountGroups = (props, slots) =>
  shallowMount(ServiceGroups, {
    props: { columns: "3", vertical: true, ...props },
    slots,
    global: { stubs: { teleport: false } },
    attachTo: document.body,
  });

const groups = (wrapper) => wrapper.findAllComponents(ServiceGroup);

let screen;

beforeEach(() => {
  screen = { matches: true };
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query) => (query.startsWith("screen") ? screen : { matches: true })),
  );
});

describe("ServiceGroups", () => {
  it("renders a group for each one configured, after what it's given", () => {
    const wrapper = mountGroups(
      { services: [group("Apps", 1), group("Ops", 2)] },
      { default: '<h2 class="search-title">jira</h2>' },
    );

    expect(groups(wrapper).map((item) => item.props("group").name)).toEqual([
      "Apps",
      "Ops",
    ]);
    expect(wrapper.element.firstElementChild.className).toBe("search-title");
    expect(wrapper.classes()).toEqual([
      "columns",
      "is-multiline",
      "layout-vertical",
    ]);
  });

  it.each([undefined, null])("renders no group with services: %s", (value) => {
    const wrapper = mountGroups({ services: value });

    expect(groups(wrapper)).toHaveLength(0);
  });
});

describe("packing", () => {
  const services = [
    group("Media", 5),
    group("Monitoring", 1),
    group("Network", 1),
    group("Home", 1),
  ];
  const PACKED = [["Media"], ["Monitoring", "Home"], ["Network"]];

  const mountPacked = (props) =>
    mountGroups({ packedColumns: true, services, ...props });

  const stacks = (wrapper) => {
    const label = (element) => {
      const { name, items } = groups(wrapper)
        .find((item) => item.element === element)
        .props("group");
      return name ?? items[0].name;
    };
    return wrapper
      .findAll(".group-stack")
      .map((stack) => [...stack.element.children].map(label));
  };

  const columns = (wrapper) =>
    groups(wrapper).map((item) => item.props("columns"));

  const instances = (wrapper) => groups(wrapper).map((item) => item.vm);

  it("stacks the groups in the shortest column, weighing titles and cards", () => {
    const wrapper = mountPacked();

    expect(stacks(wrapper)).toEqual(PACKED);
    expect(
      wrapper
        .findAll(".group-stack")
        .map((stack) => parseFloat(stack.element.style.width)),
    ).toEqual(Array(3).fill(expect.closeTo(100 / 3)));
    expect(columns(wrapper)).toEqual([1, 1, 1, 1]);
  });

  it("weighs a group without a name like a titled one, when another has a name", () => {
    const wrapper = mountPacked({
      columns: "2",
      services: [
        group("Apps", 2),
        { items: [{ name: "One" }, { name: "One" }] },
        { items: [{ name: "Two" }] },
      ],
    });

    expect(stacks(wrapper)).toEqual([["Apps", "Two"], ["One"]]);
  });

  it.each([
    ["unless asked to", { packedColumns: undefined }],
    ["with automatic columns", { columns: "auto" }],
    ["with a column count that doesn't divide 12", { columns: "5" }],
    ["with a single column", { columns: "1" }],
  ])("leaves the groups in rows %s", (_, props) => {
    const wrapper = mountPacked(props);

    expect(wrapper.find(".group-stack").exists()).toBe(false);
    expect(columns(wrapper)).toEqual(Array(4).fill(props.columns ?? "3"));
  });

  it("lays out the list without stacks, keeping every group", async () => {
    const wrapper = mountPacked();
    const before = instances(wrapper);

    await wrapper.setProps({ vertical: false });
    expect(stacks(wrapper)).toEqual([[], [], []]);
    expect(columns(wrapper)).toEqual(Array(4).fill("3"));

    await wrapper.setProps({ vertical: true });
    expect(stacks(wrapper)).toEqual(PACKED);
    expect(instances(wrapper)).toEqual(before);
  });

  it("lays out search results without stacks, and stacks them again after", async () => {
    const wrapper = mountPacked();
    const before = instances(wrapper);

    await wrapper.setProps({ filter: "media" });
    expect(stacks(wrapper)).toEqual([[], [], []]);
    expect(columns(wrapper)).toEqual(Array(4).fill("3"));

    await wrapper.setProps({ filter: "" });
    expect(stacks(wrapper)).toEqual(PACKED);
    expect(instances(wrapper)).toEqual(before);
  });

  it("follows the screen width without remounting a group, and stops on unmount", async () => {
    screen.matches = false;
    const wrapper = mountPacked();
    const before = instances(wrapper);
    expect(matchMedia).toHaveBeenCalledWith(
      "screen and (min-width: 769px), print",
    );
    expect(stacks(wrapper)).toEqual([[], [], []]);

    screen.onchange({ matches: true });
    await wrapper.vm.$nextTick();
    expect(stacks(wrapper)).toEqual(PACKED);
    expect(instances(wrapper)).toEqual(before);

    wrapper.unmount();
    expect(screen.onchange).toBe(null);
  });
});

describe("title space", () => {
  const spaces = (wrapper) =>
    groups(wrapper).map((item) => item.props("titleSpace"));

  it("lines up a group without a name with the titles in its row", () => {
    const wrapper = mountGroups({
      services: [
        group("", 1),
        group("Apps", 1),
        group("", 1),
        group("", 1),
        group("", 1),
        group("", 1),
        group("", 1),
      ],
    });

    expect(spaces(wrapper)).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it.each(["auto", "1"])("leaves %s columns as they are", (columns) => {
    const wrapper = mountGroups({
      columns,
      services: [group("", 1), group("Apps", 1)],
    });

    expect(spaces(wrapper)).toEqual([false, false]);
  });

  it("counts the rows of what a search shows", async () => {
    const wrapper = mountGroups({
      columns: "2",
      services: [
        group("Apps", 1),
        group("", 1),
        { items: [{ name: "Grafana" }] },
        group("Ops", 1),
      ],
    });
    expect(spaces(wrapper)).toEqual([false, true, true, false]);

    await wrapper.setProps({ filter: "grafana" });

    expect(spaces(wrapper)).toEqual([false, false, false, false]);
  });

  it("gives every group without a name a title's space once packed", () => {
    const wrapper = mountGroups({
      packedColumns: true,
      services: [group("", 1), group("Apps", 5), group("", 1), group("", 1)],
    });

    expect(spaces(wrapper)).toEqual([true, false, true, true]);
  });

  it("leaves the space out once packed when no group has a name", () => {
    const wrapper = mountGroups({
      packedColumns: true,
      services: [group("", 1), group("", 5), group("", 1), group("", 1)],
    });

    expect(spaces(wrapper)).toEqual([false, false, false, false]);
  });
});

describe("collapsing", () => {
  beforeEach(() => localStorage.clear());

  const groupProps = (wrapper, name) =>
    groups(wrapper).map((item) => item.props(name));

  const stacks = (wrapper) => {
    const label = (element) =>
      groups(wrapper)
        .find((item) => item.element === element)
        .props("group").name;
    return wrapper
      .findAll(".group-stack")
      .map((stack) => [...stack.element.children].map(label));
  };

  it("lets collapsedByDefault make every group collapsible, unless it sets its own", () => {
    const wrapper = mountGroups({
      page: "media",
      collapsedByDefault: true,
      services: [group("Media", 2), { ...group("Ops", 1), collapsed: false }],
    });

    expect(groupProps(wrapper, "collapsed")).toEqual([true, false]);
    expect(groupProps(wrapper, "page")).toEqual(["media", "media"]);
  });

  it("turns collapsing off with collapsible: false, whatever the groups set", () => {
    const wrapper = mountGroups({
      collapsible: false,
      collapsedByDefault: true,
      services: [
        { ...group("Media", 2), collapsed: true },
        { ...group("Ops", 1), collapsed: false },
      ],
    });

    expect(groupProps(wrapper, "collapsed")).toEqual([null, null]);
  });

  it("leaves a group open when collapsed isn't true or false", () => {
    const wrapper = mountGroups({
      collapsedByDefault: "",
      services: [
        group("Media", 2),
        { ...group("Ops", 1), collapsed: "collapsed" },
        { ...group("Tools", 1), collapsed: "true" },
      ],
    });

    expect(groupProps(wrapper, "collapsed")).toEqual([null, null, null]);
  });

  it("leaves a group open without a name or a card to hide", () => {
    const wrapper = mountGroups({
      collapsedByDefault: true,
      services: [
        group("", 2),
        { name: "Media", items: [{ name: "Plex", pinned: true }] },
        { name: "Ops" },
      ],
    });

    expect(groupProps(wrapper, "collapsed")).toEqual([null, null, null]);
  });

  it("doesn't collapse groups while searching", async () => {
    const wrapper = mountGroups({
      services: [{ ...group("Media", 2), collapsed: true }],
    });

    await wrapper.setProps({ filter: "media" });
    expect(groupProps(wrapper, "collapsed")).toEqual([null]);

    await wrapper.setProps({ filter: "" });
    expect(groupProps(wrapper, "collapsed")).toEqual([true]);
  });

  it.each([
    [
      "with a collapsible group",
      {
        services: [{ ...group("Media", 2), collapsed: false }, group("Ops", 1)],
      },
      true,
    ],
    [
      "through collapsedByDefault",
      { collapsedByDefault: true, services: [group("Media", 2)] },
      true,
    ],
    [
      "with packedColumns: auto and a collapsible group",
      {
        packedColumns: "auto",
        services: [{ ...group("Media", 2), collapsed: false }],
      },
      true,
    ],
    [
      "but not with packedColumns: auto and no collapsible group",
      { packedColumns: "auto", services: [group("Media", 2)] },
      false,
    ],
    [
      "unless it sets packedColumns: false",
      {
        packedColumns: false,
        services: [{ ...group("Media", 2), collapsed: false }],
      },
      false,
    ],
    [
      "but not when it sets collapsible: false",
      {
        collapsible: false,
        collapsedByDefault: true,
        services: [{ ...group("Media", 2), collapsed: true }],
      },
      false,
    ],
    [
      "but not when only an unnamed group sets collapsed",
      { services: [{ ...group("", 2), collapsed: true }] },
      false,
    ],
    [
      "but not when its group has nothing to hide",
      {
        services: [
          {
            name: "Media",
            collapsed: true,
            items: [{ name: "Plex", pinned: true }],
          },
        ],
      },
      false,
    ],
  ])("packs a page %s", (_, props, packed) => {
    const wrapper = mountGroups(props);

    expect(wrapper.find(".group-stack").exists()).toBe(packed);
  });

  it("weighs a collapsed group's pinned cards when packing", () => {
    const media = group("Media", 4);
    media.items.slice(0, 3).forEach((item) => (item.pinned = true));
    const wrapper = mountGroups({
      columns: "2",
      services: [
        { ...media, collapsed: true },
        { ...group("Ops", 2), collapsed: false },
        group("Tools", 1),
      ],
    });

    expect(stacks(wrapper)).toEqual([["Media"], ["Ops", "Tools"]]);
  });

  it("packs a group that starts collapsed as its title and pinned cards", () => {
    const media = group("Media", 4);
    media.items[0].pinned = true;
    const wrapper = mountGroups({
      columns: "2",
      services: [
        { ...media, collapsed: true },
        { ...group("Ops", 3), collapsed: false },
        group("Tools", 1),
      ],
    });

    expect(stacks(wrapper)).toEqual([["Media", "Tools"], ["Ops"]]);
  });
});
