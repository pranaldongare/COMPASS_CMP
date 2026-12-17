# Collection and routing

How a study becomes somewhere data is collected, who is accountable for each
piece of it, and how a file that leaves or arrives is recorded. This is the
part of the platform staff live in.

## The registry

Three reference tables, maintained mostly by the DPO and read by everyone:

- **Purposes**: each with a lawful basis, itemised data categories (Rule
  3(b)(i) - the database refuses an empty list), a retention period and basis,
  an erasure trigger and what happens when retention lapses, and
  `permitted_for_minors` - s.9(3), no tracking or targeting of children. It
  will matter once the guardian route exists; until then no child's consent is
  recorded for any purpose (see [consent-lifecycle.md](consent-lifecycle.md)). A purpose is drafted, activated, and later
  retired; a retired purpose stays on the notices that named it.
- **Processors**: the parties that collect or handle data. `is_in_house`
  distinguishes the organisation's own teams from a third party, and that one
  flag decides most of the routing below. `location_country` says where it is, and an
  export to it is refused until it is recorded (S2-04). A processor carries its
  **respondents**: for an in-house processor, accounts on the platform who
  answer a rights ticket in the console; for a third party, names and
  addresses, sent a link to the portal and a one-time code to open the ticket
  there. An address on the organisation's own domains with no console login
  is given a temporary login for the ticket. Respondents are retired by
  stamping a date, never deleted, so a closed ticket still points at who
  answered it. A third
  party may also be represented by one of the organisation's own accounts.
- **Data sources**: the rigs and systems that capture data, each belonging to
  one processor and owned by one person. The owner is who a site follows.

A processor or a data source is **suspended**, never deleted: projects and
consents point at it. A suspension made by mistake is undone with **Reinstate**
(2026-12-11), by whoever may suspend it, on the record's page or the register's
row menu; both are on the trail (`processor.reinstated`, `source.reinstated`).
While a processor is suspended nothing new collects under it (2026-12-17):
deploying or routing one of its sources, approving it on a project, minting a
link at a site it collects for and importing a manifest from its sources are
each refused with 409 `processor_suspended`.

## A project's life

```mermaid
stateDiagram-v2
  [*] --> in_draft
  in_draft --> pending_approval: R&D user submits
  pending_approval --> approved: DPO approves
  pending_approval --> in_draft: DPO sends back
  approved --> closed
```

An R&D user registers the project, names the processors that will collect
("who is collecting"), and uploads its notice, copies an approved one, or uses
a notice template. Submitting for approval requires
the pieces the DPO will judge: the notice, the collectors, the proofs.

Until it is submitted, the R&D user can also **remove a collector** (or swap
one, removing it after adding the other) on the project's Collectors card
(2026-12-11). The last one stays, as does one a site of the project collects
through (409 `processor_in_use`, naming the site), and a suspended processor
cannot be added. After submission a change is a request the DPO decides.

Every requirement on that move is the author's own, and nothing on it waits for
the Privacy Office. The DPO's two acts on a notice - approving its text and
activating the purposes it carries - gate their own approval instead.

Both have to be stated somewhere, because approving a project publishes its
notice in the same transaction and publication refuses a purpose nobody has
activated. Stated on the approval, the move is offered as blocked with a
sentence naming what is missing, and the controls for both are on the notice the
officer is already reading. Before that it was checked at publication alone, so
a project reached review looking complete, the officer was told the only thing
in the way was the text, approved the text, was offered the move - and the move
failed on a purpose no screen had named.

The DPO takes those decisions on the notice itself, one purpose at a time. One
at a time deliberately: what is being signed off is each purpose, and a single
control over the set would be a click rather than a review. Where they are taken
is the part that changed - the checklist names each purpose, every line links to
the card that clears it, and the activation happens there instead of in the
purposes register, which the officer used to reach by a different route and
filter by hand. The DPO decides each named processor and the
project; a refusal carries a reason and is audited. After approval the R&D
user may still ask to add a collector, which is a request the DPO decides,
not an edit.

`GET /projects/{uuid}/transitions` returns, for the caller's role, which
transitions exist, which are allowed now, and what blocks the others. The
console renders that answer as it is - a blocked transition is a disabled
button with its reason, never a hidden one. The rules live in
`backend/api/src/cmp/domain/projects/state_machine.py` and are tested over
every (from, to, role) combination.

## Where an approved project goes

The processors a project names decide who sets its collection up:

| The project names | It routes to | Who then |
|---|---|---|
| A third-party processor | the **DCO Admin** | attaches the sources the third party will use, registers a site for each, and names who runs it |
| An in-house processor | the **R&D owner** | names the sources, and an **RCO** takes ownership of the in-house collection |

Neither rule reads a processor's name; `is_in_house` is what decides. A
project naming both kinds is one project with two collection owners, each of
whom sees only their own sites.

## Sites and their owners

