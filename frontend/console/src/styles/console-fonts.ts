/**
 * The console's one face, Figtree, served from this site so the CSP's font-src
 * stays 'self' (2026-12-24, the user's order: one font on every page). The
 * sidebar, the pages, the tables, the dialogs and the sign-in pages all use it.
 * Named in styles/console-theme.css. Imported by the app layout and the sign-in
 * frame, because the root layout is shared with the portal.
 */
import "@fontsource-variable/figtree";
