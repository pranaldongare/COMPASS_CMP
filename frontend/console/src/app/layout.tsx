import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";

import { Providers } from "@/providers";
import { BRAND_FONT_CSS, brandFontFamily, brandFontStyle } from "@/lib/brand-font";
import { config } from "@/lib/config";

// Inter, served from this site (2026-10-10): no font request leaves it, so the
// CSP's font-src stays 'self'.
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    // The product's name in every tab (SPARC, 2026-12-02); where a page gives no
    // title of its own, each app's own words (`tabTitle` in lib/config).
    default: config.tabTitle,
    template: `%s · ${config.productName}`,
  },
  description:
    "Consent management under the Digital Personal Data Protection Act 2023: " +
    "notices, purposes, consent artefacts and the audit trail behind them.",
  // This application handles personal data. It has no business appearing in a
  // search index, and a preview card would leak project names into link unfurls.
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  applicationName: config.productName,
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Not capped: a maximum-scale of 1 stops people zooming, and someone reading a
  // privacy notice on a phone is exactly who needs to.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141821" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Minted per request by the middleware. The theme script below is the one
  // piece of inline JavaScript this application ships, and the nonce is what
  // lets the CSP forbid every other one. Reading headers() also opts this
  // layout out of static rendering, which is correct: a nonce baked into a
  // cached page is a nonce an attacker knows.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // The brand typeface, when the deployment names one (lib/brand-font.ts).
  const brandFont = brandFontFamily(process.env.BRAND_FONT_FAMILY);

  return (
    <html
      lang="en"
      // The colour theme every page opens in (components/layout/tint.ts).
      data-tint="blue"
      suppressHydrationWarning
      style={brandFontStyle(brandFont)}
    >
      <head>
        {brandFont && <link rel="stylesheet" href={BRAND_FONT_CSS} />}
        {/* Applies the stored theme before first paint. Without it, a dark-mode
            user gets a white flash on every navigation. Inline and synchronous
            on purpose - a deferred script is too late to prevent the flash. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
(function () {
  try {
    var stored = localStorage.getItem('cmp-theme');
    var dark = stored ? stored === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (dark) document.documentElement.classList.add('dark');
  } catch (e) { /* private mode, blocked storage: fall back to light */ }
})();`,
          }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
