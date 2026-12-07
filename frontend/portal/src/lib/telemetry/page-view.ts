/**
 * One line per page load, safe to keep (ADR 0051).
 *
 * The proxy writes it to standard output: journald, then Loki for the console;
 * CloudWatch Logs for the portal. It says which page *pattern* was opened, how
 * the visitor arrived and what kind of browser it was, and nothing that could
 * name or follow anybody:
 *
 * - the path is reduced to its route pattern - a link's token, a record's
 *   UUID or any number becomes a placeholder, and the query string is dropped,
 *   because a consent link's token in a log is a credential in a log;
 * - the Referer is reduced to a category (direct, internal, search, other) and
 *   then forgotten;
 * - the User-Agent is reduced to families from fixed lists, as the API does;
 * - no address, cookie, session or account appears.
 *
 * Only a full page load is counted (`Sec-Fetch-Dest: document`). Next hides its
 * own navigation headers from the proxy, so a click between pages inside the
 * app cannot be told from a prefetch here; the API's figures count those.
 */

export type PageView = {
  event: "page.view";
  app: string;
  route: string;
  referrer: "direct" | "internal" | "search" | "other";
  browser: string;
  os: string;
  device: string;
  signed_in: boolean;
  outcome: "served" | "sign_in_redirect";
};

/** Path prefixes whose next segment is a capability token. */
const TOKEN_PREFIXES = [
  ["c"],
  ["ticket"],
  ["breach-notice"],
  ["retention"],
  ["rights", "nominations"],
] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAIN = /^[a-z][a-z0-9-]{0,39}$/;
const MAX_DEPTH = 6;

/** The route pattern: never a token, an id, or anything a person typed. */
export function routePattern(pathname: string): string {
  const parts = pathname
    .split("/")
    .filter(Boolean)
    .slice(0, MAX_DEPTH + 1);
  const out: string[] = [];
  for (let i = 0; i < parts.length && out.length < MAX_DEPTH; i++) {
    const part = parts[i]!;
    const afterToken = TOKEN_PREFIXES.some(
      (prefix) => prefix.length === i && prefix.every((p, j) => out[j] === p),
    );
    if (afterToken) out.push("[token]");
    else if (UUID.test(part)) out.push("[uuid]");
    else if (/^\d+$/.test(part)) out.push("[id]");
    else if (PLAIN.test(part)) out.push(part);
    else out.push("[x]");
  }
  return "/" + out.join("/");
}

const SEARCH_HOSTS = /(^|\.)(google|bing|duckduckgo|yahoo|yandex|baidu|ecosia)\./i;

export function referrerCategory(
  referer: string | null,
  ownHost: string,
): PageView["referrer"] {
  if (!referer) return "direct";
  let host: string;
  try {
    host = new URL(referer).host.toLowerCase();
  } catch {
    return "other";
  }
  if (host === ownHost.toLowerCase()) return "internal";
  if (SEARCH_HOSTS.test(host)) return "search";
  return "other";
}

const BOT =
  /bot\b|bot\/|crawl|spider|slurp|curl\/|wget\/|python-|httpx|aiohttp|go-http-client|okhttp|java\/|libwww|scrapy|headless|lighthouse|pingdom|uptime|monitor|blackbox|prometheus|facebookexternalhit|preview|axios\/|node-fetch|undici|postman|insomnia/i;

/** Families from fixed lists, as `cmp.infrastructure.traffic.classify`. */
export function classify(ua: string | null): {
  browser: string;
  os: string;
  device: string;
} {
  const s = (ua ?? "").slice(0, 512);
  const os = s.includes("Windows")
    ? "windows"
    : s.includes("Android")
      ? "android"
      : /iPhone|iPad|iPod/.test(s)
        ? "ios"
        : s.includes("CrOS")
          ? "chromeos"
          : /Mac OS X|Macintosh/.test(s)
            ? "macos"
            : /Linux|X11/.test(s)
              ? "linux"
              : "other";
  if (!s.trim() || BOT.test(s)) return { browser: "other", os, device: "bot" };
  const browser = /Edg\/|EdgA\/|EdgiOS\//.test(s)
    ? "edge"
    : /OPR\/|Opera/.test(s)
      ? "opera"
      : s.includes("SamsungBrowser/")
        ? "samsung"
        : /Firefox\/|FxiOS\//.test(s)
          ? "firefox"
          : /Chrome\/|CriOS\/|Chromium\//.test(s)
            ? "chrome"
            : s.includes("Safari/") && s.includes("Version/")
              ? "safari"
              : "other";
  const device =
    s.includes("iPad") ||
    s.includes("Tablet") ||
    (s.includes("Android") && !s.includes("Mobile"))
      ? "tablet"
      : /Mobi|iPhone|iPod/.test(s)
        ? "mobile"
        : "desktop";
  return { browser, os, device };
}

type Seen = {
  headers: { get(name: string): string | null };
  nextUrl: { pathname: string; host: string };
};

/** The line for this request, or null when it is not a page load. */
export function pageView(
  request: Seen,
  app: string,
  signedIn: boolean,
  outcome: PageView["outcome"],
): PageView | null {
  const h = request.headers;
  if (h.get("sec-fetch-dest") !== "document") return null;
  const purpose = `${h.get("sec-purpose") ?? ""} ${h.get("purpose") ?? ""}`;
  if (/prefetch|prerender/i.test(purpose)) return null;
  return {
    event: "page.view",
    app,
    route: routePattern(request.nextUrl.pathname),
    referrer: referrerCategory(h.get("referer"), request.nextUrl.host),
    ...classify(h.get("user-agent")),
    signed_in: signedIn,
    outcome,
  };
}

/** Written in production only; a developer's terminal has enough in it. */
export function logPageView(line: PageView | null): void {
  if (line && process.env.NODE_ENV === "production") {
    // Standard output is where the line is meant to go (journald / CloudWatch).
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(line));
  }
}
