<template>
  <div
    :class="[
      isVertical
        ? ['column', columnClass, { 'has-title-space': titleSpace }]
        : 'is-contents',
      { 'is-hidden': !shown, 'is-foldable': collapsible },
    ]"
  >
    <GroupHeader
      v-if="group.name"
      ref="title"
      :group="group"
      :collapsible="collapsible"
      :folded="folded"
      :errors="hiddenErrors"
      :class="isVertical ? 'group-title' : 'column is-full group-title'"
      @toggle="toggle"
    />
    <Service
      v-for="(item, index) in group.items"
      ref="cards"
      :key="`srv-${groupIndex}-${index}-${item.name || item.type}`"
      :item="item"
      :proxy="proxy"
      :shown="itemsShown[index]"
      :fold="folds[index]"
      :class="
        isVertical
          ? item.class || group.class
          : ['column', columnClass, item.class || group.class]
      "
    />
  </div>
</template>

<script>
import {
  fade,
  joined,
  midway,
  open,
  rearrange,
  release,
  shut,
} from "@/utils/motion.js";
import { matches } from "@/utils/search.js";
import { columnCount } from "@/utils/packing.js";
import Service from "./Service.vue";
import GroupHeader from "./GroupHeader.vue";

export default {
  name: "ServiceGroup",
  components: {
    Service,
    GroupHeader,
  },
  provide() {
    return {
      reportError: this.reportError,
      reportFade: this.reportFade,
    };
  },
  data: () => ({
    saved: null,
    hidden: false,
    motion: null,
    failing: new Set(),
  }),
  computed: {
    columnClass() {
      const count = columnCount(this.columns);
      return count ? `is-${12 / count}` : "is-auto";
    },
    collapsible() {
      return typeof this.collapsed === "boolean";
    },
    storageKey() {
      return this.collapsible
        ? `collapsed:${this.page}:${this.group.name}`
        : null;
    },
    folded() {
      return this.collapsible && (this.saved ?? this.collapsed);
    },
    hiddenErrors() {
      if (!this.folded) {
        return 0;
      }
      return (this.group.items ?? []).filter(
        (item) => !item.pinned && this.failing.has(item),
      ).length;
    },
    itemsShown() {
      return (this.group.items ?? []).map(
        (item) =>
          (item.pinned || !this.hidden) &&
          matches(this.group, item, this.filter),
      );
    },
    folds() {
      return (this.group.items ?? []).map((item) => {
        if (item.pinned) {
          return this.folded ? "pinned" : null;
        }
        return this.folded && this.hidden ? null : this.motion;
      });
    },
    shown() {
      return !this.filter || this.itemsShown.includes(true);
    },
  },
  watch: {
    storageKey: {
      immediate: true,
      handler(key) {
        const value = key ? localStorage.getItem(key) : null;
        this.saved = value === null ? null : value === "true";
      },
    },
    folded(value) {
      const turn = ++this.turn;
      if (value === this.clicked) {
        this.fold(value, turn);
      } else {
        release(this.unpinnedCards());
        this.hidden = value;
        this.motion = null;
      }
    },
    shown: {
      handler(value) {
        if (value && this.$refs.title) {
          fade(this.$refs.title.$el);
        }
      },
      flush: "post",
    },
  },
  created() {
    this.hidden = this.folded;
    this.fades = [];
    this.turn = 0;
    this.clicked = null;
  },
  props: {
    group: {
      type: Object,
      required: true,
    },
    isVertical: {
      type: Boolean,
      default: false,
    },
    proxy: {
      type: Object,
      default: null,
    },
    columns: {
      type: [String, Number],
      required: true,
    },
    groupIndex: {
      type: Number,
      required: true,
    },
    filter: {
      type: String,
      default: "",
    },
    titleSpace: {
      type: Boolean,
      default: false,
    },
    page: {
      type: String,
      default: "default",
    },
    collapsed: {
      type: Boolean,
      default: null,
    },
  },
  methods: {
    toggle() {
      const value = !this.folded;
      this.clicked = value;
      this.saved = value === this.collapsed ? null : value;
      if (this.saved === null) {
        localStorage.removeItem(this.storageKey);
      } else {
        localStorage.setItem(this.storageKey, value);
      }
      this.$nextTick(() => (this.clicked = null));
    },
    unpinnedCards() {
      const cards = this.$refs.cards ?? [];
      const starts = new Set(cards.map((card) => card.$el));
      return cards
        .filter((card) => !card.item.pinned && card.$el)
        .flatMap((card) => {
          const elements = [];
          let node = card.$el;
          do {
            if (node.nodeType === Node.ELEMENT_NODE) {
              elements.push(node);
            }
            node = node.nextSibling;
          } while (node && !starts.has(node));
          return elements;
        });
    },
    async fold(value, turn) {
      const strip = joined(this.$el.querySelector(".card"));
      this.motion = value ? "hiding" : "showing";
      const cards = this.unpinnedCards();
      const change = async (hidden) => {
        this.hidden = hidden;
        await this.$nextTick();
      };
      if (value) {
        await this.$nextTick();
        const fades = this.fades.splice(0);
        if (strip) {
          const shutting = shut(cards);
          await midway();
          if (turn === this.turn) {
            this.motion = "ending";
          }
          await shutting;
        } else {
          await Promise.allSettled(fades);
        }
        if (turn !== this.turn) {
          return;
        }
        if (strip) {
          await change(true);
          release(cards);
        } else {
          await rearrange(() => change(true));
        }
      } else if (strip) {
        await change(false);
        await open(cards);
      } else {
        await rearrange(() => change(false));
      }
      if (turn === this.turn) {
        this.motion = null;
      }
    },
    reportError(item, failed) {
      if (failed) {
        this.failing.add(item);
      } else {
        this.failing.delete(item);
      }
    },
    reportFade(fading) {
      this.fades.push(fading);
    },
  },
};
</script>
