# SPARC: end-to-end walkthrough

**Part A:** from registering a project to closing a person's rights request.
**Part B:** from a breach report to closing the breach.

**For:** managers and reviewers who want to see the whole path once, with the
person who acts at each step, the screen they use and what they should see.

## Who takes part

| Person | Role in SPARC | Signs in to | Sign-in ID |
|---|---|---|---|
| Administrator | Administrator | Console | `admin@cmp.local` |
| Neha Gupta | R&D User (owns the study) | Console | `neha.gupta@cmp.local` |
| Kavitha Raman | Data Protection Officer (DPO) | Console | `kavitha.raman@cmp.local` |
| Rohit Kulkarni | DCO Admin (third-party collection) | Console | `rohit.kulkarni@cmp.local` |
| Vikram Joshi | DCO (runs the collection site) | Console | `vikram.joshi@cmp.local` |
| The subject | Data Principal: the person whose data is collected | Portal | Their own mobile or email |

- **Console:** the staff application. Staff sign in with their email, password and
  a code sent by email.
- **Portal:** the public site for Data Principals. There is no password; they get a
  one-time code by text or email.
- Passwords are not written in this guide. Use the ones set for your test system.
- Names written like **Register a project** are the exact words on the screen.

**The example used throughout**

| Item | Value |
|---|---|
| Project | *Gait Study, Coimbatore 2026* (any name will do) |
| Processor (vendor that collects) | **SEED** (lab, contract CTR-2026-0114) |
| Collection site | **CIT** (data source `SRC-SEED-CIT`, "CIT campus, Coimbatore") |

---

## Before you start: one-time set-up (Administrator)

Do this once. In the demo data it is already done; check it rather than repeat it.

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| 0.1 | Administrator | **Users** → open **Vikram Joshi** | Click **Change processors**. Make sure **SEED** is ticked under **Collects for**. Save. | Vikram's account lists SEED. A DCO sees only the data sources of the processors they collect for. |
| 0.2 | Rohit Kulkarni | **Data sources** (under Registry) | Find **SRC-SEED-CIT**. If its owner is not Vikram, open the row's **⋯** menu → **Assign** → choose **Vikram Joshi**. | The CIT source shows Vikram as accountable. Every site on CIT, in any project, is then run by Vikram. |
| 0.3 | Kavitha Raman | **Breach settings** | Check **The organisation's board** has at least one mail ID, and copy **The public link** for breach reports. | Needed in Part B. |

> Step 0.2 is the normal way to give a DCO the work. To give one project's CIT site to
> a different DCO without moving the source, use **Who runs it** at step A9 instead.

---

# Part A: project, consent and rights request

## Stage 1: the R&D User registers the project

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A1 | Neha Gupta | Console → **Projects** | Click **Register a project**. Enter **Project name**, **Description**, and optionally **Internal name** and **Requesting team**. | The registration form. |
| A2 | Neha Gupta | Same form, **Who will collect** | Tick **SEED**. A note explains where the project goes once approved: to SEED's DCO Admin. | SEED is ticked. |
| A3 | Neha Gupta | Same form | Click **Register project**. | The project opens, in **In Draft**. The page shows the progress bar (In Draft › Pending Approval › Approved) and a **What happens next** card listing what is still missing. |

## Stage 2: the notice

The notice is what the subject reads before consenting. Only the DPO approves its
wording.

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A4 | Neha Gupta | Project → **Setup** tab → **Notices** card | **Either:** click **Upload a notice document**, choose the filled DPDP notice template (.docx), click **Check the document**, then **Create the notice**. **Or:** click **Use a notice template**, enter the template ID from the DPO (for example TPL-0007), click **Look up**, then **Make this project's notice from it**. | The notice is created as **Draft**, with its purposes. |

## Stage 3: approval evidence and submission

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A5 | Neha Gupta | Project → **Setup** tab | Click **Upload approval**. Choose the **Type** (security, legal, Knox or other), enter the **Reference number** and the **Approved on** date (not later than today), attach the **Proof document**, click **Upload approval**. | The approval is listed. An approval without a proof file does not count. |
| A6 | Neha Gupta | Project → **What happens next** | Click **Pending Approval**. | The project moves to **Pending Approval**. Kavitha is emailed. |

