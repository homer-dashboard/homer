import { describe, expect, it, vi } from "vitest";
import resolveUrl from "@/utils/resolveUrl.js";

const at = (address) => vi.stubGlobal("location", new URL(address));

describe("resolveUrl", () => {
  it.each([
    ["http://192.168.1.10/", "//192.168.1.10:9000/admin?tab=1#top"],
    ["https://homer.lan:8443/sub/#page", "//homer.lan:9000/admin?tab=1#top"],
    ["http://[fd00::1]:8080/", "//[fd00::1]:9000/admin?tab=1#top"],
  ])("puts the hostname of %s before a port", (address, expected) => {
    at(address);
    expect(resolveUrl(":9000/admin?tab=1#top")).toBe(expected);
  });

  it.each([
    "https://example.com:9000/app",
    "//example.com:9000",
    "/app",
    "assets/app",
    "#page",
    ":port",
    "",
    "javascript:open(`//${location.hostname}:9000`)",
    undefined,
    null,
  ])("leaves %j as written", (url) => {
    expect(resolveUrl(url)).toBe(url);
  });
});
