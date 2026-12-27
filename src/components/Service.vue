<template>
  <Generic v-if="isGeneric" :item="item"></Generic>
  <component :is="component" v-else :item="item" :proxy="proxy"></component>
</template>

<script>
import { computed, defineAsyncComponent } from "vue";
import errorComponent from "./services/_error.vue";
const defaultService = "Generic";
const services = import.meta.glob([
  "./services/*.vue",
  "!./services/Generic.vue",
  "!./services/_error.vue",
]);

export default {
  name: "Service",
  provide() {
    return {
      cardShown: computed(() => this.shown),
      cardFold: computed(() => this.fold),
    };
  },
  props: {
    item: Object,
    proxy: Object,
    shown: {
      type: Boolean,
      default: true,
    },
    fold: {
      type: String,
      default: null,
    },
  },
  computed: {
    isGeneric() {
      return defaultService === (this.item.type || defaultService);
    },
    component() {
      return defineAsyncComponent({
        loader: async () => {
          const load = services[`./services/${this.item.type}.vue`];
          if (!load) throw Error(`Unknown service type: ${this.item.type}`);
          return load();
        },
        errorComponent: errorComponent,
        timeout: 3000,
      });
    },
  },
};
</script>