## Stage 4: the DPO reviews and approves

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A7 | Kavitha Raman | Console dashboard → **Needs attention** → **Projects pending approval** | Open the project. **What happens next** lists what still blocks approval, with links. | The list of blockers, for example a purpose to activate or a language to approve. |
| A8a | Kavitha Raman | **Purposes** (from the link) | Activate each purpose the notice carries. | Each purpose is **Active**. |
| A8b | Kavitha Raman | The notice | Correct the wording if needed (**Edit English text**), add languages with **Add language**, then click **Approve** for each language. | Each language shows approved. The approved text is fingerprinted; every consent is matched against it. |
| A8c | Kavitha Raman | Back on the project | Click **Approved**, add an optional note, click **Confirm**. | The project is **Approved**. The notice is published and can no longer be edited. Neha is emailed. The project now appears for the DCO Admin. |

> **To send it back instead:** click **In Draft** and give a reason. Neha is emailed
> the reason and the project returns to Stage 2 or 3.

## Stage 5: the DCO Admin adds the CIT site and the DCO is assigned

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A9 | Rohit Kulkarni | Console → **Projects** → the approved project → **Consent** tab | Click **Add site**. Choose the **Data source** **CIT campus (SRC-SEED-CIT)**. Only SEED's sources are offered. Type the **Location**, for example "CIT campus, Coimbatore". Click **Add collection site**. | The CIT site is listed on the project. Its owner is the owner of the CIT source: Vikram, from step 0.2. |
| A10 | (automatic) | Email | Nothing to do. | Vikram is emailed that the project's collection is now his. The project appears in his **Projects** list. |
| A10b | Rohit Kulkarni *(only if needed)* | Site row → **Who runs it** | Choose another DCO for this project's site only, then **Assign**. The data source keeps its own owner. | The new DCO is emailed instead. |

> Adding a site after the notice is published adds a recipient of the data. The
> screen then says a new version of the notice is needed before collecting there.
> To avoid this in a demo, add the site the same day, before any consent is taken,
> and follow what the screen says.

## Stage 6: the DCO creates the consent link

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A11 | Vikram Joshi | Console → **Projects** → the project → **Consent** tab | On the CIT site's row, click **Create link**. | The link form. |
| A12 | Vikram Joshi | Link form | Set when it expires (required) and how many times it may be used. Click **Create link**. | The link is shown under **Copy this now**. It opens on the portal, not the console. |
| A13 | Vikram Joshi | — | Copy the link and send it to the subjects: email, SMS, QR code at the campus. | **Consent links** lists the link as live, with its expiry and use count. |

> **Replace link** issues a new URL and stops the old one at once. **Change expiry**
> moves the end date and keeps the same URL.

## Stage 7: the subject consents through the link (portal)

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A14 | Subject | Opens the link on phone or computer | — | The page names the study and the place (CIT), with four steps: **Your details**, **Confirm**, **The notice**, **Done**. |
| A15 | Subject | **Your details** | **First time?** Click **Create one** under "No account yet?". Fill in **Full name**, **Mobile number**, **Email address** (optional), tick **I confirm I am over 18 years** (required), click **Create account**, enter the codes, then **Confirm and sign in**. The person is brought back to the link. **Already registered?** Choose **Send my code to** mobile or email, type it, click **Send the code**. | A one-time code arrives. Someone who registered before but has not yet confirmed being over 18 is asked to tick it before the notice opens. |
| A16 | Subject | **Confirm** | Type the code, click **Verify and continue**. | The notice opens. |
| A17 | Subject | **The notice** | Read the notice (**Read this in** changes the language). Under **What are you agreeing to?** choose **I agree** or **I do not agree** for every purpose; nothing is pre-ticked. Click **Record my choices** (or **Decline everything**). | **Your choices are recorded**, with a reference. A receipt is sent by SMS or email. |
| A18 | Staff (Vikram, Rohit, Kavitha) | Console → **Consents**, or the project's **Consent** tab | Open the new record. | The person is listed as **Consented** or **Partial**, with the purposes agreed and refused and the exact notice text they saw. |

The subject can now sign in to the portal at any time. **My consents** shows the
consent, its purposes, the notice and its history. **Withdraw** works purpose by purpose.

## Stage 8: the subject raises a rights request (portal)

