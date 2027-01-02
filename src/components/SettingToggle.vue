<template>
  <a
    v-show="!locked"
    role="button"
    tabindex="0"
    class="navbar-item"
    @mousedown.prevent
    @click.prevent="toggleSetting()"
    @keydown.enter.space.prevent="toggleSetting()"
  >
    <span><i :class="['fas', 'fa-fw', value ? icon : secondaryIcon]"></i></span>
    <slot></slot>
  </a>
</template>

<script>
export default {
  name: "SettingToggle",
  props: {
    name: String,
    icon: String,
    iconAlt: String,
    defaultValue: Boolean,
    locked: Boolean,
  },
  emits: ["updated"],
  data: function () {
    return {
      secondaryIcon: null,
      value: true,
    };
  },
  watch: {
    defaultValue: function () {
      if (this.locked || !(this.name in localStorage)) {
        this.restoreValue();
      }
    },
    locked: "restoreValue",
  },
  created: function () {
    this.secondaryIcon = this.iconAlt || this.icon;

    this.restoreValue();
  },
  methods: {
    restoreValue: function () {
      if (!this.locked && this.name in localStorage) {
        this.value = JSON.parse(localStorage[this.name]);
      } else {
        this.value = this.defaultValue;
      }

      this.$emit("updated", this.value);
    },
    toggleSetting: function () {
      this.value = !this.value;
      if (this.value === this.defaultValue) {
        localStorage.removeItem(this.name);
      } else {
        localStorage[this.name] = this.value;
      }
      this.$emit("updated", this.value);
      if (document.activeElement !== this.$el) {
        document.activeElement?.blur();
      }
    },
  },
};
</script>
