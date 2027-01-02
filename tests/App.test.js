import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, shallowMount } from "@vue/test-utils";
import { nextTick } from "vue";
import { stringify } from "yaml";
import App from "@/App.vue";
import ServiceGroups from "@/components/ServiceGroups.vue";
import ServiceGroup from "@/components/ServiceGroup.vue";
import GroupHeader from "@/components/GroupHeader.vue";
import SettingToggle from "@/components/SettingToggle.vue";

const ROOT = "assets/config.yml";
const REMOTE = "https://config.example/homer.yml";

const respond = ({ status = 200, body = "", redirected = false } = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  redirected,
  text: async () => body,
});

const serve = (routes) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => respond(routes[url] ?? { status: 404 })),
  );

const checkOffline = vi.fn();
const ConnectivityChecker = {
  template: "<div />",
  props: ["updateIntervalMs"],
  methods: { checkOffline },
};

const mountApp = async (stubs) => {
  const wrapper = shallowMount(App, {
    global: {
      stubs: {
        ConnectivityChecker,
        ServiceGroups: false,
        teleport: false,
        ...stubs,
      },
    },
  });
  await flushPromises();
  return wrapper;
};

let screen;

beforeEach(() => {
  window.location.hash = "";
  checkOffline.mockClear();
  screen = { matches: true };
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query) => (query.startsWith("screen") ? screen : { matches: true })),
  );
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("custom scripts", () => {
  it("loads after rendering and does not duplicate scripts on a rebuild", async () => {
    serve({
      [ROOT]: {
        body: stringify({
          title: "Custom scripts",
          scripts: "assets/custom.js",
        }),
      },
    });
    const appended = [];
    const appendChild = document.head.appendChild.bind(document.head);
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (node.tagName === "SCRIPT") {
        appended.push(document.querySelector("#app h1")?.textContent);
      }
      return appendChild(node);
    });
    const app = shallowMount(App, {
      attachTo: document.body,
      global: { stubs: { ConnectivityChecker } },
    });
    try {
      await flushPromises();
      await app.vm.buildDashboard();
      expect(appended).toEqual(["Custom scripts"]);
    } finally {
      app.unmount();
      document.head
        .querySelectorAll('script[src$="assets/custom.js"]')
        .forEach((script) => script.remove());
    }
  });
});

describe("getConfig", () => {
  it.each([
    ["is missing", { status: 404 }],
    ["redirects", { redirected: true, body: "<html></html>" }],
  ])("returns null when the root configuration %s", async (_, route) => {
    serve({ [ROOT]: route });
    const app = await mountApp();
    expect(await app.vm.getConfig()).toBe(null);
  });

  it("rejects any other root failure", async () => {
    serve({ [ROOT]: { status: 500 } });
    const app = await mountApp();
    await expect(app.vm.getConfig()).rejects.toThrow(`HTTP 500 for ${ROOT}`);
  });

  it("parses YAML, including merge keys", async () => {
    serve({
      [ROOT]: {
        body: "base: &base\n  a: 1\nitem:\n  <<: *base\n  b: 2\n",
      },
    });
    const app = await mountApp();
    expect(await app.vm.getConfig()).toEqual({
      base: { a: 1 },
      item: { a: 1, b: 2 },
    });
  });

  it("reads an empty file as an empty configuration", async () => {
    serve({ [ROOT]: { body: "" } });
    const app = await mountApp();
    expect(await app.vm.getConfig()).toEqual({});
  });

  it("follows externalConfig", async () => {
    serve({
      [ROOT]: { body: `externalConfig: ${REMOTE}\ntitle: Local\n` },
      [REMOTE]: { body: "title: Remote\n" },
    });
    const app = await mountApp();
    expect(await app.vm.getConfig()).toEqual({ title: "Remote" });
  });

  it("sends the externalConfig credentials and headers, not the root proxy", async () => {
    serve({
      [ROOT]: {
        body: [
          "proxy:",
          "  useCredentials: true",
          "  headers:",
          "    X-Proxy: root",
          "externalConfig:",
          `  url: ${REMOTE}`,
          "  useCredentials: true",
          "  headers:",
          "    Authorization: Bearer token",
        ].join("\n"),
      },
      [REMOTE]: { body: "title: Remote\n" },
    });
    const app = await mountApp();
    fetch.mockClear();

    await app.vm.getConfig();

    expect(fetch).toHaveBeenLastCalledWith(REMOTE, {
      cache: "no-cache",
      credentials: "include",
      headers: { authorization: "Bearer token" },
    });
  });

  it.each([
    ["is missing", { status: 404 }, `HTTP 404 for ${REMOTE}`],
    ["fails", { status: 500 }, `HTTP 500 for ${REMOTE}`],
    [
      "returns a web page",
      { body: "<!DOCTYPE html><html></html>" },
      "returned a web page",
    ],
    ["returns a list", { body: "- a\n- b\n" }, "didn't return a configuration"],
    ["returns a string", { body: "hello\n" }, "didn't return a configuration"],
  ])("rejects an externalConfig that %s", async (_, route, message) => {
    serve({
      [ROOT]: { body: `externalConfig: ${REMOTE}\n` },
      [REMOTE]: route,
    });
    const app = await mountApp();
    await expect(app.vm.getConfig()).rejects.toThrow(message);
  });

  it.each([
    ["itself", REMOTE],
    ["the root configuration", ROOT],
  ])("rejects an externalConfig that loops back to %s", async (_, target) => {
    serve({
      [ROOT]: { body: `externalConfig: ${REMOTE}\n` },
      [REMOTE]: { body: `externalConfig: ${target}\n` },
    });
    const app = await mountApp();
    await expect(app.vm.getConfig()).rejects.toThrow("loops back");
  });
});

