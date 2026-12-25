# Console UX audit and redesign, 2026-12-23

[Reviews](README.md)

A page-by-page review of the staff console (`frontend/console`) on `beta-launch`.
The redesign it led to touches only the frontend. It changed no API, schema,
permission or backend service. Every page keeps its data, calls and actions;
what changed is how they are laid out and read.

The audit was done against the demo data set (16 staff across the nine roles,
12 data principals, consents, imports, notices, rights requests), signed in as
each role in turn. Validation was by screenshot at 1280×800, 820×1180 and
390×844. The unit and end-to-end suites were not run. The Playwright visual
baselines in `e2e/__screenshots__` will not match the new look and need
regenerating.

## What was wrong, across the console

These problems showed up on many pages. Most fixes were made once, in the
shell, the list component or the console stylesheet, rather than page by page.

| # | Finding | Where | Fix |
|---|---|---|---|
| 1 | Two tab styles: a grey segmented tray on Analytics and Notices, underlined tabs on every record page | `Tabs` | Underlined everywhere (`layout="underline"` on the two list pages) |
| 2 | References, hashes and counts broke mid-token in tables ("SEC-2026-" / "0309", "1 /" / "500"); status chips wrapped onto two lines | Tables | `nowrap` on mono, tabular and chip content inside `td` |
| 3 | Side-card term lists had a fixed 9rem term column, so values wrapped badly ("23 Dec 2026," / "22:10", a SHA's last two characters alone on a line) | `DescriptionList` in 20rem side cards | Term column sized to its longest term, up to 11rem |
| 4 | Large tinted callouts above lists, the whole paragraph in the tone's colour | Collection sites, Consent links, Imports, Message templates, Employee check, Notice templates, record pages | Tighter padding and rounder corners; title keeps the tone, body reads as text |
| 5 | Eyebrow kicker ("Oversight", "Your work") on some destination pages only, repeating the rail | Audit trail, Message templates, My tasks | Kicker shown only on the dashboard greeting and on record pages |
| 6 | Pages with no description | Analytics, Retention, Retention actions, Training | One-line purpose added to each |
| 7 | Audit trail filters were an eight-field boxed form unlike every other list | Audit trail | Search and "About" up front; the six narrowing selects behind "More filters (n)", open on their own when one is set |
| 8 | Lists with many filters ran to two or three rows of pills | Consents, Exports, Rights requests | First four inline, the rest behind "More filters (n)", kept mounted so values persist |
| 9 | Empty states drew a decorative grid; Retention actions' empty state floated without a card | All empty states | Grid removed; the floating one put on a card |
| 10 | Settings forms at different widths | DataVault, Employee check (2/3), Portal address (full) | All at `max-w-2xl` |
| 11 | Dashboard: flat or all-zero sparklines; an odd queue card left a half-width hole; "Clear: …" read as a stray line | Dashboard, every role | Sparkline only when the series varies; an odd last queue spans the row; the clear line says "Nothing waiting in …" with a tick |
| 12 | Imports rows tinted amber end to end | Imports | Amber mark on the row's leading edge; the "Partial" chip carries the meaning |
| 13 | Profile "Change" name button dropped under the name, indented by its own padding | My profile | Name and button on one row |
| 14 | Phone dashboard: one figure per screen | Dashboard at 390px | Two figures to a row, trend line hidden at that width |

## The design system

All in `src/styles/console-theme.css`, imported from the console's
`utilities.css`. It overrides tokens under `:root:not(.dark)` and `:root.dark`,
so the shared stylesheets (`frontend/shared-files.txt`) stay byte-identical with
the portal.

- **Surfaces.** The page is a cool grey (`#f3f6fb`; dark `#101317`). Cards are
  white with a 1px `#e1e6ee` border, a 1rem radius and a faint shadow.
- **Accent.** One blue, `#1a5fd0` (dark `#8ab4f8`), with a subtle fill
  `#dce7fb` for the selected nav item, page chips and tonal icons.
- **Type.** Page titles 1.625rem (1.875rem for the dashboard greeting), record
  titles 1.5rem, table heads in sentence case at 0.75rem.
- **Density.** Table cells 0.625rem vertical padding. The last row has no rule,
  because the card's edge closes it.
- **Icons.** Monochrome in the rail. Tonal (accent-subtle) on record headers;
  neutral grey tiles on fact cells.
- **Status.** Chips stay the shared `Badge` and `StatusBadge`, never wrapped.
  Warning tops on tiles become a warning border, not an inset bar.

## Information architecture

The routes and the server-owned `nav` keys are unchanged. Each role sees the
same destinations as before, in the same order.

- **Top bar** (new): drawer or fold button, the SPARC lockup, a pill search that
  opens the command palette (Ctrl K / ⌘K), help, notifications (for roles that
  have them) and the user menu.
- **Rail**: on the page background, not a white panel. The first group has no
  heading; the rest have small collapsible sentence-case headings. The current
  page is a tonal pill. Folds to icons (4.75rem) on desktop and becomes a drawer
  under 1024px.
- **Page header**: always a visible h1 and a two-line description; actions on
  the right. A breadcrumb only on record pages, and only when the page gives no
  back link of its own (this fixed the doubled "Rights requests › ← Rights
  requests").
- **Record pages**: one header card. Icon, title, kind, status, a context line,
  then a strip of four facts. Tabs, if any, below it.

## Page by page

"Seen" means screenshotted and reviewed as the roles that reach the page.
"Code" means reviewed in source only.

### Every role

| Page | Purpose | Problems found | Done | Still open |
|---|---|---|---|---|
| Dashboard | What needs doing today, by role | Flat sparklines; odd-card hole; loose "Clear" line; half-width single cards on DCO and R&D; one figure per phone screen | 11, 14 | Seen: all roles |
| Analytics | Reported figures against targets | Tray tabs; no description; header carries tabs, period, compare, PDF, make report, search, show filter, needs attention and section chips | 1, 6 | The toolbar is still dense. Next step: move PDF and "Make this a report" into one overflow menu, and the section chips into a sticky in-page index |
| Analytics figure | One figure, with breakdowns | — | — | Code only |
| Tickets | Support requests | — | Shell | Seen |
| Training | Courses per role | No description | 6 | Seen. Module page (`training/[id]`): code only |
| Notifications | What the platform told you | — | Shell | Seen |
| My profile | Contacts, sessions, password | "Change" misaligned | 13 | In the narrow Identity card a long name wraps to two lines beside the button |
| Retention actions | Answer the Privacy Office | No description; empty state off-card | 6, 9 | Seen |
| Help | How-to pages | — | Shell | Code only |

### Privacy Office (DPO, Legal) and administration

| Page | Problems found | Done | Still open |
|---|---|---|---|
| Rights requests, list and record | Doubled breadcrumb | Breadcrumb rule | Seen |
| Breaches, list | — | Shell, list | Seen. Record page: code only |
| Breach settings | — | Shell | Seen |
| My tasks | Eyebrow | 5 | Seen |
| Approval documents | — | Shell, list | Seen |
| Purposes, list and record | Callout weight on the record | 4, 3 | Seen |
| Notices, list and record; notice templates | Tray tabs; checklist and Rule 3 side card values wrapping | 1, 3 | Seen. Template record: code only |
| Audit trail | Boxed eight-field form; eyebrow | 7, 5 | On a phone the Search button drops under the input |
| Retention | No description | 6 | Seen. Review record (`retention/[uuid]`): code only |
| Users, list and record | — | Shell, list, record header | Seen |
| Message templates | Callout; eyebrow | 4, 5 | Seen |
| Processors, Data sources (list and record) | — | Record header, 3 | Fact cells truncate long values ("in-house - no proces…"), with no tooltip |
| DataVault, Employee check, Portal address | Inconsistent widths; callouts | 10, 4 | Seen |
| Monitoring, Delegate | — | Shell | Seen |
| HR activities, HR categories, Templates | — | Shell, list | Seen. HR activity record: code only |

### Collection (DCO admin, DCO, RCO) and R&D

| Page | Problems found | Done | Still open |
|---|---|---|---|
| Projects, list and record | — | Record header, tabs | Seen |
| Collection sites | Callout above the list | 4 | Seen |
| Data sources | — | List | Seen |
| Consent links | "The link is a credential" callout | 4 | Seen |
| Consents, list and record | Filter rows; badges wrapping; Site column wraps to three lines; Evidence values wrapping | 8, 2, 3 | Site column still wraps on narrow desktops. A max width with ellipsis plus a tooltip would fix it |
| Exports | Filter rows; "Project export" chip wrapping | 8, 2 | Seen |
| Imports, list and record | Rows tinted amber; partial-batch callout | 12, 4 | Seen |
| Collections, list and record | Callout; Provenance values wrapping | 4, 3 | Seen |

### Management

| Page | Problems found | Done | Still open |
|---|---|---|---|
| Analytics (their only destination) | The same crowded header | 1, 6 | As Analytics above |

### Sign-in

`/sign-in`, `/sign-in/verify` and `/sign-in/reset` use the shared auth layout
(`components/layout/auth-layout.tsx`, shared with the portal) and were left
unchanged. They were checked in code only.

## Files changed

All under `frontend/console/src`, none in `shared-files.txt`:

- `styles/console-theme.css` (new) and its import in `styles/utilities.css`
- `components/layout/app-shell.tsx`, `components/layout/record-header.tsx`,
  `components/data-display/resource-list.tsx`, `app/(app)/layout.tsx`
- `app/(app)/{analytics,notices,retention,retention-actions,training,portal-address,dashboard,imports}/page.tsx`
- `features/audit/components/audit-filters.tsx`,
  `features/dashboard/components/{kpi-row,queue-card}.tsx`,
  `features/account/components/name-editor.tsx`

The test IDs and accessible names that the existing tests use are kept:
`#sidebar-nav`, `page-actions`, "Collapse sidebar" / "Expand sidebar",
`name-view`, and the "Change" button.

## Second pass, the same day: the look, the modules, compliance health

The user rejected the first pass's look, a grey canvas with blue, and then a
dark-frame direction tried after it. The console now uses the look they chose
for their other product (HR_AGENT "look A"), with the same tokens:

- **Look.** White everywhere: a full-height white sidebar with a hairline,
  the product at its top, the current page a soft purple row; a white
  60px bar over the content with a grey search well; white cards with
  `#ebeef1` hairlines and 12px corners; one purple, `#5e5be8`, for actions and
  the current place. Inter throughout, IBM Plex Mono for references. Status
  chips are 6px tonal labels. Primary buttons are flat purple, without glow.
- **Lists.** The filter toolbar and its table are one card: search plus the
  two most-used filters, with the rest under "More filters (n)". The Search
  button sits inside the field, so the toolbar stays one row. Tables scroll
  sideways on a phone instead of breaking names word by word.
- **Modules.** The sidebar groups follow how enterprise consent platforms
  (OneTrust, Jio JCMS, Consentin, Privy, CookieYes) organise their consoles:
  Overview, Consent management, Notices & purposes, Rights & incidents,
  Workflows, Data inventory, HR privacy, Security & audit, Settings, You.
  Each role's daily work stays first. The 17-item "Oversight" group is gone.
  The groups are presentational only (`components/layout/nav.ts`); the
  server still decides which destinations a role has.
- **Compliance health** on the dashboard
  (`features/dashboard/components/compliance-health.tsx`) shows the duties
  that run on a clock or a gate as checks: rights requests on the clock,
  requester identity, breach duties, incident triage, notice text approval,
  grievance escalation, processor review. Each check is clear, coming due or
  late, from the counts the dashboard API already returns. The headline is
  "n of m clear", not an invented score, and each check links to its rows.
  A role sees only the checks whose counts it receives.
- **Sign-in.** The shared auth layout's blue brand panel is recoloured to the
  purple in the console's CSS. The shared files are unchanged.

New dependency: `@fontsource/ibm-plex-mono` (console only).

## Third pass: the user's reference dashboards

The user sent three consent-platform dashboards as references (ClearConsent,
Datanomics, Vishwaas AI). What the console took from them, using only data it
already receives:

- **Figure cards.** Each dashboard figure is a card with a tinted icon, an
  arrow when it links somewhere, the number, what it counts, and one line of
  context coloured by whether it is good news
  (`features/dashboard/components/kpi-row.tsx`). The 7-day sparkline is gone:
  with every demo record created today, it was a flat line.
- **Welcome line.** "Welcome back, {first name}" under the role's name.
- **This year at a glance** (`dashboard-charts.tsx`): Analytics' own "What
  people asked for" and "How people answered the notice" charts, with their
  drill-downs, for roles whose Analytics has the management figures. The
  section is hidden for other roles, and when the year has no request and no
  consent decision yet. No trend line is drawn, because one day of data
  makes none.
- **Quick access** (`quick-access.tsx`): every module the role can open, one
  card per module, from the same server-granted list as the sidebar. Shown
  from tablet width up; on a phone the menu button opens the same list.
- **Shell.** Sidebar module names are small capitals. The bar shows the
  signed-in name and role beside the avatar; pressing them opens the account
  menu. A destination page carries its module as a kicker over its title
  ("RIGHTS & INCIDENTS" over "Rights requests").
- **Consent position** has half the row, so its legend reads in full.

## Fourth pass, 2026-12-24: the look of a named reference suite

The user named Data Safeguard's privacy suite as the look to follow, end to
end. Its console is not public: the public site, its product pages, its help
manual and its press were read, and none of them showed a screen of it. This
pass therefore follows the public visual language and module structure, with
our own name, words, drawings and data. No logo, trademark, text or artwork of
theirs is used. This pass replaces the purple look of the second pass.

**The look** (`styles/console-theme.css`). Bright blue `#1a77f2` for icon discs
and the map; `#176be0` wherever white words sit on it (4.98:1). Navy for the
rail and the map. White cards with a blue lower edge on a pale blue ground.
Lato, headings in two colours (`components/ui/two-tone.tsx`), pill tags, pale
blue bands on table rows. A record's name is never cut in two colours.

**The shell.** A navy rail with a round icon disc per destination and a blue
pill on the current page; the help manual at its foot. Every destination opens
with its disc, its module's tag and a two-colour title.

**The platform map** (`features/dashboard/components/platform-map.tsx`). The
modules a role runs, up to eight, on lines to one ring, each with today's
figure. The ring has a segment per compliance duty, lit by its state. A line
turns amber where that module needs somebody. The map reads the counts the
dashboard already had. Officers and administrators no longer get the figure
row, which said the same numbers twice; other roles keep it.

**Compliance health.** A card per duty: disc, the figure in a well, the section
of the Act, the state. The map's ring reads the same checks.

**Sign-in.** The three sign-in screens use a console-only frame,
`components/layout/console-auth.tsx`: the hub at the left, the form straight on
the white at the right, with no card. The forms, their messages and their
calls are unchanged. The portal keeps the shared `auth-layout.tsx`.
The code is six boxes over one real input (`components/ui/sign-in-fields.tsx`),
so paste, Backspace, phone autofill and screen readers still work. A refused
code is replaced by typing over it. Passwords have a show/hide eye and say when
Caps Lock is on. Each entry is one tall box with its disc and name inside it,
and the form shows which of the two steps the person is on. The code
step names the address the code went to, mostly starred out; it is known only
after a sign-in by email (`features/auth/sent-to.ts`).

**Checked** by screenshot as DPO, Legal, administrator, RCO and R&D user, in
light and (for a sample of pages) dark, at 1440, 1100 and 390 wide. A sign-in
with password and code was completed through the new screens. Type-check and
lint pass. The unit and end-to-end suites were not run. DCO, DCO admin, HR PoC
and management were not opened in this pass.

## Fifth pass, 2026-12-24: the sidebar does not fold, and no top bar

The user did not want the collapsing sidebar, asked for a narrower one, then
asked for the top bar and its search to go. A 96px icon bar with an "All
modules" panel was built and tried; the user preferred the earlier sidebar.

- **Sidebar.** 216px (it was 256px), rows 34px (they were 36px). One width, and
  every group open. The current page is scrolled into view. The "Have a
  question?" box at its end is gone.
- **No top bar and no search field.** Help, notifications and the account are
  three round buttons in the page's top right corner (`CornerTools`), level
  with the tag over the title; `PageHeader` puts a page's actions below them.
  They scroll away with the page. Ctrl K still opens the command palette.
- **Phone.** A slim bar stays, for the button that opens the sidebar.
- **Gone:** "Collapse sidebar" / "Expand sidebar", and the folding groups. What
  a browser had stored for them is ignored.
- `#sidebar-nav`, `sidebarFor` and the account menu's name are unchanged, so no
  test needed an edit. The suites were not run. The help manual and the
  training text follow the new places.
- **To update:** the UAT case in `docs/uat/source/build_ovs.py` that expects
  sidebar groups to fold away and be remembered.

## Sixth pass, 2026-12-24: the first version's data display, in the new frame

The user kept the frame - sidebar, corner buttons, page headings, sign-in - and
asked for the data inside the pages to look as it did in the first beta-launch
version. Where this differs from the passes above, this is what stands.

- **Restored from the branch as it was:** the lists (`resource-list.tsx`: every
  filter in view as a round pill, white rows, small capital column heads), the
  dashboard (four figures with their trend, needs attention beside the consent
  ring, the queues, projects by stage, recent activity), the record header, the
  audit filters, the name editor, and the pill tabs on Analytics and Notices.
- **Gone:** the platform map, the duties cards, the year's charts, quick access
  and "More filters". The page content is in Inter again; IBM Plex Mono is no
  longer a dependency.
- **`console-theme.css`** now sets its colours and Lato on the frame's own
  elements only (`.console-rail`, `.console-bar`, `.corner-tools`,
  `.console-auth`). Tables, cards, buttons and chips take the shared tokens.
- **One step smaller.** From 1024px up, signed-in pages use a 15px root (it was
  16px); small text comes down by less. The sidebar is 199px, its rows 31px.

## Seventh pass, 2026-12-24: the finish on the page content

The content, its order and its flow stay the first version's; only how it is
drawn changed, in `src/styles/console-content.css` (scoped to the page, console
only).

- **One blue** in the sidebar and the pages, on a cool pale ground; dark mode
  uses the sidebar's navy.
- **Medium type:** 13px to read, 12px beside it, 11px for small labels, 14px
  card titles, no letter tightening.
- **Medium cards of one shape:** 14px corners, one light shadow. A figure's top
  edge is straight. With an odd number of dashboard queues the first takes two
  rows, so no hole is left.
- **Lists** sit on a card with rows of about 58px; registers of nine columns or
  more use closer columns, so Consents fits a laptop.
- **Filters** share one height and are as wide as their value
  (`field-sizing: content`; a browser without it shows the wider control).
- Small layout edits: `kpi-row.tsx`, `attention-list.tsx`, `audit-filters.tsx`,
  `figure-card.tsx`, the dashboard's grid class, a smaller title disc.

## Eighth pass, 2026-12-24: tables and cards, a step smaller

Same content, order and flow; every list, record and dashboard in the console.

- **One data card per list:** filters on top, rows, then the count and page
  buttons (`list-tools`, `list-active`, `list-card`, `list-foot` in
  `resource-list.tsx`; pages that draw their own table join the same way).
- **Rows of one height,** 46-51px (they were 59-78px), light striping, headings
  as they are written instead of capitals. A row tinted for a reason keeps its
  tint.
- **Smaller:** figure cards about 115px (132px), card bands and padding, page
  title and icon, side gutters, so more rows show on a laptop.
- **One corner** (8px) for filters, fields and buttons on the page.
- **Record facts** are ruled like the rows of a list, and dates stay on one line.
- References use the page's own face with a barred zero, not a typewriter face.

## Ninth pass, 2026-12-24: the user's table reference, end to end

- **Width:** no maximum and a 19px gutter each side, so the page fills the space
  beside the sidebar on a laptop and on a wide screen.
- **Breadcrumb** on every page (home, module, list, record), level with the
  corner tools; it replaces the module tag over the title.
- **Order down the page:** title with its buttons at the right (import or export
  first, create last), then a separate row with search at the left and filters
  at the right, then the table. This replaces the joined card of the eighth pass.
- **Table:** no box and no column rules, a tinted heading with an icon per
  column (`data-display/column-head.tsx`), 42-44px rows, white status chips with
  a coloured dot, View and Edit on the row (`data-display/row-actions.tsx`).
- **Pager:** rows per page (10 to 100, kept in the URL as `rows`), first,
  previous, numbered pages and next. The API is cursor-paginated, so only pages
  already passed and the next one can be opened.
- Users and Rights requests show the address in a column of its own.

## Tenth pass, 2026-12-24: one row of tools, even columns, badges

- **One row** over every list: search, filters, then the page's own buttons
  (`data-display/filter-bar.tsx`, `layout/toolbar-slot.tsx`). What does not fit
  is measured and goes behind "More filters", which counts a filter set there
  and stays open on a reload. A page with no filter bar keeps its buttons beside
  the title.
- **Even columns:** a column's width follows what it holds (`columnWidth` in
  `column-head.tsx`; `widths` on a `ResourceList` for the exceptions), so dates,
  states and names measure the same on every list. One line to a cell, 45px
  rows; a longer value ends in an ellipsis and shows whole under the pointer.
- Second lines became columns: internal name (Projects), version (Notices),
  project status and uploaded by (Approvals), location and project status
  (Sites), exported by (Exports), code (Purposes), code and exchange (Sources).
- **Badges** for what matters: tinted states with a lit dot, the row's own ID,
  days left, rejected, unapproved and unaccounted counts.

## Eleventh pass, 2026-12-24: the table, designed

- **A white, square sheet with no box:** a 2px blue line under the headings, a
  hairline under each row, and headings that stay in sight as the page scrolls.
- **Never scrolls sideways.** A column is a share of the sheet, from `widths`,
  measured from what each column holds plus an even part of what is left.
  Below 66rem cells take a second line; below 46rem a row becomes a block with
  each value beside its heading (`Th` leaves the headings on the table as
  `--c1`, `--c2`...). Measured with real scrollbars showing: the page's own bar
  takes 10px, which the earlier rem widths had not allowed for.
- **Headings start where their values start;** their icon follows the words.
- **Cells** (`data-display/cell-parts.tsx`): a tile for what the row is, a
  person's circle, a bar for a count out of a total. Kinds and roles are told
  apart by colour (`.tag`). Imports' rows are white: the badge says "Partial".

## Twelfth pass, 2026-12-24: the table, from a clean base

The user still found the table bad, so it was set beside the picture they had
sent and drawn again, not adjusted. What was wrong: a borderless square sheet on
a tinted page, and a box round nearly everything in a row.

- `styles/console-table.css` replaces every earlier table rule. Its measures and
  colours are the `--t-*` values at its top.
- **One thing in a row has colour: its state.** IDs, kinds and roles are words; a
  clock takes colour only as it runs down.
- Lists stand on a white page with a pale grey heading band; 13px text, 44px
  rows, one weight.
- Four designs were put on the real pages behind a switch; the user chose
  "Clean", and the switch and the other three are gone.

## Thirteenth pass, 2026-12-24: columns edge to edge, one line at the top

- **Columns:** a heading is words only and starts where its values start; the
  last column ends on the right edge. `widths` on a list is what each column
  needs, in rem. Spare room is shared evenly; missing room is taken from long
  text alone (`LONG_TEXT` in `column-head.tsx`), so a reference, a date or a
  state stays whole. In a window narrower than a laptop's, a date, a hash or a
  person's name takes two short lines (`TWO_LINES`).
- **Top of a section:** the trail on the line of the corner's buttons, and
  under it the page's icon and name together. The description is gone from
  sight and is still read out. Records and the dashboard keep theirs.
- **One row under it:** search, the filters from the left, the page's buttons at
  the right end. The search is a pill of one width like the filters; where it
  waits to be sent, its button shows once there is a word. The audit trail's
  form is now that same row.
- **A page's buttons:** pills of one size on every page (136 by 34 pixels), each
  with an icon of its own and two or three words. `ShortLabel` keeps the whole
  wording as the name a screen reader says and the hint on hover. What starts a
  record is "New ..." everywhere: project, account, processor, source. The help
  manual and the training say the new words; the UAT scripts in `docs/uat` do
  not yet.

## Fourteenth pass, 2026-12-24: the words in the tables

- **Face:** Geist inside a page (`@fontsource-variable/geist`, served from this
  site), one half-pixel larger in a list. Inter's setting for even figures had
  stretched every hyphen. Lato stays the frame's.
- **What is read first is darkest:** a name, a reference and a project's title
  are bold ink; a time, a section of the Act and an email under a name stand
  back (`When`, `Nothing`, `.cell-aside`). Rights requests shows the contact
  under the name, whole, in place of a column of its own.
- **Badges:** pills with a clear tint, a fine line and a bright dot. "Received"
  is indigo, not amber: a new request is not a warning.
- **Widths** measured again in the new face.
- **Two sizes of text** in a list, `--t-text` for what is read and `--t-small`
  for what stands beside or over it; every badge is the small one. One bold
  thing to a row, its name; an ID or a reference is medium.
- **Under the name, not beside it** (`Stacked`): a source's code and a site's
  location, so names and operators are read whole.
- **The trail's words** (`features/audit/words.ts`): "OTP", not "Otp", and a
  role by its name, "Data Collection Owner", not "Dco".

## Fifteenth pass, 2026-12-24: the sidebar's colour

- Light green in place of navy (a deep indigo was tried first), with the page
  you are on as a pill a step deeper. The product's mark, the account circle and
  its card follow it; blue stays the colour of what can be pressed. After dark
  the sidebar is a deep green, so it does not glare. Its colours are the
  `--rail-*` values at the top of `console-theme.css`, and nowhere else.
- The page you are on now shows a ring when it is reached with the keyboard;
  its own shadow used to hide it.

## Sixteenth pass, 2026-12-24: the pages follow the sidebar

- Everything inside a page is green with the sidebar, in place of blue: the main
  button, icon discs, the open tab, links, single-series bars and field icons in
  one solid green with white words (4.9:1); table heads, card heads, borders and
  the page's ground in its tints.
- States keep their own colours, so a green button is never mistaken for one:
  "Received" is indigo, "Partial" blue, warnings amber, faults red. Charts of
  several series keep their checked palette.
- Tabs and chart switches are pills like the filters; a button of words alone is
  green, so it is seen to be a button; field icons are `console-fields.css`.
- Light green fills with dark words were tried and taken back at the user's
  request.
- The help manual follows. The sign-in pages keep their approved blue.
- The colours are tokens at the top of `console-content.css` (and `--t-*` in
  `console-table.css`), in light and dark.

## Seventeenth pass, 2026-12-24: no dark green in the frame

- The page you are on, the product's mark and the account circle are a soft
  green with dark words (6.9:1) in place of the dark one; `--rail-mark` and
  `--rail-on` in `console-theme.css`.
- The main button, the open tab and the round icon beside a page's title are a
  fresh middle green, `--btn` #28995f, with bold white words: the user wanted
  white words and no dark green. White on it is 3.6:1, under the 4.5:1 the
  accessibility guideline asks of small text; #17824a would reach it.

## Eighteenth pass, 2026-12-24: green and white only

- The user's order: no other colour in the platform, no red, no dark fills, and
  green with white, never green with black. This replaces what passes sixteen
  and seventeen say about status colours, buttons and the blue sign-in page.
- One fresh green, `--btn` #2ca164, with white on it: main buttons, the open
  tab, the page you are on in the sidebar, the mark, the account, icon tiles and
  initials. White on it is 3.3:1, under the 4.5:1 the accessibility guideline
  asks of small text, so the words are bold; #17824a would reach it.
- Page text is a deep green ink (11.6:1 on white), not black. Dark mode is deep
  greens with white text, not green on black, and so is the shade behind a
  dialog.
- With one hue a state is told by its word, then by strength: outlined for new
  or waiting, tinted for settled, filled for stopped or late. The badge's dot
  follows: ring, half, full, square.
- A mistake in a form is bold and leads with a "!" mark. What is lost: red no
  longer pulls the eye to a late duty or an error. To bring it back for those
  alone, change `--danger*` in `console-content.css`.
- Chart parts are greens whose neighbours differ in lightness (16 and over,
  normal and colour-blind vision, measured with a palette checker, light and
  dark); each part keeps its name and number beside it.

## Nineteenth pass, 2026-12-24: a little less green

- The user's order: reduce the green a little, no more than that. Hues, layout
  and the green and white rule of pass eighteen stay; the hex values there are
  replaced by these.
- Solid green #2ca164 is now #429e6a: same lightness, 14% less colour, white on
  it still 3.3:1. Pale areas also move a third of the way to white: sidebar
  #e8f8ed to #d7f2df, page ground #f7fcf8. Dark mode loses 12% of its colour.
- Chart parts keep their lightness, so neighbours stay as far apart as before
  (16 and over in the category set, checked again, light and dark).

## Twentieth pass, 2026-12-24: the sign-in pages redrawn

- The user's verdict on the hub of eight discs and the form beside it: very
  bad. Both are replaced; words, links, steps and behaviour stay.
- Left: `components/layout/sign-in-scene.tsx`, a shield standing on three
  stacked plates with four cards in orbit round it (consent, rights request,
  audit trail, retention); the user liked the picture and asked for the orbit,
  which replaced fixed cards on wires. It is CSS 3D, so depth is real: a far card
  is smaller, paler and behind the shield. One lap is 40 seconds; it rests under
  the pointer, and a button pauses it. Inline SVG and CSS, no image file; it scales with the
  column, follows the theme, and stands still under reduced motion. It is
  decoration, hidden from assistive tech, and its cards show no real data.
- Right: still no card. The name is above the field, not inside it; the icon is
  a quiet one in a white box, not a green block. A bar for each step, "Forgotten
  your password?" on the password's own line (Tab still goes from one field to
  the next), the consent portal as one row, and the three facts at the foot of
  the page. The tags and the corner rings are gone.
