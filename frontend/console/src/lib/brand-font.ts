/**
 * The brand typeface (2026-12-02): SPARC's own font - Samsung's, at the
 * organisation's deployment - with Inter behind it.
 *
 * Configurable, and off until set:
 *
 *   BRAND_FONT_FAMILY=SamsungOne      (the app's environment; read per request,
 *                                      so a restart applies it - no rebuild)
 *   public/fonts/brand/fonts.css      (the @font-face rules for that family)
 *   public/fonts/brand/*.woff2        (the font files themselves)
 *
 * The files are never committed (.gitignore): the typeface is licensed to the
 * organisation, and the repository is not where its copies live. Served from
 * this site, so the CSP's font-src stays 'self'. A family that is set but whose
 * files are missing costs one failed request and falls back to Inter.
 */

/** Where the deployment's @font-face rules are served from. */
export const BRAND_FONT_CSS = "/fonts/brand/fonts.css";

/** The family name, or null when none is set or it is not a plain name. A
 *  value that could break out of the CSS it is written into is refused. */
export function brandFontFamily(raw: string | undefined | null): string | null {
  const name = (raw ?? "").trim();
  return /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/.test(name) ? name : null;
}

/** The inline style on <html> that puts the family first in `--font-sans`. */
export function brandFontStyle(family: string | null): Record<string, string> | undefined {
  return family ? { "--font-brand": `"${family}"` } : undefined;
}