describe("buildDashboard", () => {
  it("renders the configured services", async () => {
    serve({
      [ROOT]: {
        body: [
          "title: Home",
          "subtitle: Lab",
          "services:",
          "  - name: Apps",
          "    items:",
          "      - name: One",
        ].join("\n"),
      },
    });
    const app = await mountApp();

    expect(app.findAllComponents(ServiceGroup)).toHaveLength(1);
    expect(document.title).toBe("Home | Lab");
    expect(app.vm.configNotFound).toBe(false);
  });

  it("flags a missing page and clears the flag once it is found", async () => {
    window.location.hash = "#media";
    serve({ [ROOT]: { body: "title: Home\n" } });
    const app = await mountApp();

    expect(fetch).toHaveBeenCalledWith("assets/media.yml", expect.anything());
    expect(app.vm.currentPage).toBe("media");
    expect(app.vm.configNotFound).toBe(true);

    serve({
      [ROOT]: { body: "title: Home\n" },
      "assets/media.yml": { body: "subtitle: Media\n" },
    });
    await app.vm.buildDashboard();

    expect(app.vm.configNotFound).toBe(false);
    expect(app.vm.config).toMatchObject({ title: "Home", subtitle: "Media" });
  });

  it("shows a loading error as a message", async () => {
    serve({ [ROOT]: { status: 500 } });
    const app = await mountApp();

    expect(app.vm.config.message).toMatchObject({
      title: "⚠️ Error loading configuration",
      style: "is-danger",
    });
  });

  it("checks connectivity when a rebuild fails to load", async () => {
    serve({ [ROOT]: { body: "title: Home\n" } });
    const app = await mountApp();
    expect(checkOffline).not.toHaveBeenCalled();
    serve({ [ROOT]: { status: 500 } });
    await app.vm.buildDashboard();

    expect(checkOffline).toHaveBeenCalled();
  });

  it("merges a page's defaults over the root ones", async () => {
    window.location.hash = "#media";
    serve({
      [ROOT]: { body: "defaults:\n  layout: columns\n  colorTheme: dark\n" },
      "assets/media.yml": { body: "defaults:\n  layout: list\n" },
    });
    const app = await mountApp();

    expect(app.vm.config.defaults).toMatchObject({
      layout: "list",
      colorTheme: "dark",
    });
  });

  it("keeps the root defaults on a page without its own", async () => {
    window.location.hash = "#media";
    serve({
      [ROOT]: { body: "defaults:\n  colorTheme: dark\n" },
      "assets/media.yml": { body: "title: Media\n" },
    });
    const app = await mountApp();

    expect(app.vm.config.defaults.colorTheme).toBe("dark");
  });

  it("closes the mobile menu at once when the dashboard is rebuilt", async () => {
    const cancel = vi.fn();
    Element.prototype.getAnimations = () => [
      { effect: { getKeyframes: () => [{ clipPath: "inset(0)" }] }, cancel },
    ];
    serve({ [ROOT]: { body: "title: Home\n" } });
    const app = await mountApp();
    app.vm.showMenu = true;

    await app.vm.buildDashboard();
    delete Element.prototype.getAnimations;

    expect(app.vm.showMenu).toBe(false);
    expect(cancel).toHaveBeenCalled();
  });

  it("lets a closing mobile menu finish when the dashboard is rebuilt", async () => {
    serve({ [ROOT]: { body: "title: Home\n" } });
    const app = await mountApp();
    app.vm.showMenu = true;
    app.vm.closingMenu = true;

    await app.vm.buildDashboard();

    expect(app.vm.showMenu).toBe(true);
  });

  it("ignores a build that finishes after a newer one", async () => {
    let release;
    const slow = new Promise((resolve) => (release = resolve));
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementationOnce(() =>
          slow.then(() => respond({ body: "title: Old\n" })),
        )
        .mockImplementation(async () => respond({ body: "title: New\n" })),
    );

    const app = shallowMount(App);
    await app.vm.buildDashboard();
    expect(app.vm.config.title).toBe("New");

    release();
    await flushPromises();
    expect(app.vm.config.title).toBe("New");
  });
});

