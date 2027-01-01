import { afterEach, describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import SettingToggle from "@/components/SettingToggle.vue";

afterEach(() => localStorage.clear());

describe("SettingToggle", () => {
  it("applies each page's default when locked, whatever was picked", async () => {
    localStorage.vlayout = true;
    const wrapper = mount(SettingToggle, {
      props: { name: "vlayout", defaultValue: true, locked: true },
    });

    await wrapper.setProps({ defaultValue: false });
    expect(wrapper.emitted("updated")).toEqual([[true], [false]]);
  });
});
