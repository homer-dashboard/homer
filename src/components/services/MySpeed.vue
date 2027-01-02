<template>
  <Generic :item="item" :badges="badges">
    <template v-if="speedtest && !serverError" #subtitle>
      <i class="fas fa-arrow-down"></i> {{ download }} |
      <i class="fas fa-arrow-up"></i> {{ upload }} |
      <i class="fas fa-stopwatch"></i> {{ ping }}
    </template>
  </Generic>
</template>

<script>
import service from "@/mixins/service.js";
import { displayLatency, displayRate } from "@/utils/format.js";

const BYTES_PER_MEGABIT = 125000;

export default {
  name: "MySpeed",
  mixins: [service],
  data: () => ({
    speedtest: null,
    serverError: null,
  }),
  computed: {
    badges() {
      return [this.connectionBadge()];
    },
    download: function () {
      return displayRate(this.speedtest.download * BYTES_PER_MEGABIT, "bit");
    },
    upload: function () {
      return displayRate(this.speedtest.upload * BYTES_PER_MEGABIT, "bit");
    },
    ping: function () {
      return displayLatency(this.speedtest.ping, 0);
    },
  },
  methods: {
    fetchData: function () {
      return this.load(
        this.fetch("/api/speedtests?hours=720", {
          headers: { password: this.item.password },
        }).then((speedtests) => {
          this.speedtest = speedtests.find(({ error }) => !error);
        }),
      );
    },
  },
};
</script>