This example is an **access request**: "What do you hold about me?". The notes at the
end of this part say what changes for an erasure request.

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A19 | Subject | Portal → **Sign in** | Choose **Mobile** or **Email**, click **Send code**, type the code, click **Verify**. | **Home**. |
| A20 | Subject | **My requests** → **Make a request** | Under **What are you asking for** choose **Access (s.11)**. Write the request in **Your request**. Optionally **Add documents** (PDF, image, text or Word). Click **Send the request**. | A reference **RR-…** and the date they will hear by. A request made signed in counts as verified, so the legal clock starts at once. |
| A21 | (automatic) | Email | — | Kavitha is emailed that a request has arrived. |

> **Without an account:** on the sign-in page, **Your rights and how to exercise them**
> → **Make a request**. The person is verified by a code sent to the contact SPARC
> already holds.

## Stage 9: the DPO works the request

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A22 | Kavitha Raman | Console → **Rights requests** | Open RR-…. | The request opens on where it stands: due date, current step, who has it, next move. Identity is already verified. |
| A23 | Kavitha Raman | **A valid … request?** | Confirm it is a valid access request. Click **Confirm classification**. | **Next step** appears. *To refuse instead:* **Refuse this request**, write the reason, **Refuse and close**. The person is told why, with the grievance route. |
| A24 | Kavitha Raman | **Next step** | Click **In progress**. | SPARC reads the records by itself to find who holds the person's data. |
| A25 | Kavitha Raman | **Holders** | Review the holders found. In this example the consent came through the project, so the project's DCO Admin, **Rohit Kulkarni**, answers for it. If there is more than one DCO Admin, choose one under **Which DCO Admin answers**. Click **Confirm who answers**. | Rohit is listed as holder. |
| A26 | Kavitha Raman | Holder row | Optionally open it to read or change **What their ticket will ask**. Click **Send tickets**. | The request moves to **Awaiting holders**. Rohit is emailed that a ticket is waiting, with its answer-by date. |

> **Who answers depends on what the records show.** If data from the project was
> exported to SEED or assets were imported, SEED is found as a holder too. A vendor
> outside the organisation is emailed a link and answers on the portal after a code;
> a colleague with a console login answers in **My tasks**. Anyone else can be added
> with **Add a holder**.

## Stage 10: the holder answers the ticket

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A27 | Rohit Kulkarni | Console → **My tasks** (the sidebar shows a count) → **To do** | Click **Answer** on the ticket. | The ticket shows what is asked, what SPARC already knows about the person and, if DataVault is connected, **Held in DataVault for this project**. |
| A28 | Rohit Kulkarni | **Answer the ticket** | Choose what was done (**Completed**, **Partially Done** or **Not Applicable**). Say what is held and what was done, attach proof (for example an extract), click **Submit answer**. *To ask a question first:* **Messages** → **Send message**. A message does not answer the ticket. | The ticket moves to **Waiting on the Privacy Office**. Kavitha is told. |

## Stage 11: the DPO accepts the answer, responds and closes

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| A29 | Kavitha Raman | The request → **Holders** | Rohit's row shows **Answered - review**. Open it, read it, click **Accept the answer**. *If something is missing:* **Send back**, with what is missing. | The answer counts. With every ticket accepted, the request moves to **Collating** by itself. |
| A30 | Kavitha Raman | **Response** tab | Write **The response**. Click **Attach files** for what goes with it (for example the extract Rohit sent). Choose the outcome: **Complete**, or **Partial** if anything remains. Click **Release and close**. | The request is **Closed**. The subject is emailed. |
| A31 | Subject | Portal → **My requests** | Open the request. | **Your answer**, with **Download** for each file. The request shows **Ready to download** in the list. |
| A32 | Subject *(optional)* | Same request | If not satisfied: **Dispute this answer**, say what was wrong, click **Raise the grievance**. | A grievance linked to the original request, decided by the DPO. One about the DPO's own decision goes to the Administrator. |

**Clocks and reminders while this runs**

- The request's due date shows on every screen. The holder's **Answer by** date can
  be moved with **Change the date**, but never past the request's own due date.
- An overdue holder is reminded every day automatically. **Send a reminder** sends one
  now. **Send final reminder**, once overdue, lets the response go out partial.

**If the request is an erasure (s.12(3)) instead of access**

- At A23, confirm **They mean erasure**. Erasure is not the same as withdrawal.
- On each holder's ticket, SPARC lists each item they hold and what to do with it.
- **Find what is held**: for each asset, choose **Erase**, **Redact**, **Retain** (with a
  date) or **Quarantine**, give the basis, **Record the decision**, then **Apply**.
- If DataVault is connected, **Erase in DataVault** sends the erasure there after a
  confirmation.
