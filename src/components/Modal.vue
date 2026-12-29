<template>
  <Teleport to="#app">
    <dialog
      ref="dialog"
      class="modal"
      :aria-label="title"
      v-bind="$attrs"
      @close="$emit('close')"
    >
      <div
        class="modal-background"
        @mousedown.prevent
        @click="$event.detail < 2 && close()"
      ></div>
      <form
        method="dialog"
        class="modal-card"
        @submit="$emit('submit', $event)"
      >
        <div class="modal-card-head">
          <p class="modal-card-title">{{ title }}</p>
          <button
            type="button"
            class="delete is-medium"
            aria-label="Close"
            @click="close"
          ></button>
        </div>
        <div class="modal-card-body">
          <slot></slot>
        </div>
        <div v-if="$slots.footer" class="modal-card-foot">
          <slot name="footer"></slot>
        </div>
      </form>
    </dialog>
  </Teleport>
</template>

<script>
export default {
  name: "Modal",
  inheritAttrs: false,
  props: {
    title: String,
  },
  emits: ["submit", "close"],
  mounted() {
    this.$refs.dialog.showModal();
  },
  beforeUnmount() {
    this.close();
  },
  methods: {
    close() {
      this.$refs.dialog.close();
    },
  },
};
</script>
