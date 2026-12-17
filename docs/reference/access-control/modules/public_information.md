# Public Information: endpoint access

[Guide](../README.md) · [Role legend](../roles_and_scopes.md) · [Implementation notes](../implementation_notes.md)

19 operations; 19 appear in the existing OpenAPI/API docs. Snapshot `1757d50`.

| Method | Endpoint | Who has access | Authentication / anonymous |
| --- | --- | --- | --- |
| GET | `/notice/{notice_uuid}` | public | No session required; anonymous COND |
| GET | `/rights` | public | No session required; anonymous YES |
| GET | `/rights/nominations/{token}` | public | No session required; anonymous COND |
| POST | `/rights/nominations/{token}/accept` | public | No session required; anonymous COND |
| POST | `/rights/nominations/{token}/code` | public | No session required; anonymous COND |
| POST | `/rights/nominations/{token}/decline` | public | No session required; anonymous COND |
| POST | `/rights/nominee/requests` | public | No session required; anonymous COND |
| POST | `/rights/nominee/start` | public | No session required; anonymous COND |
| POST | `/rights/requests` | public | No session required; anonymous COND |
| POST | `/rights/requests/verify` | public | No session required; anonymous COND |
| GET | `/holder-tickets/session` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| GET | `/holder-tickets/{token}` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| POST | `/holder-tickets/{token}/code` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| POST | `/holder-tickets/{token}/verify` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| POST | `/holder-tickets/{token}/sign-out` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| GET | `/holder-tickets/{token}/ticket` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| POST | `/holder-tickets/{token}/messages` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| POST | `/holder-tickets/{token}/answer` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| POST | `/holder-tickets/{token}/answer-by` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |
| GET | `/holder-tickets/{token}/messages/{message_uuid}/evidence` | `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder` | No session required; anonymous COND |

## GET /notice/{notice_uuid}

Public notice viewer.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Published or superseded notice only; draft notices are not public.
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L64), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## GET /rights

How to make a rights request - Rule 9, Rule 14(1).

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Public information about exercising rights; no identity or role gate.
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L116), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## GET /rights/nominations/{token}

The acceptance link.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Valid nomination capability token required; no session required.
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L273), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/nominations/{token}/accept

Accept a nomination.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Valid nomination token plus contact code required to accept. The code proves the contact it was issued under: the nomination and that contact, one code live at a time, so which contact it proves is where it lived; a wrong code costs one try of that code's five, whichever contact it went to. Only a nominee account the acceptance makes is stamped, with that contact. An account already there, found by either recorded contact through `users.by_contact`, is linked to the nomination and stamped with nothing, since it may carry somebody else's address unproved; the link is open (breaches.md). A code issued under the nomination alone before 2026-11-08 is refused once (2026-11-08).
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L300), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/nominations/{token}/code

A code to one of the contacts recorded on the nomination.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Valid nomination token; code is sent to a contact recorded on that nomination. It is issued under the nomination and that contact and replaces the other contact's code in the same write (MULTI/EXEC), so one code is live, the last asked for (2026-11-08).
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L287), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/nominations/{token}/decline

Decline a nomination.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Valid nomination token plus contact code required to decline. The code is the one live, under whichever recorded contact it went to; a wrong code costs one try of its five (2026-11-08).
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L324), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/nominee/requests

A nominee makes a request on her behalf.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Accepted/usable nomination and nominee code required; trigger event is recorded and evidence is reviewed before substantive processing. A wrong code, a code of the wrong length and a spent budget of five tries answer 400 otp_invalid "Invalid or expired code", as a nomination not in effect does, so the answer says neither that the nomination is in effect nor that the contact typed at the start matched; only the limit of ten an hour per address answers 429 (2026-11-08). A code that is not four to ten digits is refused by the form's schema with 422 validation_failed, before anything is looked up, the same for every caller, as on every other code route; before bd6cef1 the form checked only the length, and a code that was not digits answered the neutral 400. The code is checked before anything about the request and spent only once the request is accepted (7bdb710): a kind the office does not take, a right the nomination did not include and an event other than death or incapacity are each a 422 on its own field and leave the code for the next try; of two requests at once with one code, one is recorded and the other answers 400 otp_invalid. Until 7bdb710 the code was spent first, and the right code then answered "Invalid or expired code".
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L369), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/nominee/start

A nominee identifies himself.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Nomination reference and a recorded nominee contact required for code delivery.
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L345), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/requests

Make a request without an account.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** Anyone may submit without an account. Contact verification and subsequent office checks govern processing; submission is not access to another person’s records. A contact with no account that is the address of a report an office dismissed, not yet erased, is sent a code at the address stored on the report, never the one typed; the reply is the same neutral sentence either way (0065): "Thank you. Your request has been recorded. If we hold records for the contact you gave, a verification code has been sent to the contact we hold for you." An account's code goes to its email, else its mobile, whichever contact was typed (2026-11-08).
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L212), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## POST /rights/requests/verify

