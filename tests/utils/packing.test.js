import { describe, expect, it } from "vitest";
import { columnCount, pack } from "@/utils/packing.js";

describe("columnCount", () => {
  it.each([
    ["3", 3],
    [4, 4],
    ["1", 1],
    ["12", 12],
    ["5", 0],
    ["auto", 0],
    ["0", 0],
    ["-2", 0],
    ["2.5", 0],
    [undefined, 0],
  ])("reads %s as %s columns", (columns, count) => {
    expect(columnCount(columns)).toBe(count);
  });
});

describe("pack", () => {
  it("puts each weight in the shortest stack so far, the first one on a tie", () => {
    expect(pack([6, 2, 2, 2], 3)).toEqual([0, 1, 2, 1]);
  });

  it("leaves nothing to stack without weights", () => {
    expect(pack([], 3)).toEqual([]);
  });
});