A **site** is a data source deployed for a project at a place. It is
registered by choosing the source from the registry, not by typing a name:
the processor, the label and the accountable person all follow from the
source, and asking for them separately invited them to disagree. A site's
owner is its source's owner unless the DCO Admin names a different person for
this site alone ("who runs it"), which is recorded as a named exception rather
than moving the source.

The first owned site hands the project to its owner; that is how a project
reaches a DCO without anyone nominating one on the project itself. A
collection owner sees the sites they run and no others: the site scope is
stricter than the project scope, so an owner who reaches a project through
one site cannot mint a link for a colleague's site on the same study.

A site's name and location are corrected with **Edit site** on the project's
site row, by whoever may add one. **Deactivate** closes it, for the DPO or
the collection owner who runs it, including the DCO Admin (2026-12-11).
Deactivating revokes that site's live consent links and no others. Until
2026-12-11 it revoked every live link on the project, so closing one campus
stopped collection at all of them. A deactivated site is kept, because consents
point at it, and it is not edited or deactivated again. Its source is free to
be deployed on the project again as a new site (2026-12-17); before, the
duplicate check counted the deactivated site and the source could never return.

## Consent links

A site's owner mints a **consent link** for it: a capability URL on the
data-principal portal, serving the project's notice in force, with an expiry
and a use budget. Publishing a new notice moves every live link to it; a
consent already given keeps its notice. The database keeps the token digested
and, beside the digest, encrypted under a key derived from the application secret
(`token_sealed` - not the key service that seals personal columns), so the
address can be shown again to whoever has to share it; a link
minted before that was so cannot be recovered, and the console says so rather
than copying an empty string. Either way it can be **reminted**, which replaces
it with a fresh one and records why. A field agent can be assigned to a site,
which mints the agent's link. The 15-minute maintenance task expires links
past their date.

**The API returns the link as a path, and the console puts the portal in front
of it.** Which host serves `/c/{token}` is deployment configuration, so baking
one into the response would produce links that are confidently wrong after a
move. The console reads `NEXT_PUBLIC_SUBJECT_PORTAL_URL` for it - the same
origin it sends a data principal to from its own sign-in page - because the
route belongs to the portal and not to the console it was copied from.

## Exports, imports and assets

**Export.** One export per project, a CSV of the people whose current consent
covers the export's purpose, produced by a collection owner or the DPO. The
disclosure record - `export_log` and one `export_line` per person - is written
with the file, in one transaction, and is what answers "who was my data shared
with" on a data principal's page and what derives the holders of her data when
she makes a rights request. The people's names and contacts are sealed in the
database and **opened on the way into the file**: a collector cannot use a
list of ciphertext. So the CSV is one of the few places personal data leaves
the platform in the clear, and the file kept under the uploads directory
holds it that way; [personal-data.md](personal-data.md#files-on-disk) lists
what is in it. Since 2026-11-12 each row also carries the three numbers the
Data Collection Tool is given: `project_id` after `project_uuid`, and
`consent_id` and `person_id` after `consent_uuid` - the tables' own serial
numbers, the ones the console shows as **Project ID**, **Consent ID** and
**Person ID**. They are for reading and quoting: unique, never reused, with
gaps, and no route takes one (the API serves them as `project_no`,
`consent_no` and `person_no` and addresses every record by its uuid).

**The consented list for the Data Collection Tool, since 0067 (2026-11-11).**
A second export beside the project's, for the DCT, which tags the consented
people who appear in each captured file. Its columns are the DCT's data
contract, version 1, and the DCT checks them before it tags anything, so they
are fixed: `project_id`, `project_name`, `person_id` (the account's uuid, the
same in every list), `consent_id`, `display_name`, `contact_hint` (the last two
digits of the mobile, `…42`), `consent_expires_at`, `is_minor`,
`list_generated_at` and `list_valid_until` (seven days later,
`DCT_LIST_VALID_DAYS`). Every time is UTC with a `Z`, whole seconds. The file is
`consented_list_<project_id>_<YYYYMMDD>.csv` (`cmp.domain.exchange.dct`).
After the contract's ten columns come three more (2026-11-12): `project_no`,
`person_no` and `consent_no`, the same three numbers as whole numbers. The
contract's own `project_id`, `person_id` and `consent_id` stay uuids, because
the DCT's validator refuses anything else there (its rule E02); its loader
passes columns it does not know through, and both were run against a list
with the new columns.

| Rule | Why |
|---|---|
| One row per person: their **latest** current consent on the project, and only if it is fully in force | The DCT takes one consent per person and refuses a list naming anyone twice. The newest is what the person last said, so a newer withdrawal or refusal leaves an older consent off too |
| **Partial** consents are left out | A person who refused any purpose may have refused this very collection; the list cannot say which purpose a file is collected under |
| A consent past its validity is left out; one still running carries `consent_expires_at` | The rule `apply_retention_lapse` acts on: `affirmative_action_at` plus the shortest `consent_validity_period` among the purposes granted. Empty when none has one |
| `is_minor` is `cmp_is_minor(minor_until)`, and an **unknown age is `true`** | The DCT never lets a person marked `true` be tagged, and the platform's rule is that an unknown age is not an adult |
| A person with no name is left out | The DCT refuses the whole file over an empty `display_name`, and an agent cannot recognise nobody |
| **Nobody to list is refused** (409 `nobody_consented`), not written | The DCT rejects a list with no rows (its rule L02) |
| No email, full mobile, link, notice, site or source | It is copied onto collection laptops |

It is recorded as the project export is - `export_log` (`dct_consented_list`),
one `export_line` per person, the s.16 check below, the audit event with
counts of who was left out and why - and its bytes are kept and served on every
download, never rebuilt, because it carries when it was made and until when it
may be used. Storage that will not keep it refuses the list. Generate it from
the project's **Generate an export**; download it from **Exports**.

**Where an export goes, and whether it may (s.16).** Each row is a consent
given at a site, and a site is run by a processor: that processor is the row's
**destination**, and its `location_country` is where the row goes. Before
anything is written, every destination is checked
(`cmp.domain.exchange.transfer`, S2-04):

| Destination | Outcome |
|---|---|
| The processor has no recorded country | **refused** - a transfer the platform cannot place is one it cannot say is lawful |
| India | goes, as domestic |
| On the restricted list | **refused**, naming the notification |
| Abroad, and a purpose the person granted does not permit a cross-border transfer | **refused**, naming the purposes |
| Abroad otherwise | goes, under s.16 |

One failing destination refuses the whole export (422 `transfer_refused`,
every reason named), and the refusal is audited with the processors and
causes, never the people. An export that goes records each destination, its
country and the ground on `export_log.transfer_basis`, and each
`export_line` records the processor and country that row went to, as they
were at that moment. The **restricted list** is the Government's s.16
notifications kept as data (`/restricted-countries`): the DPO lists a country
with its notification and lifts it once; what belongs on it is Legal's to say.
A row with nothing granted - a withdrawal, exported so the agent stops -
carries no purpose to check.

Because each line names its destination, holder derivation for a rights
request reads the processor from the line. Before 0032 it read it from the
export's site, which one-per-project exports never had - so exports derived
no holders at all until this was fixed.

**Import.** A manifest of collected assets from a source, validated as a dry
run first (`POST /imports/validate` writes nothing), then written as a batch
that upserts on the source's own reference so a redelivered manifest cannot
duplicate. Errors are kept per line, and a line that is rejected changes
nothing: each runs in a savepoint, so a refused row cannot leave a collection
behind or alter one's declared count. Since 2026-12-17 the source must be the
importer's own (a collection owner reaches only their processors' sources) and
must collect for the project - deployed at one of its active sites or under a
processor approved on it; a row's site is looked up as the importer sees
sites; and a `consented` row's consent must be the person's current artefact,
not a withdrawal, granting at least one purpose, given on or before the
collection date and not lapsed by it.

