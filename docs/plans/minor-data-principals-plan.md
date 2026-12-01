# Children as data principals: requirements and plan

Status: **agreed scope, not started** (2026-12-01). The product owner's
decisions are in section 8; two questions remain open in section 7.

## 1. What the law asks

> **Source caveat.** The official texts (the Gazette PDF on pib.gov.in, the
> DigiLocker partner documents on digilocker.gov.in and api-setu.in) could not
> be opened from the build environment, which blocks those hosts. What follows
> is from the Act as already implemented in this codebase and from secondary
> commentary found by search. Every item marked **(verify)** must be checked
> against the notified Rules and the DigiLocker specification the organisation
> is given, before Legal signs off.

### The Act (DPDP Act 2023)

| Provision | What it asks | How it lands here |
|---|---|---|
| s.2(f) | A **child** is anyone under 18 | Already: `cmp_is_minor()` over `minor_until` |
| s.9(1) | **Verifiable consent of the parent or lawful guardian** before processing *any* personal data of a child | The missing piece: today the platform refuses every child |
| s.9(2) | No processing **likely to cause any detrimental effect** on a child's well-being | A recorded, reviewed child-risk assessment on every purpose open to children |
| s.9(3) | No **tracking, behavioural monitoring or targeted advertising** directed at children | Enforced on the purpose, the processors and exports, not only on screens |
| s.9(4)-(5) | Classes of fiduciaries and purposes may be exempted by rules | The exemption schedule (below) recorded per purpose, with its condition |
| Penalty schedule | Breach of s.9 obligations: up to **₹200 crore** | Why this is a P0 in the gap assessment |

### The Rules (DPDP Rules 2025, notified November 2025)

- **Rule 10, verifiable consent for a child (verify the wording).** Before
  processing, the fiduciary does **due diligence that the person identifying as
  the parent is an identifiable adult**. Two routes:
  1. **Details already held:** reliable identity and age details the fiduciary
     already has, for example from the parent's own registration.
  2. **Details given now:** identity and age details the parent provides
     voluntarily, or a **virtual token mapped to them**, issued by an
     **authorised entity**: one entrusted by law or by government with issuing
     them, **including a Digital Locker service provider**.
- **Rule 11, persons with disability (verify).** The same for a **lawful
  guardian** of a person with a disability: the fiduciary verifies the guardian
  is appointed by a court, a designated authority or a local-level committee
  under the applicable law.
- **Exemption schedule (verify, and verify the rule number - commentary says
  Rule 12 or the Fourth Schedule).** Part A: classes of fiduciaries
  (clinical and health establishments, educational institutions, crèches and
  day-care, child transport, and others) exempt from s.9(1) and/or s.9(3) only
  to the extent their processing is for the listed purpose. Part B: purposes
  (for example the child's health, education, safety, and confirming a user is
  not a child). Each exemption carries a condition and must not be stretched.
- **Commencement (verify).** Commentary gives **13 May 2027** (18 months after
  publication) for Rule 10 and the substantive duties. There is time to build,
  test and onboard with DigiLocker first.
- **Silent, as far as commentary shows (verify):** notice to the parent beyond
  the general notice rules, withdrawal by the parent, and what happens at 18.
  The plan treats these as policy decisions for Legal (questions 4 and 5).

## 2. Where the platform stands

- Every account may carry a date of birth (`auth_user.dob`, sealed, with a
  `minor_until` date). `cmp_is_minor()` is the single test, and an unknown age
  is never treated as adult (`cmp.domain.users.age`).
- A child is **refused**: no account is created for one and no consent is
  recorded from one. A consent waits for a date of birth when none is known.
- `purpose.permitted_for_minors` exists. It is the s.9(3) intent, and never
  stood in for the guardian.
- Nominations (s.14) exist: a person may name a nominee who acts for them. The
  guardian is a different relationship (it begins at once, not on death or
  incapacity), but the nominee's screens and checks are a pattern to reuse.
- The HR track parked "dependents under 18 in wellness activities" until this
  route exists (OP-2).
- The 2026-09-17 gap assessment lists the missing guardian route as **P0**
  (s.9(1)) and incomplete child safeguards as **P1** (s.9(2)-(3)).

## 3. The model

**The guardian is an ordinary portal account, verified as an adult. The child
is a data principal with no login of their own, held by the guardian.**

