<template>
  <div
    v-if="config"
    id="app"
    :class="[
      `theme-${config.theme}`,
      `page-${currentPage}`,
      `fa-width-${config.defaults.iconWidth}`,
      isDark ? 'dark' : 'light',
      !config.footer ? 'no-footer' : '',
    ]"
  >
    <DynamicTheme v-if="config.colors" :themes="config.colors" />
    <div id="bighead">
      <section v-if="config.header" class="first-line">
        <div v-cloak class="container">
          <div class="logo">
            <a v-if="config.logo" href="#">
              <Logo :src="config.logo" alt="dashboard logo" />
            </a>
            <Icon v-if="config.icon" :icon="config.icon" />
          </div>
          <div class="dashboard-title">
            <span class="headline">{{ config.subtitle }}</span>
            <h1>{{ config.title }}</h1>
          </div>
        </div>
      </section>

      <Navbar
        v-show="showNavbar"
        ref="navbar"
        :open="showMenu"
        :links="config.links"
        @navbar-toggle="toggleMenu"
      >
        <DarkMode
          :default-value="config.defaults.colorTheme"
          @updated="switchTheme"
        />

        <SettingToggle
          name="vlayout"
          aria-label="Toggle layout"
          icon="fa-list"
          icon-alt="fa-columns"
          :default-value="config.defaults.layout == 'columns'"
          @updated="switchLayout"
        />

        <SearchInput
          v-if="showNavbar"
          class="navbar-item"
          :hotkey="searchHotkey()"
          @input="filter = $event"
          @search-open="navigateToFirstService"
          @search-cancel="filter = ''"
        />
      </Navbar>
    </div>
    <section id="main-section" class="section">
      <div v-cloak class="container">
        <ConnectivityChecker
          v-if="connectivityCheck"
          ref="checker"
          :update-interval-ms="config.connectivityCheck.updateIntervalMs"
          @network-status-update="onNetworkStatus"
        />

        <GetStarted v-if="configurationNeeded" />

        <div :key="dashboardKey">
          <!-- Optional messages -->
          <Message :item="config.message" />

          <!-- Unified layout -->
          <ServiceGroups
            ref="groups"
            :services="config.services"
            :columns="config.columns"
            :packed-columns="config.packedColumns"
            :proxy="config.proxy"
            :filter="shownFilter"
            :vertical="vlayout"
            :page="currentPage"
            :collapsible="config.collapsible"
            :collapsed-by-default="config.defaults.collapsed"
          >
            <GroupHeader
              v-if="shownFilter"
              ref="searchTitle"
              :group="{ name: shownFilter, icon: 'fas fa-search' }"
              class="column is-full group-title"
            />
          </ServiceGroups>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div class="container">
        <div
          v-if="config.footer"
          class="content has-text-centered"
          v-html="config.footer"
        ></div>
      </div>
    </footer>
  </div>
</template>

<script>
import { parse } from "yaml";
import merge from "lodash.merge";
import fetchOptions from "@/utils/fetchOptions.js";
import {
  conceal,
  fade,
  halt,
  rearrange,
  reveal,
  swap,
} from "@/utils/motion.js";
import { firstMatch } from "@/utils/search.js";

import Navbar from "./components/Navbar.vue";
import GetStarted from "./components/GetStarted.vue";
import ConnectivityChecker from "./components/ConnectivityChecker.vue";
import ServiceGroups from "./components/ServiceGroups.vue";
import GroupHeader from "./components/GroupHeader.vue";
import Message from "./components/Message.vue";
import SearchInput from "./components/SearchInput.vue";
import SettingToggle from "./components/SettingToggle.vue";
import DarkMode from "./components/DarkMode.vue";
import DynamicTheme from "./components/DynamicTheme.vue";
import Logo from "./components/Logo.vue";
import Icon from "./components/Icon.vue";

import defaultConfig from "./assets/defaults.yml?raw";

