import { beforeEach, describe, expect, it, vi } from "vitest";
import { shallowMount } from "@vue/test-utils";
import ServiceGroup from "@/components/ServiceGroup.vue";
import Service from "@/components/Service.vue";
import GroupHeader from "@/components/GroupHeader.vue";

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
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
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
