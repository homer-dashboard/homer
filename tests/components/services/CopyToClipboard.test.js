import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import CopyToClipboard from "@/components/services/CopyToClipboard.vue";
import Generic from "@/components/services/Generic.vue";

const item = { name: "Token", clipboard: "secret-value" };

const mountCard = () =>
  mount(CopyToClipboard, {
    props: { item },
    global: {
      components: { Generic },
      provide: { config: () => ({}) },
    },
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete document.execCommand;
});

describe("CopyToClipboard", () => {
  it("uses the Clipboard API when the page has it", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    document.execCommand = vi.fn(() => true);

    const wrapper = mountCard();
    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(writeText).toHaveBeenCalledWith("secret-value");
    expect(document.execCommand).not.toHaveBeenCalled();
  });

  // Browsers only expose navigator.clipboard in a secure context, so on a
  // dashboard served over plain http on the local network it is undefined.
  it("falls back to a hidden textarea when the Clipboard API is missing", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    let copied;
    document.execCommand = vi.fn((command) => {
      copied = document.activeElement?.value;
      return command === "copy";
    });

    const wrapper = mountCard();
    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(document.execCommand).toHaveBeenCalledWith("copy");
    expect(copied).toBe("secret-value");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("falls back when the Clipboard API rejects the write", async () => {
    const writeText = vi.fn(() => Promise.reject(new Error("NotAllowedError")));
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    document.execCommand = vi.fn(() => true);

    const wrapper = mountCard();
    await wrapper.find("button").trigger("click");
    await flushPromises();

    expect(writeText).toHaveBeenCalled();
    expect(document.execCommand).toHaveBeenCalledWith("copy");
  });
});