describe("showNavbar", () => {
  it.each([
    ["without a links key", "title: Home\n", true],
    ["with an empty links key", "links:\n", false],
    ["with links: false", "links: false\n", false],
    ["with navbar: false", "navbar: false\nlinks:\n  - name: A\n", false],
    ["with navbar: true and empty links", "navbar: true\nlinks:\n", true],
  ])("is %s -> %s", async (_, body, shown) => {
    serve({ [ROOT]: { body } });
    const app = await mountApp();

    expect(app.vm.showNavbar).toBe(shown);
  });
});

describe("connectivityCheck", () => {
  it.each([
    ["unset", "title: Home\n", true],
    ["false", "connectivityCheck: false\n", false],
    ["an interval", "connectivityCheck: { updateIntervalMs: 0 }\n", true],
    ["enabled: false", "connectivityCheck: { enabled: false }\n", false],
  ])("with %s -> %s", async (_, body, shown) => {
    serve({ [ROOT]: { body } });
    const app = await mountApp();

    expect(app.vm.connectivityCheck).toBe(shown);
    expect(app.findComponent(ConnectivityChecker).exists()).toBe(shown);
  });

  it("passes its interval to the checker", async () => {
    const body = "connectivityCheck: { updateIntervalMs: 30000 }\n";
    serve({ [ROOT]: { body } });
    const app = await mountApp();

    const checker = app.findComponent(ConnectivityChecker);
    expect(checker.props("updateIntervalMs")).toBe(30000);
  });
});

describe("search", () => {
  const services = [
    {
      name: "Apps",
      items: [{ name: "Jira", url: "https://jira.example" }, { name: "Wiki" }],
    },
    { name: "Ops", items: [{ name: "Grafana" }] },
  ];

  const mountWithServices = (stubs) => {
    serve({
      [ROOT]: { body: stringify({ title: "Home", navbar: true, services }) },
    });
    return mountApp(stubs);
  };

  const groups = (app) => app.findAllComponents(ServiceGroup);
  const filters = (app) => groups(app).map((group) => group.props("filter"));
  const heading = (app) => app.findComponent(GroupHeader);

  const type = async (app, value) => {
    app.vm.filter = value;
    await nextTick();
  };

  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the results once typing settles, on the same groups", async () => {
    const app = await mountWithServices();
    const before = groups(app).map((group) => group.vm);

    await type(app, "ji");
    vi.advanceTimersByTime(100);
    await type(app, "jira");
    vi.advanceTimersByTime(199);
    await flushPromises();
    expect(filters(app)).toEqual(["", ""]);

    vi.advanceTimersByTime(1);
    await flushPromises();
    expect(filters(app)).toEqual(["jira", "jira"]);
    expect(groups(app).map((group) => group.vm)).toEqual(before);
  });

  it("heads the results with the search, with or without matches", async () => {
    const app = await mountWithServices();

    await type(app, "jira");
    vi.runAllTimers();
    await flushPromises();
    expect(heading(app).props("group")).toEqual({
      name: "jira",
      icon: "fas fa-search",
    });

    await type(app, "zzz");
    vi.runAllTimers();
    await flushPromises();
    expect(heading(app).props("group").name).toBe("zzz");
  });

  it("clears the search at once", async () => {
    const app = await mountWithServices();
    await type(app, "jira");
    vi.runAllTimers();
    await flushPromises();

    await type(app, "");
    await flushPromises();

    expect(filters(app)).toEqual(["", ""]);
    expect(heading(app).exists()).toBe(false);
  });

  it("opens the first match on Enter, before its results show", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => {});
    const app = await mountWithServices();

    await type(app, "jira");
    app.vm.navigateToFirstService();

    expect(open).toHaveBeenCalledWith("https://jira.example", "_self");
    expect(filters(app)).toEqual(["", ""]);
  });

  it("applies a search from the address at once", async () => {
    window.history.replaceState(null, "", "?search=jira");
    const app = await mountWithServices({
      Navbar: { template: "<nav><slot /></nav>" },
      SearchInput: false,
    });
    window.history.replaceState(null, "", "/");

    expect(filters(app)).toEqual(["jira", "jira"]);
  });

  it("keeps searching when the dashboard is built again", async () => {
    const app = await mountWithServices();
    await type(app, "jira");
    vi.runAllTimers();
    await flushPromises();

    await app.vm.buildDashboard();
    await flushPromises();

    expect(filters(app)).toEqual(["jira", "jira"]);
  });
});

