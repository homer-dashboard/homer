import { describe, expect, it } from "vitest";
import { firstMatch, matches } from "@/utils/search.js";

const groups = [
  { name: "Apps", items: [{ name: "Wiki" }, { name: "Jira", tag: "work" }] },
  { name: "Ops", items: [{ name: "Grafana", keywords: "metrics charts" }] },
  { name: 2024, items: [{ name: "Calendar", subtitle: "Family" }] },
];
const [apps, ops, year] = groups;

describe("matches", () => {
  it("matches everything without a search", () => {
    expect(matches(apps, apps.items[0], "")).toBe(true);
    expect(matches(apps, apps.items[0], undefined)).toBe(true);
  });

  it.each([
    ["a name", apps, apps.items[1], "JIRA"],
    ["a tag", apps, apps.items[1], "work"],
    ["keywords", ops, ops.items[0], "charts"],
    ["a subtitle", year, year.items[0], "family"],
    ["the group name, for all its services", ops, ops.items[0], "ops"],
    ["names that YAML reads as numbers", year, year.items[0], "2024"],
  ])("finds a service by %s, whatever the case", (_, group, item, filter) => {
    expect(matches(group, item, filter)).toBe(true);
  });

  it("leaves out services that match nowhere", () => {
    expect(matches(apps, apps.items[0], "jira")).toBe(false);
  });
});

describe("firstMatch", () => {
  it("returns the first match in the order of the configuration", () => {
    expect(firstMatch(groups, "a")).toBe(apps.items[0]);
    expect(firstMatch(groups, "metrics")).toBe(ops.items[0]);
  });

  it("returns nothing without a match or without services", () => {
    expect(firstMatch(groups, "zzz")).toBeUndefined();
    expect(firstMatch(undefined, "jira")).toBeUndefined();
    expect(firstMatch([{ name: "Empty" }], "empty")).toBeUndefined();
  });
});
