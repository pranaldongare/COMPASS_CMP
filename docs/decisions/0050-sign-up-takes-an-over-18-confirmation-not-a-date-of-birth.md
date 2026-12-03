# 0050: Sign-up takes an over-18 confirmation, not a date of birth; passwords are 8 or more

- Status: accepted
- Date: 2026-12-03
- Migration: 0078
- Amends: the age question in `cmp.domain.users.age` (S2-01), and the password
  minimum in the security types

## Context

The product owner asked (2026-12-03) for two changes:

1. Remove the date of birth from sign-up, and use a checkbox reading **"I confirm
   I am over 18 years"** instead. Record it, and allow sign-up only with it.
2. Lower the minimum password length from 12 to 8, keeping the complexity rules
   as they are. There are no composition rules, so length is the only rule.

They also decided (2026-12-03):
- **Where the checkbox applies:** all three places the platform asked for a date
  of birth:
  - portal sign-up;
  - sign-up through a consent link;
  - the portal's prompt to an account with no age, shown at the next sign-in.
- **Account page:** the portal's Account page no longer shows or edits a date of
  birth.

Section 9 of the DPDP Act still applies: there is no guardian route yet, so the
platform creates no account for, and records no consent from, a child. A
self-declaration is weaker evidence than a date of birth; it is the product
owner's choice. The planned verification of children
([minor-data-principals-plan.md](../plans/minor-data-principals-plan.md)) builds on
it later.

## Decision

1. **`auth_user.adult_confirmed_at`** records when the person confirmed it.
   - Where it is given:
     - at sign-up (`POST /auth/register`, `adult_confirmed: true`);
     - through a consent link (`POST /c/{token}/register`);
     - on the portal (`PATCH /me`, `adult_confirmed: true`).
   - The first confirmation stands.
   - Each confirmation is on the trail as `user.adult_confirmed`, with where it was
     given. It is visible in the person's own activity and included in their
     access request package.
2. **Without it, sign-up creates nothing:** 422 `adult_confirmation_required` on
   `adult_confirmed`.
   - It is checked before the contact is looked up, so the answer is the same
     whoever holds the contact.
   - A consent link spends no use on a refused sign-up.
3. **One rule for the age: `cmp_person_is_minor(minor_until, adult_confirmed_at)`.**
   - A date of birth on record decides first: a person whose date says child is a
     child, whatever box they ticked.
   - Otherwise the confirmation makes them an adult.
   - Otherwise the answer is NULL, meaning unknown, not adult.
   - Every reader of `is_minor` uses it: the API, `capture`'s refusal, and the Data
     Collection Tool's list.
4. **Dates of birth already on record stay in the database.**
   - The portal no longer asks for one, shows one, or edits one.
   - `PATCH /me` refuses a `dob` field, and so do both sign-up bodies.
5. **Passwords: 8 to 128 characters, still with no composition rules.**
   - Both API types, both portals' schemas, and the help and training text say so.
   - The account lockout and the second factor that every staff role has are
     unchanged.

## Consequences

- **The age rests on the person's word.** A child who ticks the box is recorded
  as an adult; the platform cannot tell. Verification of age, through DigiLocker
  or a document an officer reviews, is the minors plan's work and builds on this
  column.
- **Accounts with neither a date nor a confirmation** are asked at their next
  portal sign-in, as before. Withdrawing a consent and making a request stay open
  to them.
- **People confirmed by checkbox can now be tagged.** The Data Collection Tool's
  list marks them `is_minor=false`; before this change an unknown age was always
  `true`, never tagged.
- **Weaker passwords.** A shorter password is easier to guess. The lockout (five
  failures in thirty minutes per account, thirty per address) and the second
  factor carry more of the weight.
