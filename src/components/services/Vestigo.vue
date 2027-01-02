<template>
  <Generic
    :item="item"
    :subtitle="lastPlayed"
    :status="reachabilityStatus()"
    :badges="badges"
  />
</template>

<script>
import service from "@/mixins/service.js";

export default {
  name: "Vestigo",
  mixins: [service],
  data: () => ({
    stats: null,
    serverError: null,
  }),
  computed: {
    lastPlayed() {
      return this.stats?.last_played
        ? `Last played: ${this.stats.last_played}`
        : null;
    },
    badges() {
      const { week_hours: week, streak_days: streak } = this.stats ?? {};
      return [
        {
          key: "week",
          label: "Hours played this week",
          value: week ? `${week}h` : null,
          tone: "info",
          cap: false,
        },
        {
          key: "streak",
          label: "Days played in a row",
          value: streak ? `${streak}d` : null,
          tone: "success",
          cap: false,
        },
      ];
    },
  },
  methods: {
    fetchData() {
      // A server without a password needs no token.
      const headers = this.item.apikey
        ? { Authorization: `Bearer ${this.item.apikey}` }
        : {};
      return this.load(
        this.fetch("/api/v1/widget", { headers }).then(
          (stats) => {
            this.stats = stats;
          },
          (error) => {
            this.stats = null;
            throw error;
          },
        ),
      );
    },
  },
};
</script>
