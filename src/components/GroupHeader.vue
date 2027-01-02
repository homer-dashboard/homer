<template>
  <h2
    :class="[group.class, { 'is-collapsible': collapsible }]"
    :aria-labelledby="collapsible ? nameId : null"
  >
    <Icon v-if="group.icon" class="fa-fw" :icon="group.icon" />
    <div v-else-if="group.logo" class="group-logo">
      <figure class="image is-48x48">
        <Logo :src="group.logo" :alt="`${group.name} logo`" />
      </figure>
    </div>
    <span :id="collapsible ? nameId : null">{{ group.name }}</span>
    <span v-if="collapsible" class="group-actions">
      <Transition name="fade">
        <span
          v-if="errors"
          class="status offline"
          role="img"
          :aria-label="errorLabel"
          :title="errorLabel"
        ></span>
      </Transition>
      <button
        type="button"
        class="group-toggle"
        :aria-expanded="String(!folded)"
        :aria-label="group.name"
        :title="folded ? 'Expand' : 'Collapse'"
        @click="$emit('toggle')"
      >
        <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
      </button>
    </span>
  </h2>
</template>

<script>
import { useId } from "vue";
import Logo from "./Logo.vue";
import Icon from "./Icon.vue";

export default {
  name: "GroupHeader",
  components: {
    Logo,
    Icon,
  },
  props: {
    group: {
      type: Object,
      required: true,
    },
    collapsible: {
      type: Boolean,
      default: false,
    },
    folded: {
      type: Boolean,
      default: false,
    },
    errors: {
      type: Number,
      default: 0,
    },
  },
  emits: ["toggle"],
  setup() {
    return { nameId: useId() };
  },
  computed: {
    errorLabel() {
      return this.errors === 1
        ? "1 hidden card has an error"
        : `${this.errors} hidden cards have errors`;
    },
  },
};
</script>
