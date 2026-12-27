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
  name: "SpeedtestTracker",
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
      return this.rate(this.speedtest?.download);
    },
    upload: function () {
      return this.rate(this.speedtest?.upload);
    },
    ping: function () {
      return displayLatency(parseFloat(this.speedtest?.ping)) ?? "n/a";
    },
  },
  methods: {
    fetchData: function () {
      if (!this.item.apikey) {
        return this.load(
          this.fetch("/api/speedtest/latest").then((response) => {
            this.speedtest = response.data;
          }),
        );
      }

      const headers = {
        Authorization: `Bearer ${this.item.apikey}`,
        Accept: "application/json",
      };

      return this.load(
        this.fetch("/api/v1/results/latest?filter[status]=completed", {
          headers,
        }).then(({ data }) => {
          this.speedtest = data;
        }),
      );
    },
    rate: function (value) {
      const number = parseFloat(value);
      if (!Number.isFinite(number)) return "n/a";
      return displayRate(
        this.item.apikey ? number : number * BYTES_PER_MEGABIT,
        "bit",
      );
    },
  },
};
</script>
