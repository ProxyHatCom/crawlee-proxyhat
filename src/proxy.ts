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
 * - **`stickySessions: false`:** a fresh residential IP per connection.
 * - **Sticky (default), Crawlee 3:** the first URL minted for a session id is
 *   cached and reused, so every request on that session exits from the same IP.
 *   Requests without a session rotate.
 * - **Sticky (default), Crawlee 4:** Crawlee calls with no arguments and keeps
 *   the returned URL on the session itself; each call mints a fresh unique sid,
 *   giving one sticky IP per Crawlee session.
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

    // Crawlee 3 passes an explicit undefined for sessionless requests.
    if (sticky && (sessionId !== undefined || arguments.length === 0)) {
      const build = () =>
        buildConnectionUrl({
          username: credentials.username,
          password: credentials.password,
          protocol: options.protocol,
          ...targeting,
          sticky: targeting.sticky ?? options.stickyTtl ?? "30m",
        });
      if (sessionId === undefined) {
        // Crawlee 4 calls `newUrlFunction()` with no arguments and stores the
        // returned ProxyInfo on the session itself, so a fresh unique sid per
        // call is already one sticky IP per Crawlee session.
        return build();
      }
      // Crawlee 3 passes the session id: cache so every request on that session
      // reuses the same URL (same sid, same IP).
      const cached = cache.get(sessionId);
      if (cached) return cached;
      const url = build();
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
