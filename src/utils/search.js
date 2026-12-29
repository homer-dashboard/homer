const FIELDS = ["name", "subtitle", "tag", "keywords"];

const contains = (entry, needle) =>
  FIELDS.some((key) => `${entry[key] ?? ""}`.toLowerCase().includes(needle));

export function matches(group, item, filter) {
  if (!filter) {
    return true;
  }
  const needle = filter.toLowerCase();
  return contains(group, needle) || contains(item, needle);
}

export function firstMatch(groups, filter) {
  for (const group of groups ?? []) {
    const item = (group.items ?? []).find((entry) =>
      matches(group, entry, filter),
    );
    if (item) {
      return item;
    }
  }
}
