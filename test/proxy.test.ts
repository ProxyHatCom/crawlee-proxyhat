import { describe, expect, it } from "vitest";
import { createNewUrlFunction } from "../src/proxy.js";

const creds = { username: "user", password: "pass" };

describe("createNewUrlFunction", () => {
  it("rotates a fresh IP (no sid) when there is no session id", () => {
    const newUrl = createNewUrlFunction(creds, { targeting: { country: "us" } });
    const url = newUrl();
    expect(url).toContain("gate.proxyhat.com:8080");
    expect(url).toContain("country-us");
    expect(url).not.toContain("-sid-");
  });

  it("pins one sticky IP per Crawlee session id", () => {
    const newUrl = createNewUrlFunction(creds, { targeting: { country: "us" } });
    const a1 = newUrl("session-A");
    const a2 = newUrl("session-A");
    const b1 = newUrl("session-B");
    expect(a1).toContain("-sid-");
    expect(a1).toContain("-ttl-30m");
    expect(a1).toBe(a2); // same session -> same pinned IP
    expect(a1).not.toBe(b1); // different session -> different sticky id
  });

  it("respects a custom stickyTtl", () => {
    const newUrl = createNewUrlFunction(creds, { targeting: { country: "de" }, stickyTtl: "12h" });
    expect(newUrl("s")).toContain("-ttl-12h");
  });

  it("never pins an IP when stickySessions is false", () => {
    const newUrl = createNewUrlFunction(creds, { stickySessions: false, targeting: { country: "us" } });
    expect(newUrl("session-A")).not.toContain("-sid-");
  });

  it("applies per-request targeting over the base", () => {
    const newUrl = createNewUrlFunction(creds, {
      targeting: { country: "us" },
      stickySessions: false,
      perRequest: (request) => (request?.url?.includes("/de/") ? { country: "de" } : undefined),
    });
    expect(newUrl(undefined, { request: { url: "https://x.com/de/page" } })).toContain("country-de");
    expect(newUrl(undefined, { request: { url: "https://x.com/us/page" } })).toContain("country-us");
  });

  it("supports the socks5 protocol and port", () => {
    const newUrl = createNewUrlFunction(creds, { protocol: "socks5", targeting: { country: "us" } });
    const url = newUrl();
    expect(url.startsWith("socks5://")).toBe(true);
    expect(url).toContain(":1080");
  });
});

describe("city requires region", () => {
  it("rejects a city without a region", () => {
    const newUrl = createNewUrlFunction(creds, { targeting: { country: "us", city: "los_angeles" } });
    expect(() => newUrl()).toThrow(/requires `region`/);
  });
});