- **Complete** is offered only when everything was carried out with evidence.

---

# Part B: personal data breach, from report to close

**Example:** the subject from Part A notices that their consent receipt and a second
person's details were emailed to the wrong address. They report it.

The platform logs, drafts, tracks every clock and mails the organisation's board. It
**never** sends anything to the DPDP Board or CERT-In by itself: a person does that
through the regulator's own channel and records the proof in SPARC.

## The clocks at a glance

| Duty | Starts when | Due |
|---|---|---|
| Tell the organisation's board | First **yes** on validation | 30 minutes |
| Report to CERT-In (only if a reportable cyber incident) | **First noticed** time | 6 hours |
| Initial intimation to the DPDP Board | First **yes** on validation | Without delay; tracked on **Duties** |
| Notice to each affected person | First **yes** on validation | Without delay; tracked on **Duties** |
| Detailed report to the DPDP Board | First **yes** on validation | 72 hours |

## Stage 1: the report arrives

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B1 | Subject | Portal → **Your rights** → **Report an incident** (or the public link from step 0.3) | Fill in **Your name**, **Your email**, **What happened in one line** and **What happened**. Add anything under **More details (optional)**. Click **Send code**, type the emailed code in **The code we sent**, click **Send the report**. | A reference **INC-…**, also emailed. No account is needed. |
| B2 | (automatic) | Email | — | Kavitha and the Legal office are mailed that a report arrived. If neither claims or dismisses it within 30 minutes, the escalation list is mailed. |

> **Staff can also log one directly:** **Breaches** → **Log an incident**, with the
> time it was **First noticed**, not now. Under **What is known so far**, answer what
> you can.

## Stage 2: the DPO takes it up

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B3 | Kavitha Raman | Console → **Breaches** → **Reported through the public link** | Click **Open report**, then **Claim for this office**. *Or* **Dismiss** it with a reason. | It becomes an incident in the DPO's register under the same INC reference. The Legal office no longer sees it. |
| B4 | Kavitha Raman | Incident → **Details** | Click **Send acknowledgement**. | The reporter is thanked and told the office is dealing with it. Nothing else is sent. |
| B5 | Kavitha Raman | Incident → **Duties** | Only if it may be a reportable cyber incident: **Mark reportable to CERT-In**. A wrongly sent email is not, so skip this step in the example. | The CERT-In duty starts its 6-hour clock from first noticed. |

On the breach page, **Next** at the top always names the one step to take now, with
its clock. The work is in tabs: **Duties**, **Validation**, **Reports**,
**People & notices**, **Tickets**, **Assessment**, **Attachments**, **Activity**.

## Stage 3: validation

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B6 | Kavitha Raman | **Validation** tab | Record whether it is a personal data breach under s.2(u), with the reasoning. In the example: **yes**. | A **BR-…** reference is given. The DPDP Board and affected-people duties start, and the 30-minute clock to tell the organisation's board. |

> A **no** sets those duties aside and keeps the reasoning. A later yes brings them
> back; nothing already sent is sent again.

## Stage 4: tell the organisation's board (within 30 minutes)

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B7 | Kavitha Raman | **Next**, or **Duties** | Click **Notify Organization Board**. A report is drafted from what the incident holds; edit as needed. Under **Who it goes to**, the board's list is ticked. Untick anyone, or add a **Mail ID** with **Add for this report**. **Mandatory** addresses cannot be removed. Click **Send to the board**. | The duty is done when the mail lands. If no address was reached, **Reports** → **Address by address** shows which failed; **Try again** resends. |

## Stage 5: reports to the regulators

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B8 | Kavitha Raman | **Reports** tab | Click **Draft it** for each report that applies: the **initial intimation** to the DPDP Board, the **72-hour report**, the **report to CERT-In** if marked, and optionally the **closure report**. | Each is its own draft, prefilled from the incident, yours to rewrite. |
| B9 | Kavitha Raman | Each draft | Choose who it goes to and click **Finalise and tell the board**. | The report is frozen, and the organisation's board is mailed a copy for information. Nothing goes to the regulator. To change it later: **New version**. |
| B10 | Kavitha Raman | Outside SPARC | Send the report to the DPDP Board (or CERT-In) through the regulator's own channel. | — |
| B11 | Kavitha Raman | Same report → **Record as sent** | Attach the proof of internal approval and the mail sent. Give when it was sent and the reference returned. If the reference has not come back yet: **Attach and finish later**. | Recording it is what completes the duty. |

