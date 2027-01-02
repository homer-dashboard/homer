import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import PromptDialog from "@/components/PromptDialog.vue";

HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
};

describe("PromptDialog", () => {
  it("goes by its label without a title, with Open on its button", () => {
    const dialog = mount(PromptDialog, {
      props: { label: "Video URL" },
      global: { stubs: { teleport: true } },
    }).find("dialog");

    expect(dialog.attributes("aria-label")).toBe("Video URL");
    expect(dialog.find("[type=submit]").text()).toBe("Open");
  });
});
