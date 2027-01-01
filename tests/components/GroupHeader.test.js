import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import GroupHeader from "@/components/GroupHeader.vue";

const header = (props) =>
  mount(GroupHeader, {
    props: { group: { name: "Media", icon: "fas fa-film" }, ...props },
  });

describe("GroupHeader", () => {
  it("is a plain heading unless its group is collapsible", () => {
    const wrapper = header();

    expect(wrapper.classes()).not.toContain("is-collapsible");
    expect(wrapper.attributes("aria-labelledby")).toBeUndefined();
    expect(wrapper.find("button").exists()).toBe(false);
    expect(wrapper.text()).toBe("Media");
  });

  it("names the heading and its toggle after the group", () => {
    const wrapper = header({ collapsible: true });
    const name = wrapper.attributes("aria-labelledby");

    expect(wrapper.classes()).toContain("is-collapsible");
    expect(wrapper.get(`[id="${name}"]`).text()).toBe("Media");
    expect(wrapper.get("button").attributes()).toMatchObject({
      "aria-label": "Media",
      "aria-expanded": "true",
      title: "Collapse",
    });
  });

  it("offers to expand a folded group, and asks for it on click", async () => {
    const wrapper = header({ collapsible: true, folded: true });
    const toggle = wrapper.get("button");

    expect(toggle.attributes()).toMatchObject({
      "aria-expanded": "false",
      title: "Expand",
    });
    await toggle.trigger("click");
    expect(wrapper.emitted("toggle")).toHaveLength(1);
  });

  it("shows a pin while folded, if any of its cards is pinned", async () => {
    const group = {
      name: "Media",
      items: [{ name: "Immich" }, { name: "Plex", pinned: true }],
    };
    const wrapper = header({ collapsible: true, folded: true, group });

    expect(wrapper.get(".group-pin").attributes()).toMatchObject({
      "aria-label": "Showing pinned cards only",
      title: "Showing pinned cards only",
    });

    await wrapper.setProps({ folded: false });
    expect(wrapper.find(".group-pin").exists()).toBe(false);

    await wrapper.setProps({
      folded: true,
      group: { name: "Media", items: [{ name: "Immich" }] },
    });
    expect(wrapper.find(".group-pin").exists()).toBe(false);
  });

  it.each([
    [0, null],
    [1, "1 hidden card has an error"],
    [3, "3 hidden cards have errors"],
  ])("with %i hidden errors, shows the red dot %s", (errors, label) => {
    const dot = header({ collapsible: true, folded: true, errors }).find(
      ".status.offline",
    );

    expect(dot.exists() ? dot.attributes() : null).toEqual(
      label && expect.objectContaining({ "aria-label": label, title: label }),
    );
  });
});