**Who sees an export, a collection or an asset.** Reaching the project is not
enough for a collection owner (DCO, DCO Admin, RCO): an export is theirs if
they (or somebody they cover for) generated it or every person in it is from
a site they run, and a collection or asset is theirs if it was taken at a site
they run (2026-12-17). Before, a DCO running one campus of a project could
list, open and download an export another owner generated for another site.
The export picks each person's latest consent on the project before dropping
refusals, so a later refusal on a new notice version is not outvoted by an
older consent on the previous one.

**Collections and assets.** A collection is what a site gathered under a
project; an asset is one collected thing, which may hold several people. The
`asset_consent` junction says which consent covers which person in which
asset. A person in an asset with no consent is a **bystander** - the row is
kept, visibly, so the exception can be dealt with rather than hidden. The
6-hourly reconciliation flags unmapped assets and never deletes.

Each person's appearance in an asset carries a **disposition**: active, or
what a rights request decided about it - erased, redacted, retained,
quarantined. Erasure changes the junction row, never the asset, because an
asset holding three people is not deleted when one of them asks.

## Delegation

Any member of staff can delegate for a period (Delegate, in the console).
The delegate sees and acts on the delegator's rows, under their own name and
audited as themselves, until the period ends or either party ends it early.
It hands over a workload, not a role.

## Where this is enforced

| Rule | Where |
|---|---|
| Only an approved project's site may have a link | `cmp_link_coherent()` trigger |
| A link serves the notice in force | the link row's `notice_id`, moved by publication (`move_links_to_notice`); no remint |
| A site's source belongs to a processor the project approved | `add_site` in the projects service |
| Categories on a purpose are itemised | `CHECK cardinality(data_categories) >= 1` |
| The disclosure record and the file agree | one transaction in the exchange service |
| A bystander is a visible row | nullable `consent_id` on `asset_consent`, with a CHECK |

Related reading: [roles-and-access.md](roles-and-access.md) for who sees what,
[consent-lifecycle.md](consent-lifecycle.md) for what happens once a link is
opened, and [rights-requests.md](rights-requests.md) for how exports and
assets become the holders of a person's data.
