<template>
  <Modal
    :title="title"
    :aria-label="title || label"
    @submit="$emit('submit', entered)"
    @close="$emit('close')"
  >
    <label>
      <span class="label">{{ label }}</span>
      <input
        v-model="value"
        class="input"
        type="text"
        autofocus
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="go"
      />
    </label>
    <template #footer>
      <button
        type="submit"
        class="button has-text-weight-semibold"
        :disabled="!entered"
      >
        {{ button }}
      </button>
    </template>
  </Modal>
</template>

<script>
import Modal from "@/components/Modal.vue";

export default {
  name: "PromptDialog",
  components: {
    Modal,
  },
  props: {
    title: String,
    label: {
      type: String,
      required: true,
    },
    button: {
      type: String,
      default: "Open",
    },
  },
  emits: ["submit", "close"],
  data: () => ({
    value: "",
  }),
  computed: {
    entered() {
      return this.value.trim();
    },
  },
};
</script>