- Seen at 1366 by 650, 1024, 1920 and a phone's width, light and dark, with
  errors, on the code screen and on both reset screens.

## Twenty-first pass, 2026-12-24: the sign-in pages, finished

- The user liked the orbit, asked for more of a product look, and had the
  "1. Password, 2. Email code" bar removed. It is gone from both pages; the
  code page's title and its green line say where the visitor is.
- Form: each page has its own sign over the title (lock, key, envelope); the
  button has a slight gradient and a softer shadow; the portal's row sits under a
  rule that asks "Not a member of staff?".
- Picture: the audit card shows two entries with their times in place of grey
  bars, a glow behind the shield, light passing over it every seven seconds, and
  two faint rings out to the panel's edge. The backdrop is drawn outside the 3D
  scene, or it would lie over the far cards.
- The user then found the orbiting cards too big: they are a sixth narrower and
  a fifth lower, with smaller type and a tighter corner, and the nearest one now
  grows by about 9% instead of 15%.

## Twenty-second and twenty-third passes, 2026-12-24: tried and revoked

- The user found the path and the name under it not good on every page, and
  asked for one font and style. Two heads were built and both were refused: a
  green tile beside the path and the name, in Lato throughout; then the
  sidebar's green carried across the top with the page as a sheet in it.

## Twenty-fourth pass, 2026-12-24: the head, one face, and the body's colour

