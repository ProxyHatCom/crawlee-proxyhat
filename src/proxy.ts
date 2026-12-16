import { assertCityHasRegion } from "./resolve.js";
import { buildConnectionUrl, type ConnectionTargeting, type ProxyProtocol } from "proxyhat";

/** Minimal shape of a Crawlee `Request` — structurally compatible with the real one. */
export interface CrawleeRequestLike {
  url?: string;
  label?: string;
  userData?: Record<string, unknown>;
}

export interface ResolvedCredentials {
  /** Sub-user gateway login (`proxy_username`). */
  username: string;
  /** Sub-user gateway password (`proxy_password`). */
  password: string;
}

export interface NewUrlFunctionOptions {
  /** `http` (port 8080, default) or `socks5` (port 1080). */
  protocol?: ProxyProtocol;
  /** Base targeting applied to every request (country / region / city / filter / sticky). */
  targeting?: ConnectionTargeting;
  /**
   * Per-request targeting override. Receives the Crawlee `Request` (may be
   * undefined) and returns targeting merged over the base — e.g. pick a country
   * from the URL. Return `undefined` to use the base targeting unchanged.
   */
  perRequest?: (request: CrawleeRequestLike | undefined) => ConnectionTargeting | undefined;
  /**
   * Map each Crawlee session to one pinned residential IP (a ProxyHat sticky
   * session). Default `true`: requests sharing a Crawlee session id keep the same
   * exit IP until Crawlee retires that session, mirroring real user behaviour.
   * Set `false` for a fresh rotating IP on every request.
   */
  stickySessions?: boolean;
  /** Sticky TTL used when {@link stickySessions} is on and no explicit `sticky` is set. Default `"30m"`. */
  stickyTtl?: string;
}

/** The function Crawlee's `ProxyConfiguration` calls to pick a proxy URL. */
export type NewUrlFunction = (
  sessionId?: string | number,
  options?: { request?: CrawleeRequestLike },
) => string;

/**
 * Build a Crawlee-compatible `newUrlFunction` that returns ProxyHat gateway URLs.
 *
 * - **Rotating (no session id):** a fresh residential IP per connection.
 * - **Sticky (session id + `stickySessions`):** the first URL minted for a
 *   session is cached and reused, so every request on that Crawlee session exits
 *   from the same IP. When Crawlee retires the session it stops asking, so the IP
 *   is naturally dropped.
 */
export function createNewUrlFunction(
  credentials: ResolvedCredentials,
  options: NewUrlFunctionOptions = {},
): NewUrlFunction {
  const sticky = options.stickySessions !== false;
  const cache = new Map<string | number, string>();

  return function newUrl(sessionId, callOptions): string {
    const targeting: ConnectionTargeting = {
      ...options.targeting,
      ...(options.perRequest?.(callOptions?.request) ?? {}),
    };

    assertCityHasRegion(targeting, "crawlee-proxyhat");

    if (sticky && sessionId) {
      const cached = cache.get(sessionId);
      if (cached) return cached;
      const url = buildConnectionUrl({
        username: credentials.username,
        password: credentials.password,
        protocol: options.protocol,
        ...targeting,
        sticky: targeting.sticky ?? options.stickyTtl ?? "30m",
      });
      cache.set(sessionId, url);
      return url;
    }

    // Rotating: reuse a stable username so the gateway hands out a fresh IP per
    // connection. Drop any inherited `sticky` so we never pin an IP here.
    const { sticky: _sticky, ...rotating } = targeting;
    return buildConnectionUrl({
      username: credentials.username,
      password: credentials.password,
      protocol: options.protocol,
      ...rotating,
    });
  };
}
