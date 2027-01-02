<template>
  <!-- Takes the `item.class` fallthrough, which themes match as an ancestor. -->
  <div
    ref="root"
    :class="{ 'is-hidden': !cardShown, 'is-ending': cardFold === 'ending' }"
  >
    <div class="card-wrapper">
      <div ref="card" class="card" :style="cardStyle">
        <div
          ref="content"
          class="card-content"
          :class="{
            'has-icon': $slots.icon || item.logo || item.icon,
            'has-lane': !!item.quick,
          }"
        >
          <a
            class="card-link"
            :href="resolveUrl(item.url)"
            :target="item.target"
            :aria-label="item.url ? item.name : null"
            rel="noreferrer"
          ></a>
          <Transition name="fade">
            <i
              v-if="cardFold === 'pinned'"
              class="fa-solid fa-thumbtack card-pin"
              aria-hidden="true"
            ></i>
          </Transition>
          <slot name="icon">
            <div v-if="item.icon" class="card-icon">
              <figure class="image">
                <Icon class="fa-fw" :icon="item.icon" />
              </figure>
            </div>
            <div v-else-if="item.logo" class="card-icon">
              <figure class="image">
                <Logo :src="item.logo" :alt="`${item.name} logo`" />
              </figure>
            </div>
          </slot>
          <div class="card-body">
            <p class="title">{{ item.name }}</p>
            <div
              v-if="item.subtitle || $slots.subtitle || subtitle"
              class="subtitle"
            >
              <template v-if="item.subtitle">{{ item.subtitle }}</template>
              <slot v-else name="subtitle">{{ subtitle }}</slot>
            </div>
          </div>
          <div v-if="$slots.badges || visibleBadges.length" class="card-badges">
            <slot name="badges">
              <!-- A link, or it would swallow the card click. -->
              <a
                v-for="badge in visibleBadges"
                :key="badge.key"
                class="badge"
                :class="badge.tone"
                :title="badge.label"
                :href="resolveUrl(item.url)"
                :target="item.target"
                tabindex="-1"
                rel="noreferrer"
              >
                {{ badge.text }}
              </a>
            </slot>
          </div>
          <div v-if="$slots.aside || status" class="card-aside">
            <slot name="aside">
              <div v-if="status" class="status" :class="status.state">
                {{ status.label }}
              </div>
            </slot>
          </div>
          <div v-if="item.quick || item.tag" class="card-lane">
            <p v-if="item.quick" class="quicklinks">
              <component
                :is="link.prompt ? 'button' : 'a'"
                v-for="(link, linkIndex) in item.quick"
                :key="linkIndex"
                :style="quickLinkStyle(link)"
                v-bind="quickLinkAttrs(link)"
              >
                <span v-if="link.icon"
                  ><Icon
                    style="font-size: 12px"
                    class="fa-fw"
                    :icon="link.icon" /></span
                >{{ link.name }}
              </component>
            </p>
            <div v-if="item.tag" class="tag-slot">
              <a
                class="tag"
                :class="item.tagstyle"
                :href="resolveUrl(item.url)"
                :target="item.target"
                tabindex="-1"
                aria-hidden="true"
                rel="noreferrer"
              >
                <strong class="tag-text">#{{ item.tag }}</strong>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
    <PromptDialog
      v-if="asking"
      :title="item.name"
      :label="prompt.label"
      :button="asking.name"
      @submit="openWith"
      @close="asking = null"
    />
  </div>
</template>

<script>
import { capCount } from "@/utils/format.js";
import { cancelFadeOut, fade, fadeOut, joined } from "@/utils/motion.js";
import resolveUrl from "@/utils/resolveUrl.js";
import Logo from "@/components/Logo.vue";
import Icon from "@/components/Icon.vue";
import PromptDialog from "@/components/PromptDialog.vue";
import theme from "@/mixins/theme.js";

const isEmpty = (badge) =>
  badge.value === "" ||
  badge.value === null ||
  badge.value === undefined ||
  (badge.value === 0 && !badge.showZero);

const badgeText = (badge) =>
  badge.cap === false ? badge.value : capCount(badge.value, badge.cap ?? 99);

export default {
  name: "Generic",
  components: {
    Logo,
    Icon,
    PromptDialog,
  },
  mixins: [theme],
  inject: {
    cardShown: { default: true },
    cardFold: { default: null },
    reportFade: { default: null },
  },
  props: {
    item: Object,
    subtitle: String,
    status: Object,
    badges: Array,
  },
  data: () => ({
    asking: null,
  }),
  computed: {
    cardStyle() {
      const background = this.themeVariant(
        this.item.background,
        `${this.item.name} background`,
      );
      return background ? { backgroundColor: background } : null;
    },
    visibleBadges() {
      const hidden = this.item.hide || [];
      return (this.badges ?? [])
        .filter((badge) => !hidden.includes(badge.key) && !isEmpty(badge))
        .map((badge) => ({ ...badge, text: badgeText(badge) }));
    },
    prompt() {
      const prompt = this.asking?.prompt;
      return typeof prompt === "string" ? { label: prompt } : prompt;
    },
  },
  watch: {
    cardShown: {
      handler(value) {
        if (value && this.cardFold !== "showing") {
          fade(this.$refs.root);
        }
      },
      flush: "post",
    },
    cardFold: {
      handler(fold, was) {
        if (fold === "ending") {
          return;
        }
        const hiding = was === "hiding" || was === "ending";
        const target = (hiding && this.faded) || this.foldTarget();
        this.faded = null;
        if (fold === "hiding") {
          this.fadeAway();
        } else if (fold === "showing" || (hiding && this.cardShown)) {
          fade(target);
        } else if (hiding) {
          cancelFadeOut(target);
        }
      },
      flush: "post",
    },
  },
  mounted() {
    if (this.cardFold === "hiding") {
      this.fadeAway();
    } else if (this.cardFold === "showing") {
      fade(this.foldTarget());
    }
  },
  methods: {
    resolveUrl,
    foldTarget() {
      return joined(this.$refs.card) ? this.$refs.content : this.$refs.root;
    },
    fadeAway() {
      this.faded = this.foldTarget();
      this.reportFade?.(fadeOut(this.faded));
    },
    quickLinkStyle(link) {
      const color = this.themeVariant(link.color, `${link.name} color`);
      return color ? `background-color:${color};` : null;
    },
    quickLinkAttrs(link) {
      return link.prompt
        ? {
            type: "button",
            "aria-haspopup": "dialog",
            onClick: () => (this.asking = link),
          }
        : {
            href: resolveUrl(link.url),
            target: link.target,
            rel: "noreferrer",
          };
    },
    openWith(value) {
      const { url, target } = this.asking;
      const input =
        this.prompt.encode === false ? value : encodeURIComponent(value);
      Object.assign(document.createElement("a"), {
        href: resolveUrl(url.replaceAll("{input}", () => input)),
        target: target ?? "",
        rel: "noreferrer",
      }).click();
    },
  },
};
</script>
