import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import Generic from "@/components/services/Generic.vue";

afterEach(() => {
  delete Element.prototype.animate;
});

describe("Generic", () => {
  it("hides itself while its service is hidden, and fades back in", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const animate = vi.fn();
    Element.prototype.animate = animate;
    const cardShown = ref(true);
    const wrapper = mount(Generic, {
      props: { item: { name: "Wiki" } },
      global: { provide: { cardShown } },
    });
    const root = wrapper.get("div");

    cardShown.value = false;
    await nextTick();
    expect(root.classes()).toContain("is-hidden");
    expect(animate).not.toHaveBeenCalled();

    cardShown.value = true;
    await nextTick();
    expect(root.classes()).not.toContain("is-hidden");
    expect(animate.mock.contexts).toEqual([root.element]);
  });
});
