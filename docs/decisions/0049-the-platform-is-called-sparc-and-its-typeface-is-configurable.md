# 0049: The platform is called SPARC, and its typeface is configurable

- Status: accepted
- Date: 2026-12-02

## Context

The product owner finalised the platform's name as **SPARC** (2026-12-02), in place of
COMPASS. They asked for it everywhere it applies, in the interface and in the messages.
They also asked for Samsung's fonts in place of the current ones.

The Samsung fonts are licensed to the organisation and are not publicly available:
they are not on Google Fonts or npm, and Samsung's sites cannot be reached from where
the platform is built. Their answers:

1. **The name is "SPARC" alone.** "Consent Management Platform" stays where it
   describes the product.
2. **Rename what people see, and the documentation.** Internal names stay.
3. **Make the font configurable.** The files are uploaded at the internal deployment.

## Decision

1. **SPARC everywhere people see the name.**
   - **Console and portal:** the product name (`NEXT_PUBLIC_PRODUCT_NAME` default),
     the lockup, browser tabs and help.
   - **Messages:** emails and SMS, through `ORGANISATION_NAME`'s default.
   - **Documents:** PDF metadata and the consent record's header, and the import
     template's sample row.
   - **Titles:** the API's and the key service's, Grafana's dashboards and folder,
     and the alert emails.
   - **Documentation.**
2. **The lockup is one colour.** It was two-tone, split after three letters
   (COM|PASS). That split does not suit SPARC.
3. **What does not change:**
   - **internal names:** the repository (`COMPASS_CMP`), the code packages (`cmp`),
     the database, the systemd units (`cmp-*`, `compass-*`), install paths
     (`/opt/compass`), and the monitoring token's issuer;
   - **the relay's CloudFormation policy descriptions:** AWS would replace the
     policies to change them.

   Renaming any of these is deployment work with no gain to anyone using the
   platform.
4. **The brand typeface is a setting, off until set.**
   - **Console and portal:**
     - `BRAND_FONT_FAMILY` names the family. It is read per request, so a restart
       applies it.
     - `public/fonts/brand/fonts.css` and its files supply it. They are served from
       the site, so the CSP is unchanged.
     - Inter follows it in the font list.
   - **Emails:** the family is named first in the font list, so a reader who has it
     installed sees it.
   - **PDFs:** `PDF_FONT_REGULAR` and `PDF_FONT_BOLD` are the brand's `.ttf` or
     `.otf` files. The Indian scripts stay Noto's.
   - **The files are never committed** (`.gitignore`). The licence is the
     organisation's, and the repository is not where copies of the files live.

## Consequences

- **Until the files are in place, nothing changes in how the platform looks.** It
  uses Inter, or Noto in PDFs.
- **A name that is set but whose files are missing** costs the browser one failed
  request, and the page falls back to Inter. Missing PDF font files stop startup
  instead, with the reason.
- **Existing deployments keep any `ORGANISATION_NAME` they already set.** The new
  default only applies where none was set.
