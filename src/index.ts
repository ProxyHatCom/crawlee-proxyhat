import { ProxyConfiguration } from "crawlee";
import { createNewUrlFunction, type NewUrlFunctionOptions } from "./proxy.js";
import { resolveCredentials, type CredentialOptions } from "./resolve.js";

export type { CrawleeRequestLike, NewUrlFunction, NewUrlFunctionOptions, ResolvedCredentials } from "./proxy.js";
export type { CredentialOptions } from "./resolve.js";
export { createNewUrlFunction } from "./proxy.js";
export { resolveCredentials } from "./resolve.js";

export interface ProxyHatProxyConfigurationOptions extends CredentialOptions, NewUrlFunctionOptions {}

/**
 * Create a Crawlee {@link ProxyConfiguration} that routes every request through
 * ProxyHat residential proxies.
 *
 * ```ts
 * import { CheerioCrawler } from "crawlee";
 * import { createProxyHatProxyConfiguration } from "crawlee-proxyhat";
 *
 * const proxyConfiguration = await createProxyHatProxyConfiguration({
 *   apiKey: process.env.PROXYHAT_API_KEY,
 *   targeting: { country: "us" },
 * });
 *
 * const crawler = new CheerioCrawler({ proxyConfiguration });
 * await crawler.run(["https://example.com"]);
 * ```
 *
 * With `useSessionPool` (Crawlee's default for most crawlers) each session is
 * pinned to one residential IP; blocked sessions are retired by Crawlee and the
 * IP rotates away automatically. Pass `stickySessions: false` for a fresh IP on
 * every request.
 */
export async function createProxyHatProxyConfiguration(
  options: ProxyHatProxyConfigurationOptions = {},
): Promise<ProxyConfiguration> {
  const credentials = await resolveCredentials(options);
  const newUrlFunction = createNewUrlFunction(credentials, options);
  return new ProxyConfiguration({ newUrlFunction });
}