Confirm the code.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** public.
- **Route guard:** `Public; no session dependency`.
- **Rules:** The request reference/contact verification code must match; no session required. Accepts, for a request with no account, the code sent to a dismissed reporter's stored address (0065). Every failure of a well-formed body answers 400 otp_invalid "Invalid or expired code": an unknown reference, one no code was sent for, a wrong code, a code of four to ten digits other than six and a spent budget of five tries, after which the code is discarded; the tries never answer 429, only the limit of 30 an hour per address does. A malformed body - a code of fewer than four or more than ten digits or not digits, or a reference shorter than six or longer than 24 characters - answers 422 validation_failed before anything is looked up, the same for every caller. Verifying stamps nothing on the account: it proves that whoever made the request holds the address it went to, not that the account's holder does, and `users.by_contact` may have attached the request to an account carrying somebody else's address unproved (2026-11-08).
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/api/routers/public/rights.py#L235), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/1757d5069ba723f260c88c45419c1286261a127f/backend/api/src/cmp/domain/rights/service.py#L1).

## GET /holder-tickets/session

Whether this browser holds an open ticket.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** Answers 204 when the browser's `cmp_ticket` cookie holds a live hour on an outside holder's ticket or a retention link's action, 401 `no_ticket` otherwise; says nothing about which ticket. Asked by the portals' `/dkms/decrypt` route before it opens any value for a ticket holder. On the relay allow-list. (Platform review, 2026-12-17)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/public/holder_tickets.py).

## GET /holder-tickets/{token}

What an outside holder's ticket link opens, before the code.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. Shows the reference, the holder's name, its state and date, and where the code goes - masked. Rate-limited per address (`holder_link_ip`). (0049, 2026-10-08)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## POST /holder-tickets/{token}/code

Send a code to the address on the ticket.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. The code goes to the address the ticket was sent to, never one typed. Rate-limited per ticket (`holder_ticket_code`, five an hour) and per address (`holder_link_act_ip`). (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## POST /holder-tickets/{token}/verify

Enter the code: an hour on the ticket.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. A right code (scope `holder_ticket`, five attempts) sets `cmp_ticket` for an hour (HOLDER_TICKET_SESSION_S). (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## POST /holder-tickets/{token}/sign-out

Close the ticket on this device.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** Ends the hour the cookie holds, if any, and clears the cookie. (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## GET /holder-tickets/{token}/ticket

The ticket, after the code.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. And the hour the code opened: the HttpOnly, SameSite=Strict `cmp_ticket` cookie, whose fingerprint in Redis names this ticket and this link (401 `code_needed` otherwise). What is asked, the erasure items, and the messages - the platform's brief of what it holds about the person first; sealed values as stored, opened by the portal. Reading marks the office's messages read. (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## POST /holder-tickets/{token}/messages

An outside holder writes to the Privacy Office.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. And the hour the code opened: the HttpOnly, SameSite=Strict `cmp_ticket` cookie, whose fingerprint in Redis names this ticket and this link (401 `code_needed` otherwise). Not on a closed request (409). A file up to 25 MB; every DPO is told. On the trail with no actor, side holder. (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## POST /holder-tickets/{token}/answer

An outside holder gives its answer.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. And the hour the code opened: the HttpOnly, SameSite=Strict `cmp_ticket` cookie, whose fingerprint in Redis names this ticket and this link (401 `code_needed` otherwise). Only an open ticket on an open request (409). What was done (done, partial, failed), what is held, and proof; it waits for the office to accept it or send it back. On the trail with no actor, channel `link`. (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## POST /holder-tickets/{token}/answer-by

Change the date the answer is due, with the reason.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. And the hour the code opened: the HttpOnly, SameSite=Strict `cmp_ticket` cookie, whose fingerprint in Redis names this ticket and this link (401 `code_needed` otherwise). The date a ticket is to be answered by, moved with the reason (2026-11-12). Only on an open request that is being worked on (409 `request_not_open`) and a ticket that is waiting (409 `ticket_not_open`). A reason is required (422); a date that has passed, a date after the response's own, and the date it already has are refused (422). No approval. The old date, the new one and the reason go on the ticket's thread and its contact log; the trail (`rights.ticket_date_changed`) holds the two dates, which side moved it, that a reason was given and the message that keeps it - never the words (ADR 0015). A ticket that had its final reminder waits again from the new date. Only while the ticket waits on its holder. The office's officers are told. On the trail with no actor, channel `link`.
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/public/holder_tickets.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/holder_link.py), [source 3](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).

## GET /holder-tickets/{token}/messages/{message_uuid}/evidence

Download a file on the ticket's messages.

| DPO | Admin | DCO | DCO Admin | RCO | R&D | Principal | Temporary holder | Legal PoC | HR PoC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | PUBLIC | NO | NO |

- **Who:** `dpo`, `admin`, `dco`, `dco_admin`, `rco`, `rnd_user`, `data_subject`, `breach_holder`.
- **Route guard:** `Public; no session dependency`.
- **Resolved gate:** `Public; no session dependency`.
- **Rules:** A valid ticket link: the token's keyed fingerprint names an issued ticket, and the link is that ticket's current one (a ticket sent to somebody else has a new link). Every failure is the same 404. Referrer-Policy no-referrer; the token is scrubbed from access logs. And the hour the code opened: the HttpOnly, SameSite=Strict `cmp_ticket` cookie, whose fingerprint in Redis names this ticket and this link (401 `code_needed` otherwise). A file on this ticket's thread only; every download is audited. (0049)
- **Evidence:** [source 1](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/api/routers/v1/rights.py), [source 2](https://github.com/pranaldongare/COMPASS_CMP/blob/HEAD/backend/api/src/cmp/domain/rights/service.py).
