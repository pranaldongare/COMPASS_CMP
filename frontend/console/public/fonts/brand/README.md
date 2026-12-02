# The brand typeface (SPARC)

Put the organisation's licensed font files here at deployment, never in the
repository (they are ignored by git). Then:

1. Copy `fonts.css.example` to `fonts.css` beside it, and adjust the file names
   and weights to the files you have. Use `.woff2` where you can.
2. Set `BRAND_FONT_FAMILY` in this app's environment to the family name used in
   `fonts.css` (for example `SamsungOne`), and restart the app.

Unset, or with the files missing, the app uses Inter as before. The files are
served from this site, so the Content-Security-Policy needs no change.

Do the same in both apps (`frontend/console` and `frontend/portal`).
For PDFs and emails, see `docs/operations/configuration.md` (Brand font).