## Stage 6: the people affected

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B12 | Kavitha Raman | **People & notices** → **Affected people** → **Add people** | Choose how: **From a project or activity** (here, the Gait Study project or its CIT site), **From a vendor** (SEED), **From a data source** (CIT), **Upload an Excel list**, or **Add by mail ID or mobile number**. | The people are listed. Adding someone tells them nothing yet. |
| B13 | Kavitha Raman | **Assessment** | Keep it current: what happened, consequences, what was done, what people can do. | The notice is drafted from this. |
| B14 | Kavitha Raman | **People & notices** | Click **Draft the notice**, edit, **Save draft**, **Approve**. Then click the send button, which names the count, for example **Send to all 2 affected people**. | Every affected person is mailed and sent an SMS. |
| B15 | Subject | Email or SMS; Portal → **Personal data breach notices** | Open the notice. | **What happened**, **What it may mean for you**, **What we have done, and are doing**, **What you can do**, **Questions**. |

## Stage 7: tickets to the people who must act

In the example, the DCO who runs the CIT site, Vikram, must confirm how the receipt
went to the wrong address and stop it happening again.

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B16 | Kavitha Raman | **Tickets** tab → **Assign a ticket** | Choose **Staff member**. In **Assign to**, type three or more letters ("Vik") and pick **Vikram Joshi**. Write the **Instruction**, set an optional **Resolve by** date and **Attachment**, click **Assign ticket**. | The ticket is listed as open. Vikram is emailed only that a ticket from the Privacy Office is waiting; the email names no breach. |
| B17 | Vikram Joshi | Console → **My tasks** → breach ticket | Click **Answer**. On **Answer the ticket**, choose what was done, describe it, attach proof, click **Submit answer**. Questions go on **Messages**. If the date will not work: **Change the date**, with a reason. | Vikram sees only the breach reference, the instruction, the thread and the date; nothing else from the register. |
| B18 | Kavitha Raman | **Tickets** → **Review the answer** | Read **Their answer**. Click **Close the ticket**, or **Send back** with what is missing. | The ticket is closed. |

> **Someone without a console login**, on one of the organisation's email domains:
> choose **Person without a console account**, with their **Name** and **Work email**.
> They get a temporary login for this breach only. A ticket holder can also
> **Add a colleague**.

## Stage 8: closing the breach

| # | Who | Where | What to do | What you should see |
|---|---|---|---|---|
| B19 | Kavitha Raman | Breach page → **Close the breach** | Check the list under it of anything still in the way. A breach closes only when it is validated, every duty is done or not applicable, and no ticket is open. Then close it. | The breach is **Closed**. Temporary logins become read-only. |

---

## Summary: who does what

| Step | Neha (R&D) | Kavitha (DPO) | Rohit (DCO Admin) | Vikram (DCO) | Subject |
|---|---|---|---|---|---|
| Register project, choose SEED | ✔ | | | | |
| Notice and approval proof, submit | ✔ | | | | |
| Approve notice and project | | ✔ | | | |
| Add CIT site (DCO assigned) | | | ✔ | | |
| Create consent link | | | | ✔ | |
| Give consent | | | | | ✔ |
| Raise rights request | | | | | ✔ |
| Classify, find holders, send tickets | | ✔ | | | |
| Answer rights ticket | | | ✔ | | |
| Accept, respond, close | | ✔ | | | |
| Report breach | | | | | ✔ |
| Claim, validate, board, reports, notices | | ✔ | | | |
| Answer breach ticket | | | | ✔ | |
| Close tickets and breach | | ✔ | | | |

## Every email sent along the way

| When | Who is emailed |
|---|---|
| Project submitted (A6) | Kavitha |
| Project approved or sent back (A8c) | Neha |
| CIT site added (A9) | Vikram: the collection is his |
| Consent recorded (A17) | Subject: receipt |
| Rights request received (A20) | Subject: reference; Kavitha: new request |
| Ticket sent (A26) | Rohit |
| Answer submitted (A28) | Kavitha |
| Request closed (A30) | Subject |
| Breach report sent (B1) | Subject: reference; Kavitha and Legal: new report |
| Board notified (B7, B9) | Organisation's board |
| Breach notice (B14) | Every affected person, by email and SMS |
| Breach ticket (B16) | Vikram (no breach details) |
