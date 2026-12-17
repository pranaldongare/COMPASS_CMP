/**
 * The HTTP client. One place that knows how to talk to the API.
 *
 * Four things happen here so that no component has to think about them:
 *
 * 1. **Credentials travel.** The session is an HttpOnly cookie, so `withCredentials`
 *    is on for every request and the token is never touched by JavaScript.
 * 2. **CSRF is automatic.** Unsafe verbs get the double-submit header, read from
 *    the readable CSRF cookie. Forgetting it once produces a 403 that looks like
 *    a permissions bug and wastes an afternoon.
 * 3. **Errors are normalised.** Every failure becomes an `ApiError` with the
 *    server's code, field and request id, so no component parses a response body.
 * 4. **401 is handled once.** A dead session redirects to sign-in from here,
 *    rather than from thirty different catch blocks.
 */

import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import { ApiError, type ApiErrorBody, networkError } from "@/lib/errors";
import { config } from "@/lib/config";
import { decryptDeep, hasSealed } from "@/lib/dkms";
import { DEV_CLIENT_HEADER, DEV_CODES_ON, devClientId } from "@/lib/dev/dev-client";

const UNSAFE_METHODS = new Set(["post", "put", "patch", "delete"]);

/** How long a multipart upload may take: a 25 MB file on a slow connection,
 *  then the server's work on it, which for a full list is every row sealed
 *  and stored before it answers. */
export const UPLOAD_TIMEOUT_MS = 180_000;

/** Read a cookie by name. Only used for the CSRF cookie, which is deliberately
 *  script-readable - that is the whole mechanism. */
function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name.replace(/([.*+?^${}()|[\]\\])/g, "\\$1")}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

/** Called when the server says the session is gone. Set by the auth provider so
 *  this module does not need to import React or the router. */
let onUnauthenticated: (() => void) | null = null;