export default {
  name: "App",
  components: {
    Navbar,
    GetStarted,
    ConnectivityChecker,
    ServiceGroups,
    GroupHeader,
    Message,
    SearchInput,
    SettingToggle,
    DarkMode,
    DynamicTheme,
    Logo,
    Icon,
  },
  provide() {
    return {
      config: () => this.config,
      isDark: () => this.isDark,
    };
  },
  data: function () {
    return {
      loaded: false,
      currentPage: null,
      builds: 0,
      building: false,
      failed: false,
      dashboardKey: 0,
      configNotFound: false,
      config: null,
      offline: false,
      filter: "",
      shownFilter: "",
      settling: null,
      vlayout: true,
      isDark: null,
      requestedDark: null,
      requestedLayout: null,
      showMenu: false,
      closingMenu: false,
    };
  },
  computed: {
    configurationNeeded: function () {
      return (this.loaded && !this.config.services) || this.configNotFound;
    },
    showNavbar: function () {
      return this.config.navbar ?? Boolean(this.config.links);
    },
    connectivityCheck: function () {
      return (
        this.config.connectivityCheck?.enabled ??
        Boolean(this.config.connectivityCheck)
      );
    },
  },
  watch: {
    filter: function (value) {
      clearTimeout(this.settling);
      if (this.building) {
        this.shownFilter = value;
      } else if (value) {
        this.settling = setTimeout(() => this.showResults(value), 200);
      } else {
        this.showResults(value);
      }
    },
  },
  created: async function () {
    this.buildDashboard();
    window.onhashchange = this.buildDashboard;
    this.loaded = true;
    console.info(`Homer v${__APP_VERSION__}`);
  },
  beforeUnmount() {
    window.onhashchange = null;
  },
  methods: {
    searchHotkey() {
      if (this.config.hotkey && this.config.hotkey.search) {
        return this.config.hotkey.search;
      }
    },
    onNetworkStatus: function (offline) {
      const reconnected = this.offline && !offline;
      this.offline = offline;
      if (reconnected && this.failed) {
        this.buildDashboard();
      } else if (reconnected) {
        this.dashboardKey++;
      }
    },
    buildDashboard: async function () {
      if (this.showMenu && !this.closingMenu) {
        this.showMenu = false;
        halt(this.$refs.navbar.$el, "#main-section");
      }
      const build = ++this.builds;
      const page = window.location.hash.substring(1) || "default";
      const defaults = parse(defaultConfig);
      let config;
      let configNotFound = false;
      let failed = false;
      try {
        const configs = [await this.getConfig()];
        if (page !== "default") {
          configs.push(await this.getConfig(`assets/${page}.yml`));
        }
        configNotFound = configs.includes(null);
        config = Object.assign({}, ...configs, {
          defaults: Object.assign({}, ...configs.map((c) => c?.defaults)),
        });
      } catch (error) {
        console.log(error);
        failed = true;
        config = this.handleErrors("⚠️ Error loading configuration", error);
      }
      if (build !== this.builds) {
        return;
      }
      this.configNotFound = configNotFound;
      this.failed = failed;
      if (failed) {
        this.$refs.checker?.checkOffline();
      }
      this.currentPage = page;
      this.building = true;
      this.config = merge(defaults, config);
      this.$nextTick(() => (this.building = false));

      document.title =
        this.config.documentTitle ||
        [this.config.title, this.config.subtitle].filter(Boolean).join(" | ");

      if (this.config.stylesheet) {
        let stylesheet = "";
        let addtionnal_styles = this.config.stylesheet;
        if (!Array.isArray(this.config.stylesheet)) {
          addtionnal_styles = [addtionnal_styles];
        }
        for (const file of addtionnal_styles) {
          stylesheet += `@import "${file}";`;
        }
        this.createStylesheet(stylesheet);
      }

      await this.$nextTick();
      if (build === this.builds && this.config.scripts) {
        const scripts = Array.isArray(this.config.scripts)
          ? this.config.scripts
          : [this.config.scripts];
        for (const file of scripts) {
          this.createScript(file);
        }
      }
    },
    getConfig: function (source = "assets/config.yml", chain = []) {
      const { url, ...item } =
        typeof source === "string" ? { url: source } : source;
      const address = new URL(url, window.location.href).href;
      if (chain.includes(address)) {
        throw Error(`externalConfig loops back to ${url}`);
      }
      const options = fetchOptions({ item, init: { cache: "no-cache" } });
      const request = fetch(url, options).catch((error) => {
        throw Error(`Couldn't reach ${url}`, { cause: error });
      });

      return request.then((response) => {
        if (!chain.length && (response.status == 404 || response.redirected)) {
          return null;
        }

        if (!response.ok) {
          throw Error(`HTTP ${response.status} for ${url}`);
        }

        const that = this;
        return response
          .text()
          .then((body) => {
            if (chain.length && /^\s*<[!a-z]/i.test(body)) {
              throw Error(
                `externalConfig ${url} returned a web page, likely a login page`,
              );
            }
            return parse(body, { merge: true, maxAliasCount: 1000 });
          })
          .then(function (config) {
            if (
              chain.length &&
              (typeof config !== "object" || Array.isArray(config))
            ) {
              throw Error(
                `externalConfig ${url} didn't return a configuration`,
              );
            }
            if (config?.externalConfig) {
              return that.getConfig(config.externalConfig, [...chain, address]);
            }
            return config ?? {};
          });
      });
    },
    navigateToFirstService: function (target) {
      try {
        const service = firstMatch(this.config.services, this.filter);
        window.open(service.url, target || service.target || "_self");
      } catch {
        console.warn("fail to open service");
      }
    },
    toggleMenu: async function () {
      const navbar = this.$refs.navbar.$el;
      const drawer = () => navbar.querySelector(".navbar-start").offsetHeight;
      if (!this.showMenu) {
        this.showMenu = true;
        await this.$nextTick();
        reveal(navbar, drawer(), "#main-section");
      } else if (!this.closingMenu) {
        this.closingMenu = true;
        conceal(navbar, drawer(), "#main-section", async () => {
          this.showMenu = false;
          this.closingMenu = false;
          await this.$nextTick();
        });
      }
    },
    switchLayout: function (vertical) {
      const groups = this.$refs.groups?.$el;
      this.requestedLayout = vertical;
      this.restyle(groups ? [groups] : [], () => {
        this.vlayout = this.requestedLayout;
      });
    },
    switchTheme: function (dark) {
      if (dark !== this.requestedDark) {
        this.requestedDark = dark;
        this.restyle([...(this.$el.children ?? [])], () => {
          this.isDark = this.requestedDark;
        });
      }
    },
    restyle: function (targets, change) {
      if (this.building || !targets.length) {
        return change();
      }
      swap(targets, async () => {
        change();
        await this.$nextTick();
      });
    },
    showResults: function (value) {
      rearrange(async () => {
        const appearing = Boolean(value) && !this.shownFilter;
        this.shownFilter = value;
        await this.$nextTick();
        if (appearing) {
          fade(this.$refs.searchTitle.$el);
        }
      });
    },
    handleErrors: function (title, content) {
      return {
        message: {
          title: title,
          style: "is-danger",
          content: content,
        },
      };
    },
    createStylesheet: function (css) {
      let style = document.createElement("style");
      style.appendChild(document.createTextNode(css));
      document.head.appendChild(style);
    },
    createScript: function (src) {
      const script = document.createElement("script");
      script.src = src;
      if ([...document.scripts].some((entry) => entry.src === script.src))
        return;
      script.async = false;
      script.onerror = () => {
        script.remove();
        console.warn(`Couldn't load custom script: ${src}`);
      };
      document.head.appendChild(script);
    },
  },
};
</script>
