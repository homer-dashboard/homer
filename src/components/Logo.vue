<template>
  <img v-if="url" :src="url" :alt="alt" />
</template>

<script>
import theme from "@/mixins/theme.js";
import resolveUrl from "@/utils/resolveUrl.js";

export default {
  name: "Logo",
  mixins: [theme],
  props: {
    src: {
      type: [String, Object],
      required: true,
    },
    alt: {
      type: String,
      required: true,
    },
  },
  computed: {
    url() {
      return resolveUrl(this.themeVariant(this.src, this.alt));
    },
  },
};
</script>
