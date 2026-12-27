<template>
  <div
    :class="[
      isVertical
        ? ['column', columnClass, { 'has-title-space': titleSpace }]
        : 'is-contents',
      { 'is-hidden': !shown },
    ]"
  >
    <GroupHeader
      v-if="group.name"
      ref="title"
      :group="group"
      :class="isVertical ? 'group-title' : 'column is-full group-title'"
    />
    <Service
      v-for="(item, index) in group.items"
      :key="`srv-${groupIndex}-${index}-${item.name || item.type}`"
      :item="item"
      :proxy="proxy"
      :shown="itemsShown[index]"
      :class="
        isVertical
          ? item.class || group.class
          : ['column', columnClass, item.class || group.class]
      "
    />
  </div>
</template>

<script>
import { fade } from "@/utils/motion.js";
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
  computed: {
    columnClass() {
      const count = columnCount(this.columns);
      return count ? `is-${12 / count}` : "is-auto";
    },
    itemsShown() {
      return (this.group.items ?? []).map((item) =>
        matches(this.group, item, this.filter),
      );
    },
    shown() {
      return !this.filter || this.itemsShown.includes(true);
    },
  },
  watch: {
    shown: {
      handler(value) {
        if (value && this.$refs.title) {
          fade(this.$refs.title.$el);
        }
      },
      flush: "post",
    },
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
  },
};
</script>
