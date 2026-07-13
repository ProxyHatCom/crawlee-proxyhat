/**
 * Minimal Crawlee + ProxyHat example.
 *
 *   PROXYHAT_API_KEY=ph_xxx npx tsx examples/basic.ts
 *
 * Every request exits from a US residential IP; each Crawlee session keeps its
 * own sticky IP until it gets retired.
 */
import { CheerioCrawler } from "crawlee";
import { createProxyHatProxyConfiguration } from "crawlee-proxyhat";

const proxyConfiguration = await createProxyHatProxyConfiguration({
  apiKey: process.env.PROXYHAT_API_KEY,
  targeting: { country: "us" },
});

const crawler = new CheerioCrawler({
  proxyConfiguration,
  async requestHandler({ request, $, proxyInfo }) {
    console.log(`${request.url} via ${proxyInfo?.url ?? "?"} — title: ${$("title").text()}`);
  },
});

await crawler.run(["https://httpbin.org/ip"]);