export function setUnauthenticatedHandler(handler: (() => void) | null): void {
  onUnauthenticated = handler;
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * The API base a browser on this page can actually reach.
 *
 * `/api` - the default - is this portal's own origin, which Next forwards to
 * the API server-side (`API_ORIGIN`), so it works however the page was
 * opened. An absolute `NEXT_PUBLIC_API_URL` on a loopback host does not: a
 * page opened at `http://<ip>:3000` from another computer asks *that*
 * computer's `localhost:8000`, where nothing is listening, and every request
 * fails with "Could not reach the server" while the API sits idle. That
 * combination can never work, so it falls back to `/api` and says why once.
 * Any other absolute URL - a real API host - is used exactly as configured.
 */
export function reachableApiBase(apiUrl: string, pageHost: string | undefined): string {
  if (!pageHost || !/^https?:\/\//i.test(apiUrl)) return apiUrl;
  let target: URL;
  try {
    target = new URL(apiUrl);
  } catch {
    return apiUrl;
  }
  if (LOOPBACK.has(target.hostname) && !LOOPBACK.has(pageHost)) {
    if (!warnedAboutBase) {
      warnedAboutBase = true;
      console.warn(
        `[api] NEXT_PUBLIC_API_URL is ${apiUrl}, but this page was opened at ${pageHost}: ` +
          `a browser here cannot reach the API's localhost. Using /api (forwarded by ` +
          `this portal to API_ORIGIN) instead. Remove NEXT_PUBLIC_API_URL to silence this.`,
      );
    }
    return "/api";
  }
  return apiUrl;
}
let warnedAboutBase = false;

export const http: AxiosInstance = axios.create({
  baseURL: reachableApiBase(
    config.apiUrl,
    typeof window === "undefined" ? undefined : window.location.hostname,
  ),
  withCredentials: true,
  timeout: 30_000, // never infinite: a hung request is a spinner nobody can cancel
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  // Cursors and filters can contain characters axios would otherwise mangle.
  paramsSerializer: { indexes: null },
});

/**
 * An absolute link to an API path, for an `<a href>` the browser follows
 * itself (a download) rather than a request through `http`. Built on the same
 * base as the client, so the loopback fallback applies here too.
 */
export function apiHref(path: string): string {
  const base = http.defaults.baseURL ?? config.apiUrl;
  return `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/* ------------------------------------------------------------------ request */
http.interceptors.request.use((request: InternalAxiosRequestConfig) => {
  const method = (request.method ?? "get").toLowerCase();

  if (UNSAFE_METHODS.has(method)) {
    const token = readCookie(config.csrfCookie);
    if (token) request.headers.set(config.csrfHeader, token);
  }

  // Correlates this request with the server's log line for it.
  request.headers.set("X-Request-ID", requestId());

  // Development only: lets the one-time-code popup show a code in the tab
  // that asked for it and nowhere else. See lib/dev/dev-client.ts.
  if (DEV_CODES_ON) {
    const tab = devClientId();
    if (tab) request.headers.set(DEV_CLIENT_HEADER, tab);
  }

  // Let the browser set the boundary for multipart uploads. And give an upload
  // longer than the default: a 25 MB file over a slow connection cannot finish
  // in 30 seconds, and the person would be told it timed out while it was
  // still sending. Still never infinite.
  if (request.data instanceof FormData) {
    request.headers.delete("Content-Type");
    request.timeout = Math.max(request.timeout ?? 0, UPLOAD_TIMEOUT_MS);
  }

  return request;
});

/* ----------------------------------------------------------------- response */
http.interceptors.response.use(
  // Personal columns arrive sealed - `SE::…` - and this is the portal's side
  // of the arrangement: every JSON body is walked once, every sealed value in
  // it is opened in one call to this origin's /dkms/decrypt, and the page
  // never learns any of that happened. Files and empty bodies pass straight
  // through. See lib/dkms/deep.ts for why it is done here and not per page.
  async (response) => {
    const type = String(response.headers?.["content-type"] ?? "");
    if (response.data && type.includes("application/json") && hasSealed(response.data)) {
      response.data = await decryptDeep(response.data);
    }
    return response;
  },
  async (error: AxiosError<{ error?: ApiErrorBody }>) => {
    if (!error.response) {
      // No answer reached this page. Say which URL was tried and the three
      // usual reasons, once per failure, in the console - never a body or a
      // value. The person sees the short message; whoever opens DevTools
      // sees what to change.
      const tried = `${error.config?.baseURL ?? ""}${error.config?.url ?? ""}`;
      console.error(
        `[api] no response from ${tried || "the API"} (${error.code ?? "network error"}). ` +
          `Usual causes: the API is not running or not reachable from this browser; ` +
          `NEXT_PUBLIC_API_URL points somewhere this browser cannot reach (leave it ` +
          `unset to use /api); or the API refused this origin under CORS (CORS_ORIGINS).`,
      );
      const message =
        error.code === "ECONNABORTED"
          ? "The request timed out. Try again."
          : "Could not reach the server.";
      return Promise.reject(networkError(message));
    }

    const { status } = error.response;
    // A file request (`responseType: "blob"`) gets its refusal as a Blob too:
    // read it back as the JSON it is, or the person is told "Request failed
    // with status code 422" instead of the server's sentence (2026-10-15).
    let data: { error?: ApiErrorBody } | undefined = error.response.data;
    if (typeof Blob !== "undefined" && (data as unknown) instanceof Blob) {
      try {
        data = JSON.parse(await (data as unknown as Blob).text()) as { error?: ApiErrorBody };
      } catch {
        data = undefined;
      }
    }
    const body: ApiErrorBody = data?.error ?? {
      code: "unexpected_response",
      message: error.message || "Request failed",
      request_id: (error.response.headers?.["x-request-id"] as string) ?? "-",
    };

    const apiError = new ApiError(status, body);

    // One redirect, from one place. `needsMfa` is excluded: the MFA screen is a
    // legitimate destination, not a lost session.
    if (apiError.isAuthError && !apiError.needsMfa && onUnauthenticated) {
      onUnauthenticated();
    }

    return Promise.reject(apiError);
  },
);

function requestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/* -------------------------------------------------------------------- verbs */
/**
 * For a request the page makes by itself - a count refreshed on a timer. The
 * API authenticates it as usual but does not count it as activity, so a tab
 * left open still reaches the idle timeout instead of polling itself awake.
 */
export const BACKGROUND: AxiosRequestConfig = { headers: { "X-CMP-Background": "1" } };

export async function apiGet<T>(url: string, cfg?: AxiosRequestConfig): Promise<T> {
  const { data } = await http.get<T>(url, cfg);
  return data;
}

export async function apiPost<T>(
  url: string,
  body?: unknown,
  cfg?: AxiosRequestConfig,
): Promise<T> {
  const { data } = await http.post<T>(url, body, cfg);
  return data;
}

export async function apiPut<T>(
  url: string,
  body?: unknown,
  cfg?: AxiosRequestConfig,
): Promise<T> {
  const { data } = await http.put<T>(url, body, cfg);
  return data;
}

export async function apiPatch<T>(
  url: string,
  body?: unknown,
  cfg?: AxiosRequestConfig,
): Promise<T> {
  const { data } = await http.patch<T>(url, body, cfg);
  return data;
}

export async function apiDelete<T>(url: string, cfg?: AxiosRequestConfig): Promise<T> {
  const { data } = await http.delete<T>(url, cfg);
  return data;
}

/** The name a download gives itself. `filename*` carries any language; the
 *  plain `filename` beside it is its stand-in, and all an older route sends. */
function downloadName(disposition: string): string {
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // A malformed escape: the plain name still serves.
    }
  }
  return disposition.match(/filename="?([^"]+)"?/)?.[1] ?? "download";
}

/**
 * Download a file the API returns as an attachment.
 *
 * Kept here rather than in a component because the interesting part is the
 * headers: exports carry a staleness warning and both the recorded and served
 * SHA-256, and a caller that ignores those is handing someone a file whose
 * provenance they cannot check.
 */
export async function apiDownload(
  url: string,
  /** Sent as a POST with this JSON body: a file asked for by a list too long
   *  for a URL (the consent records by ID, 2026-10-15). */
  body?: unknown,
): Promise<{
  blob: Blob;
  filename: string;
  generatedAt?: string;
  ageDays?: number;
  stalenessWarning?: string;
  recordedHash?: string;
  contentHash?: string;
}> {
  const response =
    body === undefined
      ? await http.get(url, { responseType: "blob" })
      : await http.post(url, body, { responseType: "blob" });
  const disposition = String(response.headers["content-disposition"] ?? "");

  return {
    blob: response.data as Blob,
    filename: downloadName(disposition),
    generatedAt: response.headers["x-export-generated-at"] as string | undefined,
    ageDays: response.headers["x-export-age-days"]
      ? Number(response.headers["x-export-age-days"])
      : undefined,
    stalenessWarning: response.headers["x-export-staleness-warning"] as string | undefined,
    recordedHash: response.headers["x-recorded-sha256"] as string | undefined,
    contentHash: response.headers["x-content-sha256"] as string | undefined,
  };
}

/** Build a query string, dropping empty values so `?status=` never reaches the
 *  API - it would be rejected as an unknown filter value rather than ignored. */
export function queryString(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : "";
}
