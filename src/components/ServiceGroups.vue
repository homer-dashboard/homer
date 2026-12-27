<template>
  <div
    :key="packing ? `${page}-${packing.stackOf}` : null"
    :class="['columns', 'is-multiline', { 'layout-vertical': vertical }]"
  >
    <slot />
    <template v-if="packing">
      <div
        v-for="stack in packing.count"
        :key="stack"
        class="group-stack"
        :data-stack="stack - 1"
        :style="{ width: `${100 / packing.count}%` }"
      ></div>
    </template>
    <Teleport
      v-for="(group, groupIndex) in groups"
      :key="`${page}-${groupIndex}`"
      :to="`.group-stack[data-stack='${packing?.stackOf[groupIndex]}']`"
      :disabled="!packed"
      defer
    >
      <ServiceGroup
        :group="group"
        :is-vertical="vertical"
        :proxy="proxy"
        :columns="packed ? 1 : columns"
        :group-index="groupIndex"
        :filter="filter"
        :title-space="titleSpace[groupIndex]"
      />
    </Teleport>
  </div>
</template>

<script>
import { matches } from "@/utils/search.js";
import { columnCount, pack } from "@/utils/packing.js";
import ServiceGroup from "./ServiceGroup.vue";

export default {
  name: "ServiceGroups",
  components: {
    ServiceGroup,
  },
  props: {
    services: {
      type: Array,
      default: null,
    },
    columns: {
      type: [String, Number],
      required: true,
    },
    packedColumns: {
      default: null,
    },
    proxy: {
      type: Object,
      default: null,
    },
    filter: {
      type: String,
      default: "",
    },
    vertical: {
      type: Boolean,
      default: false,
    },
    page: {
      type: String,
      default: "default",
    },
  },
  data: () => ({
    wide: true,
  }),
  computed: {
    groups() {
      return this.services ?? [];
    },
    rowLength() {
      const count = columnCount(this.columns);
      return count > 1 ? count : 0;
    },
    packing() {
      if (!this.packedColumns || !this.rowLength) {
        return null;
      }
      const named = this.groups.some((group) => group.name);
      const weights = this.groups.map(
        (group) => (named ? 1 : 0) + (group.items?.length ?? 0),
      );
      return {
        count: this.rowLength,
        stackOf: pack(weights, this.rowLength),
        named,
      };
    },
    packed() {
      return (
        Boolean(this.packing) && this.vertical && this.wide && !this.filter
      );
    },
    titleSpace() {
      if (this.packed) {
        return this.groups.map((group) => this.packing.named && !group.name);
      }
      let shown = 0;
      const rows = this.groups.map((group) => {
        const visible =
          !this.filter ||
          (group.items ?? []).some((item) => matches(group, item, this.filter));
        return visible && this.rowLength
          ? Math.floor(shown++ / this.rowLength)
          : null;
      });
      const titled = rows.filter((row, index) => this.groups[index].name);
      return rows.map(
        (row, index) =>
          !this.groups[index].name && row !== null && titled.includes(row),
      );
    },
  },
  created() {
    this.wideScreen = matchMedia("screen and (min-width: 769px), print");
    this.wide = this.wideScreen.matches;
    this.wideScreen.onchange = (event) => (this.wide = event.matches);
  },
  beforeUnmount() {
    this.wideScreen.onchange = null;
  },
};
</script>