```
guardian (portal account, verified adult)
   │  guardian_link: relationship, how verified, evidence, from / until
   ▼
child (data principal record: name, date of birth, no contact, no password)
   │
   ▼
consent_artefact: principal = child, given_by = guardian, verification = ref
```

### New records

| Record | Holds |
|---|---|
| `adult_verification` | One per guardian account per verification: route (`digilocker`, `held_details`, `document_review`), result, when, by whom (an officer for a review), the DigiLocker transaction reference (hashed), and nothing more than the route needs (data minimisation: not the guardian's full DigiLocker profile) |
| `guardian_link` | Child ↔ guardian: relationship (`parent` now; `lawful_guardian` later), status (`active`, `ended`), started, ended and why (`aged_out`, `revoked`, `replaced`), and for a lawful guardian the court or authority order, reviewed by an officer |
| child on `auth_user` | `account_kind = child` (or a sibling table): name and date of birth, sealed as now; no contact, no password, no sign-in |
| `consent_artefact` | Adds `given_by_user_id` (the guardian) and `verification_id`; the artefact's hash covers both, so the record proves who consented and how they were verified |
| `purpose` | Adds the **s.9(2) child-risk assessment** (sealed text, reviewed by and when), the **s.9(3) declaration**, and an optional **exemption** (schedule class or purpose, with its condition) |

### Rules the server enforces

1. A child's consent is recorded only from a **guardian with an active link and
   a current adult verification**. A child alone is still refused.
2. Only purposes **open to children** (`permitted_for_minors`) with a **reviewed
   risk assessment** can be granted for a child. A purpose open to children
   cannot permit cross-border transfer without the DPO's explicit sign-off,
   and that check moves from the screen to the server.
3. **s.9(3) downstream:** an export or DataVault message about a child carries
   a `child` flag. Processors on such purposes must confirm no tracking,
   behavioural monitoring or targeted advertising. That confirmation is a new
   field on the project-processor terms.
4. The guardian **withdraws, sees and exercises rights** for the child from the
   portal. The child's records are in the guardian's portal under **My
   children**.
5. **At 18** (`minor_until`), a nightly job ends the link (`aged_out`), tells
   the guardian and, where a contact is given, the now-adult. Their consents
   follow the policy Legal chooses (question 4).

## 4. DigiLocker

### How it fits the architecture

DigiLocker is an OAuth 2.0 / OpenID Connect provider run by NeGD (MeitY), with
PKCE supported (per the partner specification, **verify the version given**).
The organisation registers as a **Requester / Authorised Partner** and receives
a client ID and secret.

```
Portal (AWS)                 Relay (SQS)            API (inside)                  DigiLocker
 "Verify with DigiLocker" ──► POST /guardians/verify/start ──► state + PKCE in Redis
                          ◄── authorize URL ◄─────────────────
 browser ─────────────────────────────────────────────────────────────────────────► sign in + consent
 /guardian/verified?code&state ◄──────────────────────────────────────────────────── redirect
 POST /guardians/verify/finish {code,state} ─► relay ─► API ─► token + user details ─► (outbound HTTPS)
                                                         └─ is the DigiLocker DOB ≥ 18 years? record the result
```

- The **client secret stays inside** with the API, like the VerifyEmail key:
  sealed, set by the administrator on a **DigiLocker connection** page (address,
  client ID, secret, on/off), never served.
- The token exchange and the user-details call are **outbound from inside**. The
  inside network must allow the DigiLocker API host. The relay only needs the
  two portal routes on its allow-list.
- **What is kept:** that this account was verified adult, when, by DigiLocker,
  and the transaction reference, hashed. Not the Aadhaar XML or the document
  list. If DigiLocker offers an age-only attribute or token, use that instead of
  the date of birth (**verify**: no source confirmed one).
- **Matching the right person:** DigiLocker proves the person who signed in to
  DigiLocker is an adult. The portal account they are signed in to proves the
  contact. The plan records both on the verification. A mismatch in name is
  shown to an officer, not refused automatically (open question for Legal).
- **Development:** a stand-in, like the VerifyEmail one, answers on a developer's
  machine. The real sandbox comes with onboarding (**verify** its availability).

### What DigiLocker does *not* do (as far as could be found)

- It does not prove **the relationship**: that this adult is this child's parent.
  Rule 10 asks only that the parent is an identifiable adult. The parent
  declares the relationship, and the declaration is recorded. A lawful guardian
  (not a parent) uploads the order, and an officer reviews it.
- It does not, as far as could be found, return a child's identity on the
  guardian's behalf.

### The other routes

- **Details already held:** an adult already verified on this platform (a
  previous DigiLocker verification within a set period) is not asked again.
  Whether an employee confirmed by VerifyEmail counts is for Legal (question 2).
- **Document review:** a fallback where DigiLocker is down or the parent has no
  DigiLocker account. The parent uploads proof of identity and age, and an
  officer verifies it in a review queue and records the outcome. The file is
  deleted after review and only the outcome is kept (question 2).

## 5. Increments

| # | Increment | Contents |
|---|---|---|
| 1 | **Policy on the purpose** | Child-risk assessment, s.9(3) declaration, exemption field; server-side checks; the processor's no-tracking confirmation; migration; console purpose form; refusal stays as it is |
| 2 | **Adult verification** | `adult_verification`; DigiLocker connection page (administrator); OAuth + PKCE start/finish routes; relay allow-list; dev stand-in; held-details route; document-review queue for officers; audit events; tests |
| 3 | **Guardian and child** | `guardian_link`, child records; portal **My children**: add a child (name, date of birth, relationship, for a lawful guardian the order); officer review of lawful-guardian orders |
| 4 | **Consent for a child** | Consent link: "I am giving consent for my child" → sign in → verified adult → choose or add the child → the notice → purpose by purpose; artefact with `given_by` and the verification; consent record PDF names both |
| 5 | **Rights and withdrawal for a child** | The guardian withdraws and makes rights requests for the child; the officer sees the child and the guardian on the request; erasure and DataVault carry the child flag |
| 6 | **At 18, and the console** | Nightly ageing-out job and notices; consent register filters (child, guardian route); analytics: consents for children, verifications by route, links aged out (small numbers withheld); exports flagged |
| 7 | **Finish** | ADR, help, training, UAT, privacy notice text, DPIA notes, docs; full gates; Legal review of every sentence a guardian reads |

Each increment is committed on its own. Until increment 4 ships, a child is
refused exactly as today.

## 6. Dependencies and risks

- **DigiLocker onboarding** with NeGD / API Setu: eligibility of a private
  organisation, agreements, sandbox and approval time are not confirmed. This
  is the longest lead item, so apply early. Increments 1 and 3 do not depend on
  it, and the document-review route lets increments 4-6 work without it.
- **Network:** the inside network must reach DigiLocker's API host over HTTPS.
- **Legal text:** the Rules' exact wording (Rule 10, Rule 11, the exemption
  schedule) must be read from the Gazette, and the notice a guardian sees
  reviewed by Legal.
