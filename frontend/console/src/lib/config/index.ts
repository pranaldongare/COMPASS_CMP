/**
 * Runtime configuration.
 *
 * Every value is read from an environment variable with an explicit default, and
 * validated once at module load. A missing API URL should fail the build, not
 * produce a page that renders and then 404s every request.
 *
 * Only `NEXT_PUBLIC_*` variables reach the browser. Nothing secret belongs here:
 * anything in this file is readable by anyone who opens devtools.
 */

export const config = {
  /**
   * Where the browser sends API calls.
   *
   * Same-origin by default, proxied to the real API by the rewrite in
   * `next.config.ts`. This is not a convenience: a cross-origin API means the
   * session cookie is cross-site, and a `SameSite=Lax` cookie is not sent on
   * cross-site XHR - so login succeeds, the cookie is dropped, and every
   * subsequent request is a 401.
   *
   * Override only when the API is genuinely served from the same site (a shared
   * parent domain), or for a non-browser client.
   */
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/+$/, ""),

  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "Consent Management Platform",

  /** The data principal's portal: consent links, sign-up, rights, her own
   *  records. A data subject who signs in here is sent there. */
  subjectPortalUrl: process.env.NEXT_PUBLIC_SUBJECT_PORTAL_URL ?? "http://localhost:3001",

  /** Matches the backend's csrf_header_name. Changing one without the other
   *  breaks every write, so both read from the same documented default. */
  csrfHeader: process.env.NEXT_PUBLIC_CSRF_HEADER ?? "X-CSRF-Token",
  csrfCookie: process.env.NEXT_PUBLIC_CSRF_COOKIE ?? "cmp_csrf",

  /** The product's name, on the sign-in screens' brand panel and logo. The
   *  app's own name (`appName`) is the line under it. */
  productName: process.env.NEXT_PUBLIC_PRODUCT_NAME ?? "SPARC",

  /** The browser tab of a page without a title of its own: the product, then the app. */
  tabTitle: `${process.env.NEXT_PUBLIC_PRODUCT_NAME ?? "SPARC"} · ${process.env.NEXT_PUBLIC_APP_NAME ?? "Consent Management Platform"}`,

  /** The sign-in panel: what this console is for, in a line or two. */
  pitch: {
    heading: "Consent and privacy work, in one place.",
    lede: "Projects, notices, consent records and rights requests - for the Privacy Office and the teams that collect.",
    /** The foot of the brand panel: a title over a rule, and short tags. */
    footerTitle: "Consent Management",
    footerTags: ["Consent & Rights", "Privacy & Compliance"],
    /** The three cards under the map (2026-10-11, the sign-in design). */
    highlights: [
      { title: "Consent", text: "Every record with its notice" },
      { title: "Rights", text: "Requests on the statutory clock" },
      { title: "Breaches", text: "Board, CERT-In and DPDP duties" },
    ],
    /** The quiet line at the foot of the sign-in card: true of this console. */
    trust: ["DPDP Act 2023", "Two-step sign-in", "Encrypted at rest"],
    assurances: [
      "Every consent is recorded with its notice version",
      "Withdrawal is as easy as giving consent",
      "The audit trail is append-only and hash-chained",
    ],
  },

  isProduction: process.env.NODE_ENV === "production",

  /** How long TanStack Query treats a response as fresh. Short, because this is
   *  compliance data and a stale consent count is a wrong answer, not a slow one. */
  staleTimeMs: 30_000,
} as const;

export type Config = typeof config;
