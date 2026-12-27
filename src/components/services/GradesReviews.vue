<template>
  <Generic
    :item="item"
    :subtitle="ratingText"
    :status="reachabilityStatus()"
    :badges="badges"
  />
</template>

<script>
import service from "@/mixins/service.js";
import { displayCount } from "@/utils/format.js";

export default {
  name: "GradesReviews",
  mixins: [service],
  data: () => ({
    rating: null,
    reviews: null,
    needsReply: null,
    serverError: null,
  }),
  computed: {
    ratingText: function () {
      if (this.serverError || this.rating === null) {
        return null;
      }
      // One decimal, never rounded up: 4.66 reads 4.6.
      const rating = (Math.floor(this.rating * 10) / 10).toFixed(1);
      if (this.reviews === null) {
        return `${rating} ★`;
      }
      return `${rating} ★ · ${displayCount(this.reviews, "review")}`;
    },
    badges: function () {
      return [
        {
          key: "needsReply",
          label: "Reviews that need a reply",
          value: this.needsReply,
          tone: "warning",
        },
        this.connectionBadge(),
      ];
    },
  },
  methods: {
    fetchData: function () {
      if (!this.requireConfig("businessId")) {
        return;
      }
      const headers = { Accept: "application/json" };
      if (this.item.apikey) {
        headers.Authorization = `Bearer ${this.item.apikey}`;
      }
      const base = `/v1/companies/${encodeURIComponent(this.item.businessId)}`;

      return this.load(
        this.fetch(`${base}/stats`, { headers }).then(({ data }) => {
          this.rating = Number.isFinite(data?.average_rating)
            ? data.average_rating
            : null;
          this.reviews = data?.reviews_total ?? data?.total ?? null;
        }),
        this.isValueShown("needsReply")
          ? this.fetch(`${base}/reviews?needs_reply=true&limit=1`, {
              headers,
            }).then(({ meta }) => {
              this.needsReply = meta?.total ?? null;
            })
          : Promise.resolve(),
      );
    },
  },
};
</script>