- **Scope creep:** persons with disability (Rule 11) share most of the model. It
  is one more relationship plus a court-order review (question 5).

## 7. Questions still open

1. Has the organisation **applied to DigiLocker** as a Requester, or should the
   plan include that onboarding? (Longest lead item.)
2. Should an older child also see a **child-friendly notice** and give their own
   assent alongside the guardian's consent? The law does not ask for it; some
   ethics boards do.
3. Legal: does a **name mismatch** between the DigiLocker profile and the portal
   account go to an officer, or refuse?

## 8. Decisions (the product owner, 2026-12-01)

1. **Both uses, together:** R&D studies with children (the DPO's office) and HR
   dependents in wellness activities (the Legal office, closing OP-2). One
   guardian model serves both; each office sees its own children's records.
2. **Every verification route:** DigiLocker; **officer document review** as the
   fallback (the file deleted after review, the outcome kept); **already
   verified here** (an earlier DigiLocker verification on this platform is not
   asked again within a set period); and **employees count as known** - an
   employee VerifyEmail confirms active is treated as an adult whose identity
   and age the organisation already holds (Rule 10's first route).
3. **At 18, the consents lapse unless confirmed:** the now-adult is told, with a
   grace period (30 days to start, configurable) to confirm in their own name;
   unconfirmed consents lapse and the purpose's retention applies from the
   lapse.
4. **Parents only, for now.** Lawful guardians who are not parents, and Rule 11
   (guardians of adults with a disability), follow later; `guardian_link`
   leaves room for them (`relationship`, an order reviewed by an officer).
