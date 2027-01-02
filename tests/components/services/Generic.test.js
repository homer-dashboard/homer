import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import Generic from "@/components/services/Generic.vue";
import { cancelFadeOut, fade, fadeOut } from "@/utils/motion.js";

vi.mock("@/utils/motion.js", async (importOriginal) => ({
  cancelFadeOut: vi.fn(),
  fade: vi.fn(),
  fadeOut: vi.fn(() => Promise.resolve()),
  joined: (await importOriginal()).joined,
}));

const cardShown = ref(true);
const cardFold = ref(null);
const reportFade = vi.fn();

const mountCard = (layout = "layout-horizontal") => {
  const page = document.createElement("div");
  page.className = layout;
  document.body.append(page);
  return mount(Generic, {
    props: { item: { name: "Immich" } },
    global: { provide: { cardShown, cardFold, reportFade } },
    attachTo: page,
  });
};

const content = (card) => card.get(".card-content").element;

const root = (card) => card.get("div");

beforeEach(() => {
  document.body.replaceChildren();
  cardShown.value = true;
  cardFold.value = null;
  cancelFadeOut.mockReset();
  fade.mockReset();
  fadeOut.mockReset();
  fadeOut.mockImplementation(() => Promise.resolve());
  reportFade.mockReset();
});

describe("Generic", () => {
  it("hides itself while its service is hidden, and fades back in", async () => {
    const card = mountCard();

    cardShown.value = false;
    await nextTick();
    expect(root(card).classes()).toContain("is-hidden");
    expect(fade).not.toHaveBeenCalled();

    cardShown.value = true;
    await nextTick();
    expect(root(card).classes()).not.toContain("is-hidden");
    expect(fade).toHaveBeenCalledExactlyOnceWith(root(card).element);
  });
});

describe("Generic in a collapsible group", () => {
  it("shows a thumbtack on a pinned card, which stays put", async () => {
    const card = mountCard();
    expect(card.find(".card-pin").exists()).toBe(false);

    cardFold.value = "pinned";
    await nextTick();
    expect(card.find(".card-pin").exists()).toBe(true);
    expect(root(card).classes()).toEqual([]);
    expect(fade).not.toHaveBeenCalled();
    expect(fadeOut).not.toHaveBeenCalled();
  });

  it("fades out and tells its group, letting go once it hides it", async () => {
    const card = mountCard();

    cardFold.value = "hiding";
    await nextTick();
    expect(fadeOut).toHaveBeenCalledExactlyOnceWith(root(card).element);
    expect(reportFade).toHaveBeenCalledExactlyOnceWith(
      fadeOut.mock.results[0].value,
    );

    cardFold.value = null;
    cardShown.value = false;
    await nextTick();
    expect(root(card).classes()).toEqual(["is-hidden"]);
    expect(fadeOut).toHaveBeenCalledOnce();
    expect(fade).not.toHaveBeenCalled();
    expect(cancelFadeOut).toHaveBeenCalledExactlyOnceWith(root(card).element);
  });

  it("fades only its content in the columns layout, as its group folds it", async () => {
    const card = mountCard("layout-vertical");

    cardFold.value = "hiding";
    await nextTick();
    expect(fadeOut).toHaveBeenCalledExactlyOnceWith(content(card));

    cardFold.value = "ending";
    await nextTick();
    expect(root(card).classes()).toEqual(["is-ending"]);
    expect(fadeOut).toHaveBeenCalledOnce();
    expect(cancelFadeOut).not.toHaveBeenCalled();

    cardFold.value = null;
    cardShown.value = false;
    await nextTick();
    expect(root(card).classes()).toEqual(["is-hidden"]);
    expect(fade).not.toHaveBeenCalled();
    expect(cancelFadeOut).toHaveBeenCalledExactlyOnceWith(content(card));
  });

  it("fades its content in as its group unfolds it in the columns layout", async () => {
    cardFold.value = "hiding";
    cardShown.value = false;
    const card = mountCard("layout-vertical");
    fadeOut.mockClear();

    cardFold.value = "showing";
    cardShown.value = true;
    await nextTick();
    expect(fade).toHaveBeenCalledExactlyOnceWith(content(card));
    expect(root(card).classes()).toEqual([]);
  });

  it("lets go of its fade where it started, after the layout changes", async () => {
    const card = mountCard();

    cardFold.value = "hiding";
    await nextTick();
    document.querySelector(".layout-horizontal").className = "layout-vertical";
    cardFold.value = null;
    cardShown.value = false;
    await nextTick();

    expect(cancelFadeOut).toHaveBeenCalledExactlyOnceWith(root(card).element);
  });

  it("fades out with the others when it appears in a hiding group", () => {
    cardFold.value = "hiding";
    const card = mountCard();

    expect(fadeOut).toHaveBeenCalledExactlyOnceWith(root(card).element);
    expect(reportFade).toHaveBeenCalledExactlyOnceWith(
      fadeOut.mock.results[0].value,
    );
  });

  it.each(["hiding", "ending"])(
    "fades back in when its group expands again while %s",
    async (fold) => {
      cardFold.value = fold;
      const card = mountCard("layout-vertical");

      cardFold.value = "showing";
      await nextTick();
      expect(fade).toHaveBeenCalledExactlyOnceWith(content(card));
      expect(root(card).classes()).toEqual([]);
      expect(cancelFadeOut).not.toHaveBeenCalled();
    },
  );

  it("fades in when it loads in a group that is unfolding", () => {
    cardFold.value = "showing";
    const card = mountCard("layout-vertical");

    expect(fade).toHaveBeenCalledExactlyOnceWith(content(card));
    expect(fadeOut).not.toHaveBeenCalled();
  });

  it("fades as a whole when the theme draws the cards apart", async () => {
    const card = mountCard("layout-vertical");
    card.get(".card").element.style.marginBottom = "12px";

    cardFold.value = "hiding";
    await nextTick();
    expect(fadeOut).toHaveBeenCalledExactlyOnceWith(root(card).element);
  });
});