- **The path** is one white pill, of the family of the filters and the corner's
  round buttons, and level with them. Its last step is green.
- **The name** is 26px in two greens, as the dashboard's greeting is, beside the
  page's own icon on a pale disc. A list says how many it holds, as filtered, in
  a small pill beside it (`TitleCount`, `toolbar-slot.tsx`).
- **One face, Figtree,** for the sidebar, the pages, the dialogs and the sign-in
  pages. Geist and Lato are gone from the package.
- **The body is the sidebar's green, lighter** (`--page-bg` is mixed from
  `--rail-top`, so the two change together). Cards and tables are white on it,
  under a strip of the same green; lines and chips follow. Dark is as it was.
- A notice's path has one way back, not two paths in a row.
- Read on the body and on the strips: quiet text 5.3:1 and 7.7:1, a link on a
  pale chip 4.7:1. The green words of a name are 3.1:1, enough at that size only.

## Twenty-fifth pass, 2026-12-24: one line at the top

- By the user's order the path and the count are gone from every page. The
  page's name starts at the left on the line of help, notifications and the
  account, and a page's content starts some 45px higher.
- A record keeps its one way back: a round arrow of the corner's family with its
  list's name. It goes where the path's link went: projects, notices and
  collections come back filtered; the other records open the plain list.
