# crawlee-proxyhat

Route [Crawlee](https://crawlee.dev) crawlers through [ProxyHat](https://proxyhat.com?utm_source=github&utm_medium=readme&utm_campaign=crawlee) residential proxies — rotating IPs, geo-targeting, and sticky sessions mapped to Crawlee's own session pool.

[![CI](https://github.com/ProxyHatCom/crawlee-proxyhat/actions/workflows/ci.yml/badge.svg)](https://github.com/ProxyHatCom/crawlee-proxyhat/actions/workflows/ci.yml)
[![Compatible with Crawlee latest](https://github.com/ProxyHatCom/crawlee-proxyhat/actions/workflows/compat.yml/badge.svg)](https://github.com/ProxyHatCom/crawlee-proxyhat/actions/workflows/compat.yml)
[![npm](https://img.shields.io/npm/v/crawlee-proxyhat)](https://www.npmjs.com/package/crawlee-proxyhat)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> [!TIP]
> **Recommended proxies — [ProxyHat](https://proxyhat.com?utm_source=github&utm_medium=readme&utm_campaign=crawlee&utm_content=callout) residential IPs.** Every feature in this package is tested end-to-end against ProxyHat and works great. First-class integration; also works with any proxy, or none.


## Why

Crawling at scale from datacenter IPs gets you blocked and rate-limited. This package plugs ProxyHat's residential IPs (50M+ across 150+ countries) into any Crawlee crawler through the first-class `ProxyConfiguration` API — a fresh IP per request by default, and one pinned IP per Crawlee session when you use the session pool. No boilerplate, works with `CheerioCrawler`, `PlaywrightCrawler`, `PuppeteerCrawler`, and the rest.

## Install

```bash
npm install crawlee-proxyhat
```

`crawlee` is a peer dependency — bring your own version (`>=3 <5`).

## Quick start

```ts
import { CheerioCrawler } from "crawlee";
import { createProxyHatProxyConfiguration } from "crawlee-proxyhat";

// An API key auto-selects an active residential sub-user:
const proxyConfiguration = await createProxyHatProxyConfiguration({
  apiKey: process.env.PROXYHAT_API_KEY,
  targeting: { country: "us" },
});

const crawler = new CheerioCrawler({ proxyConfiguration });
await crawler.run(["https://example.com"]);
```

Get an API key at [proxyhat.com](https://proxyhat.com?utm_source=github&utm_medium=readme&utm_campaign=crawlee).

## Credentials

Pass them explicitly or via environment variables — options win over env:

| Option | Env var | Notes |
|---|---|---|
| `apiKey` | `PROXYHAT_API_KEY` | Auto-selects an active sub-user with remaining traffic |
| `subUser` | `PROXYHAT_SUBUSER` | Pick a specific sub-user by uuid or name (with an API key) |
| `username` | `PROXYHAT_USERNAME` | Explicit gateway `proxy_username` (skips the API) |
| `password` | `PROXYHAT_PASSWORD` | Explicit gateway `proxy_password` |

## Targeting

```ts
const proxyConfiguration = await createProxyHatProxyConfiguration({
  apiKey: process.env.PROXYHAT_API_KEY,
  protocol: "http", // or "socks5"
  targeting: {
    country: "us",      // ISO code or "any" (default)
    region: "california",
    city: "los_angeles",
    filter: "high",     // AI IP-quality tier
  },
  stickyTtl: "30m",     // sticky-session lifetime (default "30m")
});
```

### Sticky IP per Crawlee session

Most Crawlee crawlers enable the [session pool](https://crawlee.dev/js/docs/guides/session-management) by default. This package maps **each Crawlee session to one pinned ProxyHat residential IP**: every request on the same Crawlee session exits from the same IP (Crawlee 3 via the session id cache; Crawlee 4 keeps the minted URL on the session), mimicking a real user. When Crawlee retires a session (block detected, too many errors) it stops requesting that URL, so the IP rotates away on its own.

Want a fresh IP on **every** request instead? Turn stickiness off:

```ts
await createProxyHatProxyConfiguration({ apiKey, stickySessions: false });
```

### Per-request targeting

Choose targeting from the request itself:

```ts
await createProxyHatProxyConfiguration({
  apiKey: process.env.PROXYHAT_API_KEY,
  perRequest: (request) =>
    request?.url.includes("/de/") ? { country: "de" } : { country: "us" },
});
```

## Advanced: bring your own `ProxyConfiguration`

Need to combine ProxyHat with Crawlee's tiered proxies or your own logic? Use the lower-level helpers:

```ts
import { ProxyConfiguration } from "crawlee";
import { createNewUrlFunction, resolveCredentials } from "crawlee-proxyhat";

const credentials = await resolveCredentials({ apiKey: process.env.PROXYHAT_API_KEY });
const newUrlFunction = createNewUrlFunction(credentials, { targeting: { country: "us" } });

const proxyConfiguration = new ProxyConfiguration({ newUrlFunction });
```

## Parallel use

One session id per worker. Sticky sessions give each Crawlee session its own session id, which is what you want. Keep it to about 4-5 parallel requests per session id: one sid saturates at roughly that many tunnels and the gateway then refuses connections. Keep `maxConcurrency` in line with your session pool size, or set `stickySessions: false` (rotating, a fresh IP per request) for scraping and search at volume.

## How it works

`createProxyHatProxyConfiguration` resolves your gateway credentials once (via the official [`proxyhat`](https://www.npmjs.com/package/proxyhat) SDK), then returns a standard Crawlee `ProxyConfiguration` whose `newUrlFunction` builds a ProxyHat gateway URL per request. Crawlee 3 passes the session id, and the URL is cached per session (sticky IP). Crawlee 4 calls the function with no arguments and keeps the returned URL on the session itself, so each call mints a fresh unique sticky sid: still one pinned IP per Crawlee session. With `stickySessions: false` it reuses a stable username so the gateway hands out a fresh residential IP per connection. Note: in Crawlee 4 the `perRequest` hook receives `undefined` (Crawlee passes no request), so use per-request targeting only on Crawlee 3.

## More

- Connection grammar and gateway reference: <https://docs.proxyhat.com/connecting>
- Agent-oriented notes for this package: [AGENTS.md](./AGENTS.md)

## License

MIT © [ProxyHat](https://proxyhat.com)