describe("layout switch", () => {
  afterEach(() => {
    delete Element.prototype.animate;
    localStorage.clear();
  });

  it("fades the groups through the switch", async () => {
    const faded = [];
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.animate = function () {
      faded.push(this);
      return { finished: Promise.resolve(), cancel: () => {} };
    };
    serve({ [ROOT]: { body: "title: Home\n" } });
    const app = await mountApp({
      Navbar: { template: "<nav><slot /></nav>" },
      SettingToggle: false,
    });

    await app.findComponent(SettingToggle).trigger("click");
    await flushPromises();

    expect(faded[0]).toBe(app.find(".columns").element);
    expect(app.find(".columns").classes()).not.toContain("layout-vertical");
  });

  it("applies the layout of a page opened mid-switch", async () => {
    const fading = [];
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.animate = () => ({
      finished: new Promise((resolve) => fading.push(resolve)),
      cancel: () => {},
    });
    serve({
      [ROOT]: { body: "defaults:\n  layout: columns\n" },
      "assets/media.yml": { body: "defaults:\n  layout: list\n" },
    });
    const app = await mountApp({
      Navbar: { template: "<nav><slot /></nav>" },
      SettingToggle: false,
    });
    const toggle = app.findComponent(SettingToggle);
    const settle = async () => {
      fading.forEach((resolve) => resolve());
      await flushPromises();
    };

    await toggle.trigger("click");
    await settle();
    await toggle.trigger("click");
    window.location.hash = "#media";
    await app.vm.buildDashboard();
    await settle();

    expect(app.find(".columns").classes()).not.toContain("layout-vertical");
  });
});

const group = (name, count) => ({
  ...(name && { name }),
  items: Array.from({ length: count }, (_, index) => ({
    name: `${name || "Card"} ${index}`,
  })),
});

const mountAttached = async (config) => {
  serve({ [ROOT]: { body: stringify(config) } });
  const wrapper = shallowMount(App, {
    global: {
      stubs: { ConnectivityChecker, ServiceGroups: false, teleport: false },
    },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
};

describe("groups", () => {
  const services = [
    group("Media", 5),
    group("Monitoring", 1),
    group("Network", 1),
    group("Home", 1),
  ];
  const config = { columns: "3", packedColumns: true, services };

  const stacks = (app) => {
    const groups = app.findAllComponents(ServiceGroup);
    const label = (element) =>
      groups.find((wrapper) => wrapper.element === element).props("group").name;
    return app
      .findAll(".group-stack")
      .map((stack) => [...stack.element.children].map(label));
  };

  it("hands the page's groups and options to the grid", async () => {
    const app = await mountAttached({
      ...config,
      proxy: { useCredentials: true },
    });

    expect(app.findComponent(ServiceGroups).props()).toMatchObject({
      services,
      columns: "3",
      packedColumns: true,
      proxy: { useCredentials: true },
      filter: "",
      vertical: true,
      page: "default",
    });
  });

  it("hands collapsible and defaults.collapsed to the grid", async () => {
    const app = await mountAttached({
      collapsible: false,
      defaults: { collapsed: true },
      services,
    });

    expect(app.findComponent(ServiceGroups).props()).toMatchObject({
      collapsible: false,
      collapsedByDefault: true,
    });
  });

  it("keeps the groups in their order on another page", async () => {
    const app = await mountAttached(config);
    serve({
      [ROOT]: { body: stringify(config) },
      "assets/media.yml": { body: "subtitle: Media\n" },
    });

    window.location.hash = "#media";
    await app.vm.buildDashboard();
    await flushPromises();

    expect(app.vm.currentPage).toBe("media");
    expect(app.findComponent(ServiceGroups).props("page")).toBe("media");
    expect(stacks(app)).toEqual([
      ["Media"],
      ["Monitoring", "Home"],
      ["Network"],
    ]);
  });
});