- The name is 21px at 600, not 26px at 700, with 22px of clear space under it on
  every page (the user's order, the same day).
- `docs/uat` may still ask a tester to use the breadcrumb.

## Twenty-sixth pass, 2026-12-24: the sidebar and the body as a pair

- The body was tried in the sidebar's own green, with no seam. The user saw it
  and asked for a better pair: one green on both sides is flat.
- Four pairs were compared on the live pages. Chosen: a mint sidebar
  (`#d6f1e0` to `#c1e8d0`), a very pale body (`#f3fbf6`), and white for cards and
  tables, whose heading strips are between the two. Three levels of one green.
- The sidebar's words are 6.9:1 on it and its headings 6:1; on the body quiet
  text is 5.4:1, links 5.1:1 and the green words of a page's name 4.2:1.
- The Analytics boxes that are off target are white with a green line.
- Dark is as it was.

## Twenty-seventh pass, 2026-12-24: the Dashboard's own name

- The Dashboard was the one page without its icon and its name. It has both now.
- Its top line holds the name and the corner's buttons only. In the row under it,
  where a list has its filters, are the greeting at the left and the page's
  buttons at the right end. The role, the day and the line on what the page is
  for were shown there first and taken away (the user's order).

## Twenty-eighth pass, 2026-12-24: names in green

- By the user's order the names at the top have more to them, on every page. Four
  looks were compared on the live pages; the one built joins two of them.
- A page's icon is drawn as the product's mark is: a solid green disc in a soft
  ring. Its name is 22px at 700 in green (`--title`), the last word fresher
  (`--title-end`). A record's name, the words by the back arrow, the
  dashboard's greeting and the headings of the cards take the same green.
- A name is 6.2:1 on the body and a card's heading 5.9:1. The fresher last word
  is 3.5:1, enough at that size and weight only.

## Twenty-ninth pass, 2026-12-24: the name in one green

- "Incidents and personal data breaches" in two greens looked uneven. A page's
  name, and the dashboard's greeting, are one green now (`#1f7046`, 5.7:1 on the
  body); the two-tone name stays on the sign-in pages only.
- A mint capsule behind the icon and the name was built and refused by the user:
  it read as a badge. The icon and the name stand on the page by themselves.
- The icon is shown on a phone too.

## Thirtieth pass, 2026-12-24: one scale for the whole console

Asked for: one font style, one look and feel in the sidebar, body, tables and
detail pages. About forty pages were measured first; the same six pages were
measured again after.

| On six pages | Before | After |
| --- | --- | --- |
| Text sizes (initials in circles apart) | 15 | 5 |
| Text colours besides white | 15 | 3 |
| Labels in capitals | 70 | 0 |
| Faces | 1, and a typewriter face in messages | 1 |

- **Type.** Five sizes, `--f-page` 22, `--f-lead` 17, `--f-head` 14, `--f-text`
  13, `--f-small` 12 (console-theme.css). Tailwind's `text-*` steps are set to
  the same five, so a component cannot fall between them.
- **Ink.** `--text` to read, `--text-muted` beside it, `--title` for names, links
  and states. The sidebar and the tables use these and have none of their own.
- **Case.** Labels are written in sentence case; the `uppercase` and `tracking-*`
  classes are gone from the console's own files and undone in the shared ones.
- **Shapes.** Cards 12px at the root size, what is inside a card 8px, anything
  pressed a pill. Heights: 34px on a page, 28px in a row. Lists stay square.
- **Icons** stand on round discs everywhere: figures, records, facts, headings.
- **Tabs** are one kind, the filled pill, in lists and in records.
- **Bands** over cards, tables and dialogs are one green, 47px high.
- **Records** all open with the same line: what it is, its state, its reference.
- **Analytics:** the report button is at the end of the period's row, as the
  main button is on every list (closes item 2 below for the figures tabs).
  "Red only" and "amber or red" named colours the console does not have.
- **Ticks and radio buttons** were the browser's blue on two administrator pages.
- **Sidebar, asked for in the same pass:** names 14px at medium weight, groups in
  the heading's green. The longest name takes two lines and is no longer cut.
- Checked: types, lint, photographs in light, dark, 1366, 1024 and 390px as DPO,
  Legal and administrator. The unit and browser suites were not run.

## Thirty-first pass, 2026-12-24: the account card, and a choice of colour

- The card is smaller: 218px wide instead of 270, about a third less area.
- It answers the hand: it opens from the button, the button's ring opens under
  the pointer, a row's icon fills and an arrow steps forward, a press gives.
- Light or dark is a switch, and stays in the card while the page fades over.
- **Colour:** green (the console's own), teal, blue, indigo or violet. It is each
  person's choice, kept in their browser as `cmp-tint`; green for everybody else
  and on the sign-in pages. Every green is turned by one angle with lightness
  kept, so contrast holds: white on a button 3.3 to 3.7:1, a page's name 5.8 to
  6.3:1 (styles/console-tints.css, components/layout/tint.ts).
- In another colour the small pictures inside form fields are grey. On a full
  reload the loading screen is green until the page's script runs.
- The arrow keys reach every row and colour; less motion is respected.

## Thirty-second pass, 2026-12-24: colour themes, designed one by one

This replaces the colours of the thirty-first pass.

- Turning every green by one angle gave greyish colours and one flat tint over
  the page. Each theme is now twelve colours chosen for it, and one shared sheet
  says what each is for (styles/console-tints.css): a nearly neutral page, white
  cards, one clear brand colour, a deep ink of its own, a sidebar running to a
  neighbouring colour, and a second colour for charts.
- **Themes:** mint (the console's own, unchanged), emerald, teal, blue, indigo,
  violet; each by day and after dark. One theme, one colour for every state.
- White on a button is 4.5:1 or more in the five new ones (mint: 3.3:1).
  Neighbours in a chart are apart to the eye and to a colour-blind one.
- **Choosing:** "Colour theme" on the account card opens the card's second page,
  a small picture of the console in each theme. The arrow keys move over the
  pictures as the eye does.
- The card's name, email and role share one width; a longer one ends in dots and
  is read in full under the pointer.

## Thirty-third pass, 2026-12-24: circles, and stronger combinations

- The themes are chosen from circles, four in a row, each showing its own
  colours: what is filled above; the partner and the sidebar below. The one in
  use wears a ring and a tick. The small previews of the pass before are gone.
- Every theme gained a blend, a neighbour as deep as its brand: a main button,
  the open tab, the page you are on, round icons and a figure's edge run from one
  to the other, and white on either end is 4.5:1 or more. Mint stays flat.
- Two more themes, plum and slate; eight in all.

## Thirty-fourth pass, 2026-12-24: rights requests as a list, on trial

- `/requests` shows one card to a request in place of the table's row
  (features/rights/components/request-card.tsx, styles/console-list.css). Every
  other page keeps its table. `ResourceList` draws either, with `asList`; the
  filters, the pages, and coming back to the row one left are the same.
- A card reads: who, with the reference and contact; the kind and its section;
  the state, with five marks for how far it has gone; when it came and how; and
  the time left, as a ring that empties. Late is filled, closed has a tick.
- Marks that set a request apart (new messages, unverified, about the office,
  shared intake with Claim, one consent) stand beside the name.
- New to the register: how the request came in. The API already sent it.
- The whole card opens the request. The facts go under the person where there is
  less room.

## Thirty-fifth pass, 2026-12-24: every register as a list, and what it says

- The list of the pass before is every register's: projects, notices and their
  templates, consents, consent links, sites, approvals, collections, imports,
  exports, sources, purposes, processors, users, retention, breaches, the audit
  trail, HR categories and HR activities. One card draws them all
  (components/data-display/record-card.tsx); `/requests` looks as it did.
- What is still a table - inside a record, a dialog, the analytics lists, a
  chart's figures - has its rows drawn as the same cards, under quiet headings.
- A card has no headings over it, so what it shows names itself:
  - people wear their circle, with their part in the record under the name;
  - counts are words ("2 purposes", "1 active link"), or a bar out of a total;
  - a date carries its time, and under it what happened and how long ago;
  - data categories are chips; a country is its name;
  - nobody and nothing are said quietly ("Not assigned", "Not published yet").
- Notices, collections and imports lead with the project's name; their own code
  comes first on the line under it.
- An audit entry is named by the trail's own vocabulary ("Login succeeded",
  "Sign-in and access").
- A breach's outstanding duties run under its card, none of them cut short.
- The whole card opens the record, so its buttons are Edit and the menu; View is
  in the menu.
- Unit and browser tests that look for table rows on these pages (breaches,
  consents, audit) need the new markup. They were not run.

## Thirty-sixth pass, 2026-12-24: corners tried, the round look kept

- Square corners, a small curve, and one 6px corner on everything were each
  tried across the console. The choice was the round look as it stood: pills for
  buttons, badges, filters and tabs, circles for icons and initials, and a soft .75rem
  corner on a card. Nothing of the trials is left in the code.
- A status on a list card showed two dots where the badge draws its own. One now.

## Thirty-seventh pass, 2026-12-25: one line that opens in place

- Every register is one line to a record: name, reference, facts in columns that
  line up, state, buttons. A short word stands before a value that is unclear
  alone ("Updated 23 Dec 2026", "Due", "Kept", "By").
- Pressing the line, or its arrow, opens it in place on the whole record: names
  and values in four columns that are the same on every card, three on a tablet,
  two on a phone, and a button to the record's page. The name still opens the
  page. More than one can be open, to compare.
- What no longer fits the line - times, sections, sites, hashes, a breach's other
  duties - is in the open part, with more than the list showed before. On a wide
  screen the line shows some of it too.
- Nothing scrolls sideways: the name keeps its room, the longest fact gives way
  first, and a record's tabs take a second line on a phone.
- Done in RecordCard and styles/console-list.css, so all twenty lists follow. The
  rights requests now use the same card.

## Thirty-eighth pass, 2026-12-25: every item in its own column

- The small dashes beside a status, and the small bars beside a count, are gone:
  the badge and the words ("1 of 2 purposes") say the same.
- What stood loose after a name - an email, a place, a version, a flag - has a
  column of its own, so nothing starts at a different place from line to line.
- One order everywhere: name, reference, what else tells it apart, facts, status,
  date, buttons. Before, the status stood in a different place on each list.
- Room that is left goes evenly between the columns; more facts on the line start
  at a really wide screen only, so names are not cut at 1536.
- An empty value in the open part reads "None" or "Not yet" instead of a dash.

## Thirty-ninth pass, 2026-12-25: 25 rows everywhere, and Notices is one list

- Every list shows 25 rows to a page until the reader chooses otherwise. The
  audit trail and the reports from the public link showed 50.
- One foot for all of them (components/data-display/pager.tsx): rows per page,
  which rows these are, the pages. Breaches, retention, HR activities, HR
  categories, templates and notifications had none and showed everything at once;
  a project's consents, the audit reports and the public link's reports each had
  their own.
- Notices has no tabs: it is the list of project notices. The templates keep their
  own page, /notices/templates, opened by a button beside "New template" and with
  a way back. The old address, /notices?tab=templates, goes there.

## Fortieth pass, 2026-12-25: the way into a record, at the right end

- Every row ends with an open icon (a box with an arrow out of it), after the
  arrow that unfolds it. It replaces the green "Open ..." button that was seen
  only once a row was unfolded. Its words are under the pointer and read out:
  "Open notice: Retail Footfall Pilot". The name still opens the record too.
- The space between the columns is a little less, so no name lost its room to it.

## Forty-first pass, 2026-12-25: no explanations on the pages

- The boxes and grey lines that only explained how the platform works are gone
  from every page and form: sites, links, templates, messages, users, imports,
  collections, the settings pages, and the project, notice, purpose, consent,
  request and breach records.
- What stays is what is true of this record now (errors, empty lists, "sent
  back", "nobody is on the list"), the hint under a field, and the warning just
  before something that cannot be undone. Most of those are now one short line.
- Three lines were kept on purpose, shorter: a new site on a published notice
  needs a new notice version (in the Add site form); the platform does not send
  reports to the DPDP Board or CERT-In; an export has people who withdrew in it.
- Tests that look for removed words need the new ones: `record-actions.test.tsx`
  ("cannot be retired") and `e2e/links.spec.ts` ("the link is a credential").
- Not seen on screen: the breach record's cards. The demo data has no breach.

## Forty-second pass, 2026-12-25: the audit summary, a card for each count

- The one large sheet of bars over the audit trail is now four figures (entries,
  days covered, most common event, areas covered) and a small card for every
  area, event and actor role: a picture, a count, a name.
- Pressing a card filters the trail to it; pressing it again takes that off. A
  group folds under its name and stays folded in this browser.
- The entries-per-day chart is the small line in the Entries figure. It drew only
  the days that had entries, so three days filled the width of thirty; the line
  has every day.
- If the counts cannot be read the page says so. It showed a grey box for ever.
- The trail's pictures are in `features/audit/icons.ts`, shared by list and cards.

## Forty-third pass, 2026-12-25: the audit trail in two tabs

- Dashboard (the counts) and Entries (the list), as words along a thin rule with
  a bar under the open one (`tabs-line`, console-content.css). The filters and
  the two buttons stand above both tabs and act on both.
- Pressing a count on the dashboard now opens Entries with only those rows.
- The page opens on the dashboard; a link that asks about one record opens on
  its entries. The tab is in the address, so it can be reloaded or shared.
- Tests that open /audit and look for rows need `?tab=entries` first
  (`e2e/audit.spec.ts`).

## Forty-fourth pass, 2026-12-25: the audit dashboard with charts

- One set of charts for the console, `components/charts`: a line over its area by
  day, a ring of four parts at most, columns, a half dial, and a small ring round
  a picture. Hover, arrow keys and a hidden table read them.
- Audit, Dashboard tab, in the order a reviewer reads: four figures; To review
  (the ready-made audit reports, counted over 30 days); Activity by day, for all
  entries or one of the three busiest areas, beside Who did it; Top events beside
  Busiest area; every area with a ring for its share; the latest entries.
- To review counts the whole trail, so it is hidden while a filter is on. A card
  opens its report in Analytics.
- A day, a role, an event or an area opens its entries; a latest entry opens
  itself.
- The date filters now mean India's day, as the counts by day do. They meant
  Greenwich's, so a day's rows and its count differed by up to 5½ hours.
- The numbers come from endpoints that existed: `/audit/summary`, `/audit` and
  `/analytics/audit-reports`.
- Ring colours are `--part-1` to `--part-4` (console-content.css, and by theme in
  console-tints.css): neighbours differ by 15 or more in every theme, measured.
- The same charts were tried on /dashboard and Analytics and taken back the same
  day: only the audit page was asked for.

## Forty-fifth pass, 2026-12-25: the audit dashboard as analytics

- No lists or tables on the Dashboard tab: the latest entries, the To review
  cards and the card for every area are gone. The Entries tab has the rows.
- Nine charts, each for one question: Activity (stacked areas by role), Who did
  it (ring), Where it happened (treemap), Worth a look (radial bars from the
  audit reports), When it happens (weekday by hour), Sign-ins that went through
  (half dial), Who works on what (bubbles, role by area), Most active people
  (lollipops), What happened most (columns).
- A press filters the whole dashboard in place; a second press takes it off. A
  day opens into its hours, an area into its events. A chart left with nothing
  to compare is dropped and the rest close up.
- With a From date set, the count is compared with the same number of days before.
  Period buttons and a "View entries" button were tried and taken off at the
  user's word: the date filters and the Entries tab already do both.
- One query, `features/audit/picture.ts`, asks the endpoints that existed, so all
  the charts change together. Hours and people are read from the latest 1,000
  entries; a chart says so when that is not all of them.
- This replaces the layout of the forty-fourth pass; its chart kit is extended.

## Forty-sixth pass, 2026-12-25: the audit dashboard as one instrument

- The four figures are buttons: entries, people, sign-ins or records, each drawn
  over time in the large chart, by role or by area, as areas or columns.
- A drag across that chart (or Shift with the arrow keys) opens those days; three
  days or fewer are drawn by the hour; "All days" goes back.
- What the pointer is on is lit in every chart that has it: a role in the ring,
  the large chart, the flow and the people; an area in the blocks and the flow.
- Each chart says its answer under its title: "38% by DPO", "91% before 8 am or
  after 8 pm".
- Who works on what is a flow from roles to areas (inside an area, to its events)
  in place of the bubbles, which read as a table. Small ends are one "N more", so
  each side adds up to what the page counts.
- Where it happened has names on its blocks, slivers in one "N more", and a view
  without sign-ins, which are over half of the trail.
- When it happens has the hours of all days over the week; a weekday that is one
  date can be opened. Who did it lists six roles and the rest on a press.
- People and records are counted once each, however many days they come up on.
- The working out is in `features/audit/measures.ts`, the drawing in
  `components/charts`. The chart cards have no band: the title stands on white.

## Forty-seventh pass, 2026-12-25: Analytics as dashboards

- Every circle in a list row is the pale one, icon or initials, in every theme.
- Each tab of figures is a dashboard in the look of the audit trail's: four
  figures that switch the large chart, then a chart for each question. Management:
  targets, consents and withdrawal rate by project, requests, projects, what is
  open. Analytics: answers, projects to decisions, link to consent, time per step.
- A drag on the large chart opens those days, a button goes back, and a pressed
  day or part opens its register with the same filters.
- "Every figure" keeps each figure of the catalogue, by topic, with its target.
- A figure's own page: value, period before and target as cards, its course by
  day, week or month (`RateLine` for a share or a time), and its parts. The
  "About this figure" box and the tables beside the charts are gone.
- Audit reports and Record of processing have charts over folding records.
- Reports, schedules and targets are folding records; their forms are dialogs.
- One query cannot give parts over time, so the large chart has parts only where
  the catalogue has a figure for each of them.
- `features/analytics/components/boards` has the dashboards, `measures.ts` the
  working out. New in `components/charts`: `Bullets`, `Dumbbells`, `Funnel`,
  `RateLine`, `FactTile`. The audit trail page and the API are as they were.

## Forty-eighth pass, 2026-12-25: the dashboard, where the work starts

- The four figures are on the light cards Analytics and the audit trail have: no
  green line on top, no solid icon. Each opens its register.
- Everything that waits is one list, "Your work": the queues, the open breaches
  and the counts that need attention, each thing once, late first. A project to
  approve used to come up three times.
- When it is due and what people ask for are charts beside it; a mark pressed
  there leaves only its own in the list, as a kind of work does.
- Under them: projects by stage, consent records, what is new in 7 days, and for
  the administrator the accounts by role and who was refused. A mark opens its
  register. A chart with nothing to draw is left out.
- With nothing waiting, one line says so, with what was looked at. The empty
  boxes and the "Clear: ..." line are gone.
- Counts that were sent and never shown are in "More figures".
- `features/dashboard/work.ts` makes the list. `ChartRows` and `FigureLink` moved
  from Analytics into `components/charts`, used by both.
- `e2e/breaches.spec.ts` and `breach-workflow.spec.ts` look at breaches on the
  dashboard: they are now rows of "Your work".

## Forty-ninth pass, 2026-12-25: training as a shelf of small cards

- After the user's reference: a mint band with the module's own picture, who it is
  for and how long it takes, its title, where the person is in it, and what a
  press does. The whole card opens the module.
- The next module to take has the filled button. A module under way has its share
  under the band; a finished one has a tick and its date.
- The course card over the list and its explanation are gone: "1 of 12 modules
  complete" and what is left stand in one row with "Sort by" and the view.
- Cards or a list, and the order, are remembered in this browser. The list is the
  console's folding one, with the summary and the steps inside.
- The module's own page, the course content and the kept progress are unchanged.

## Fiftieth pass, 2026-12-25: the head of every record's page

- After the user's reference: the picture of its kind at the left with the buttons
  under it, the main one first; at the right the name, its state, and one card
  with the figure a reader comes for beside up to six facts.
- The figure is the record's own: days left on a request, languages approved on a
  notice, purposes agreed on a consent, rows accepted on an import, consents on a
  project. A part of a whole has its bar. A data source and an account have none.
- `components/layout/record-header.tsx` draws it for the fourteen pages that had a
  head, and now for a retention review and a training module. `lead` is new;
  a fact no longer takes a tint.
- An account shows the person's initials in place of the icon.
- Tabs are words along a rule on every page (`tabs-line`); the pills are gone.
- A training module has Lessons (step by step) and Overview (all of it to read,
  where a finished one opens), with Start, Continue or Review, and Start again.
- What is in the tabs is unchanged.

## Fifty-first pass, 2026-12-25: the error pages

- Four pages in `components/errors`: 403, 404, 500, 503. The code stands in large
  pale figures, and its first zero shows what happened: a lock whose key does not
  turn, a dotted outline with a glass looking for it, a cracked ring, and the
  seconds to the next try.
- 403: a section or a record of another role. Says which role is signed in.
- 404: no such address (whole window), or no such record (beside the sidebar, with
  the way back to its register).
- 500: the page or the server failed. Try again, and the reference to quote. After
  a release the same page offers the new version instead.
- 503: nobody answers, or the computer is offline. It asks `/api/ready` after 10,
  20, 30 and then every 60 seconds, and goes on at the same address. **Before this,
  an outage sent a signed-in person to the sign-in page.**
- `ErrorFor` chooses the page from the error. It is used by the route files
  (`app/error.tsx` is new), the fourteen record pages, every list, the role gate
  and the session check. A refusal with a reason of its own keeps its sentence.
- Colours are the theme's own; motion stops for who asked for less.
- Not done: the portal, whose error screen is a shared file.

## Open, in order

1. Regenerate the e2e visual baselines; run the unit suite (`shared-files.test.ts`
   must still pass, since no shared file changed).
2. `analytics/page.test.tsx` and `figure/[key]/page.test.tsx` still look for the
   old cards and tables: bring them to the new pages.
3. Truncated fact cells and table cells: a tooltip with the full value.
4. Screenshot the pages marked "code only".
5. Phone: the Audit trail search row, and the Consents filter pills taking one
   line each.
