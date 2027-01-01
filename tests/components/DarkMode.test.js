import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import DarkMode from "@/components/DarkMode.vue";

const open = (props, system = "light") => {
  vi.stubGlobal("matchMedia", () => ({
    matches: system === "dark",
    addEventListener: () => {},
  }));
  return mount(DarkMode, { props, attachTo: document.body });
};
const isDark = (wrapper) => wrapper.emitted("updated").at(-1)[0];

afterEach(() => localStorage.clear());

describe("DarkMode", () => {
  it("prefers the picked theme", () => {
    localStorage.overrideDark = true;
    const wrapper = open({ defaultValue: "light" });

    expect(wrapper.isVisible()).toBe(true);
    expect(isDark(wrapper)).toBe(true);
  });

  it("hides and applies each page's theme when locked, whatever was picked", async () => {
    localStorage.overrideDark = false;
    const wrapper = open({ defaultValue: "dark", locked: true });
    expect(wrapper.isVisible()).toBe(false);
    expect(isDark(wrapper)).toBe(true);

    localStorage.overrideDark = true;
    await wrapper.setProps({ defaultValue: "light" });
    expect(isDark(wrapper)).toBe(false);

    await wrapper.setProps({ locked: false });
    expect(wrapper.isVisible()).toBe(true);
    expect(isDark(wrapper)).toBe(true);
  });

  it.each(["light", "dark"])(
    "follows a %s system when locked on auto",
    (system) => {
      const wrapper = open({ defaultValue: "auto", locked: true }, system);

      expect(isDark(wrapper)).toBe(system === "dark");
    },
  );
});
