/**
 * The staff console's help manual.
 *
 * Written against the screens as they are: every `[[Label]]` is the exact
 * words of a button, field or page, so a reader can match an instruction to
 * what they see. When a screen changes its words, the manual changes with it.
 */
import type { HelpSection, RoleOption } from "@/features/help/types";

export const ROLES: RoleOption[] = [
  { value: "dpo", label: "DPO" },
  { value: "admin", label: "Administrator" },
  { value: "rnd_user", label: "R&D User" },
  { value: "dco_admin", label: "DCO Admin" },
  { value: "dco", label: "DCO" },
  { value: "rco", label: "RCO" },
  { value: "legal", label: "Legal PoC" },
  { value: "hr_user", label: "HR PoC" },
  { value: "management", label: "Management" },
  { value: "breach_holder", label: "Temporary ticket holder" },
];

const COLLECTORS = ["dco_admin", "dco", "rco"];

export const INTRO =
  "How to use the staff console, task by task: signing in, registering projects and their notices, running collection, handling rights requests and personal data breaches, and reading the audit trail. Choose your role to see only the sections written for you, or search for what you want to do.";

export const SECTIONS: HelpSection[] = [
  {
    id: "introduction",
    title: "Introduction",
    summary: "What the platform is for, and who does what.",
    blocks: [
      {
        kind: "p",
        text: "SPARC records consent under the Digital Personal Data Protection Act 2023 and everything that follows from it: which studies may collect, what people were told, what they agreed to, who their data went to, and how their rights requests were answered. Everything anyone does is written to a tamper-evident audit trail.",
      },
      {
        kind: "terms",
        items: [
          {
            term: "DPO",
            meaning:
              "The Data Protection Officer. Keeps purposes and processors, writes and approves notices, approves projects, answers rights requests, handles incidents and personal data breaches, and reads the audit trail.",
          },
          {
            term: "Legal PoC",
            meaning:
              "The Legal office's officer, for the HR track: keeps its categories of HR activity, its purposes and notice templates, approves each template version, and answers the Legal office's rights requests, breaches and legal holds as the DPO does the DPO office's.",
          },
          {
            term: "HR PoC",
            meaning:
              "Runs HR activities in the categories assigned to them: creates each from a template version Legal approved, and answers the tickets addressed to them.",
          },
          {
            term: "Administrator",
            meaning:
              "Creates staff accounts and sets roles, keeps the wording of messages, and reviews grievances about the DPO.",
          },
          {
            term: "Management",
            meaning:
              "Reads the analytics and reports across both offices, and answers any ticket addressed to them.",
          },
          {
            term: "R&D User",
            meaning:
              "Registers research projects, brings their notice and approval, and submits them for review.",
          },
          {
            term: "DCO Admin",
            meaning:
              "Routes approved projects collected by third parties: adds their collection sites.",
          },
          {
            term: "DCO",
            meaning:
              "Data Collection Owner. Runs third-party collection sites: consent links, exports and imports.",
          },
          {
            term: "RCO",
            meaning:
              "R&D Collection Owner. Runs in-house collection, and answers rights tickets addressed to in-house teams.",
          },
          {
            term: "Temporary ticket holder",
            meaning:
              "Somebody inside the organisation without a console login whom the Privacy Office has asked to act on a breach, or to answer a rights ticket. Signs in like staff and sees only their own tickets, which they can still read once their part is over.",
          },
        ],
      },
      {
        kind: "note",
        text: "What you can see and do is decided by the server from your role. If a button in this manual is not on your screen, your role does not have it - it is not broken.",
      },
    ],
  },
  {
    id: "signing-in",
    title: "Signing in",
    summary: "Your password, then a six-digit code sent to your email.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Open the console. On the [[Sign in]] page type your work email or username in [[Email or username]] and your password in [[Password]], then click [[Sign in]].",
          "The page changes to [[OTP verification]] and says which email the code went to, with most of the address starred out.",
          "Type the code in the six boxes and click [[Verify and continue]]. The code works for five minutes; [[Send a new code]] sends another.",
          "You land on your [[Dashboard]]. Your initials are in the circle at the top right; click it to see your name and role.",
        ],
      },
      {
        kind: "steps",
        title: "Your first sign-in",
        items: [
          "Your administrator creates your account; an email invites you to [[Set your password]].",
          "Open the link in the email, type the [[Code]] it contains, choose a [[New password]] of at least 8 characters, confirm it and click [[Set the new password]].",
          "Your account is now active. Sign in as above.",
        ],
      },
      {
        kind: "list",
        title: "Good to know",
        items: [
          "Five wrong passwords lock the account for 30 minutes. The message never says which part was wrong.",
          "[[Forgotten your password?]] on the sign-in page sends a code to reset it. Setting a new password signs you out everywhere else.",
          "A session lasts at most eight hours, and ends after 30 minutes without activity. A warning appears before it ends.",
          "[[Sign out]] is in the account menu: click your initials, at the top right.",
        ],
      },
    ],
  },
  {
    id: "finding-your-way",
    title: "Finding your way around",
    summary: "The sidebar, the command palette and your notifications.",
    blocks: [
      {
        kind: "list",
        items: [
          "The sidebar lists only the sections your role has: your daily work first, then the modules - Overview, Consent management, Notices & purposes, Rights & incidents, Workflows, Data inventory, HR privacy, Security & audit, Settings and You. On a phone, the menu button at the top left opens it.",
          "On a record, the link above its title goes back to the list it came from, for example [[Rights requests]].",
          "Press ⌘K on a Mac, or Ctrl+K elsewhere, to open the command palette. Type a few letters of a page and press Enter. It also offers your recent pages, the theme switch and [[Sign out]].",
          "The bell at the top right opens [[Notifications]]: events on the records you can see, each linking to the page it is about.",
          "Lists search as you type. Each filter you set shows as a chip under the toolbar; its × removes just that filter.",
        ],
      },
      {
        kind: "note",
        title: "“Not part of your account”",
        text: "If you follow a link to a section your role does not have, the console says so and offers [[Go to dashboard]]. Nothing is wrong; that page belongs to another role.",
      },
    ],
  },
  {
    id: "dashboard",
    title: "Your dashboard",
    summary: "What needs you today, your work queues, and the position.",
    blocks: [
      {
        kind: "list",
        items: [
          "[[Needs attention]] lists only work you can act on, most urgent first - for example [[Requests awaiting verification]] or [[Projects pending approval]]. Each row opens the list that explains it, already filtered.",
          "Below it are your work queues; an empty queue is listed as clear rather than hidden.",
          "The DPO also sees [[Projects by stage]] and the [[Consent position]] across the platform.",
          "[[Recent activity]] shows the latest events on your records.",
        ],
      },
    ],
  },
  {
    id: "analytics",
    title: "Analytics and reports",
    summary:
      "Figures for a period against their targets, audit and health reports, and reports kept as files.",
    blocks: [
      {
        kind: "list",
        items: [
          "The Dashboard is what needs you today; [[Analytics]] is what happened over a period. Your tabs depend on your role: Management, the DPO and the Legal PoC see [[Management]], [[Analytics]] and [[Record of processing]]; the DPO and the Legal PoC also see [[Audit reports]] and [[Data quality]]; the administrator sees [[Audit reports]], [[Health]], [[Data quality]] and [[Settings]]; everyone else sees [[Your work]]. Every role with analytics sees [[Reports]].",
          "Choose the period at the top: the last 7 or 30 days, a month, a quarter, a calendar year, a financial year (April to March) or your own dates. Each figure shows the change since the period before, its target, and [[On target]], [[Watch]] or [[Off target]]. [[Needs attention]] at the top lists the figures off target, worst first.",
          "Click a figure for its own page: its line by [[Day]], [[Week]] or [[Month]] against the target, the two counts behind a rate, its breakdowns under [[Broken down]], exactly what it counts, and the numbers as a table to read or download as [[CSV]]. [[Back to the overview]] returns with the same period. Every chart has a [[Table]] switch with the same numbers.",
          "Charts open what they count. A chart's title opens the figure. A slice, bar or row opens the register behind it, narrowed to that part and to the same dates: [[Erasure]] on [[What people asked for]] opens the erasure requests received in the period. Where no register can show the part, it opens the figure broken down that way. A register your role does not have is never offered.",
          "[[Find a figure]] searches the tab's figures by their words; [[Show]] keeps only those off target, only the red ones, or only those with a target. [[Show every figure]] brings the charts back.",
          "In [[Audit reports]], choose an [[Event]] or a [[Role]], or search the entries; clicking a bar under [[By event]] or [[By role]] narrows the entries to it. An entry's record opens from the last column. [[Record of processing]] and [[Reports]] can be searched and filtered too, and each purpose, processor and source opens its own page.",
          "Management can choose one office or both; with both, [[Office by office]] sets them side by side, and a figure's page splits it by office. The DPO and the Legal PoC always see their own office's figures.",
          "A figure shown as [[< 5]] counts fewer people than the threshold the administrator set, so it is withheld to protect them.",
          "[[Audit reports]] lists what the audit trail recorded for the period: privileged actions, access to personal data, configuration and security events, and more. [[Make this a report]] saves it as CSV, Excel or PDF.",
          "[[Reports]]: [[New report]] makes one as PDF, Excel or CSV; it shows [[Being made]] until it is ready. Reports are kept until somebody deletes them. Every download and deletion is recorded on the audit trail. [[New schedule]] makes a report weekly, monthly or quarterly and emails it to the roles you choose.",
          "The administrator sets each figure's target and amber line, and the small-number threshold, under [[Settings]].",
        ],
      },
    ],
  },
  {
    id: "profile",
    title: "My profile and sessions",
    summary: "Contacts, a personal email, your active sessions and your password.",
    blocks: [
      {
        kind: "steps",
        title: "Add a personal email",
        items: [
          "Open the account menu (your initials, top right) and click [[My profile]]. The [[Contacts]] card shows your work email (it cannot be changed here).",
          "In the [[Personal email]] row click [[Add]], type the address and click [[Save and send a code]].",
          "Type the code sent to that address in [[Six-digit code]] and click [[Confirm]]. It can now sign you in to the portal as a person.",
        ],
      },
      {
        kind: "list",
        items: [
          "[[Active sessions]] lists where you are signed in. [[End session]] signs out another device; this one is marked [[this device]].",
          "[[Change your password]] needs your current password and signs out your other sessions.",
        ],
      },
    ],
  },
  {
    id: "purposes",
    title: "Purposes",
    summary: "What data is collected for, on what basis, and for how long.",
    roles: ["dpo", "admin", "legal"],
    blocks: [
      {
        kind: "steps",
        title: "Create and activate a purpose",
        items: [
          "Click [[Purposes]] under Governance, then [[New purpose]].",
          "Fill in [[Name]], [[Description]], [[What this allows]], tick the [[Data collected]], and choose the [[Lawful basis]], [[Retention (days)]], [[Retention basis]] and [[Erasure trigger]]. There is no code to type: the platform gives each purpose the next one, such as PUR-0012.",
          "Tick [[Transfer outside India is permitted for this purpose]] only if it is; exports abroad are refused otherwise. Leave [[May be used for data of children]] unticked unless it truly applies.",
          "Click [[Create purpose]]. It starts as [[Draft]] and can be edited; the code cannot.",
          "Click [[Activate]] on the purpose's page, or in the row's [[⋯]] menu. Only an active purpose can appear on a notice. [[Edit]] and [[Retire]] are in both places too.",
        ],
      },
      {
        kind: "warning",
        text: "A purpose used by a published notice cannot be retired - people agreed to it. [[Retire]] is for purposes no notice carries any more.",
      },
    ],
  },
  {
    id: "processors",
    title: "Processors and restricted countries",
    summary:
      "Who collects or handles data for you, where they are, and where data may not go.",
    roles: ["dpo", "admin", "legal"],
    blocks: [
      {
        kind: "steps",
        title: "Register a processor",
        items: [
          "Click [[Processors]] under Registry, then [[New processor]].",
          "Enter the [[Registered legal name]], [[Type]], [[Contract reference]], the two-letter [[Country]] (IN for India) and [[Security confirmed on]].",
          "Tick [[We collect this ourselves]] for an in-house team. Projects naming a third party go to the DCO Admin once approved; projects naming an in-house team come back to their author.",
          "Click [[Register processor]].",
        ],
      },
      {
        kind: "list",
        items: [
          "Everything a row can do is in its [[⋯]] menu, and on the processor's own page; click the name to open it.",
          "[[Respondents]] names the people at a processor who answer rights tickets.",
          "[[Edit]] changes the details, including the country; [[Suspend]] stops new work with the processor, and [[Reinstate]] undoes a suspension. A processor is never deleted: projects and consents point at it.",
        ],
      },
      {
        kind: "steps",
        title: "Restrict a country (DPO)",
        items: [
          "Below the processors, find [[Restricted countries (s.16)]].",
          "Type the [[Country]] and the Government's [[Notification]] reference, and click [[Restrict]].",
          "From then on an export is refused if any row would go to a processor there. [[Lift]] ends the restriction.",
        ],
      },
    ],
  },
  {
    id: "sources",
    title: "Data sources",
    summary:
      "The rigs and feeds a processor collects with, and who is accountable for each.",
    roles: ["dpo", ...COLLECTORS],
    blocks: [
      {
        kind: "steps",
        items: [
          "Click [[Data sources]] under Registry, then [[New source]].",
          "Enter [[Name]], [[Role]], [[Exchange mode]], [[Identifier scheme]], choose [[Operated by]] and tick what it is [[Authoritative for]]. A DCO or an RCO chooses only among the processors they collect for; with one, it is chosen for them. The platform gives the source its code, such as SRC-0004.",
          "Click [[Register source]]. Tick the filter [[Nobody accountable]] to find sources without an owner.",
          "Open the row's [[⋯]] menu, choose [[Assign]] and pick who is accountable: a DCO for a third party's source, an RCO for an in-house one.",
        ],
      },
      {
        kind: "note",
        text: "A DCO or an RCO sees only the data sources of the processors they collect for, which the administrator sets on their account; the page names them. With none assigned the page says so, and nothing can be registered until the administrator adds one. A source is assigned only to somebody who collects for its processor.",
      },
      {
        kind: "note",
        text: "[[Suspend]] refuses further imports from a source; [[Reinstate]] undoes it. Code, role, exchange mode and processor cannot be changed after registration.",
      },
    ],
  },
  {
    id: "projects",
    title: "Registering a project",
    summary: "Every collection begins with a project.",
    roles: ["rnd_user", "dpo"],
    blocks: [
      {
        kind: "steps",
        items: [
          "Click [[Projects]], then [[New project]].",
          "Enter the [[Project name]] (what a person would recognise it as), [[Description]], and optionally [[Internal name]] and [[Requesting team]].",
          "Under [[Who will collect]] tick every processor that will collect - a partner collecting for you and an in-house team can both be ticked. A note explains where the project will go once approved.",
          "Click [[Register project]]. It starts [[In Draft]].",
        ],
      },
      {
        kind: "p",
        text: "Until the project is submitted, [[Who is collecting]] on its [[Setup]] tab changes the collectors: [[Add a collector]], or the bin beside one to remove it. The last collector stays, and so does one that a site of the project collects through - remove or move the site first. After submission a change is a request the DPO decides.",
      },
      {
        kind: "p",
        text: "The project page leads with its progress (In Draft › Pending Approval › Approved) and a [[What happens next]] card - the one next move, or everything still missing - beside its [[Details]]. The rest is in tabs: [[Overview]], [[Setup]] (who is collecting, notices, approvals), [[Consent]] (sites and consent links), [[Collections & exchanges]] and [[Activity]] (history). Each button sits on the card it changes, and the [[At a glance]] figures open the records they count.",
      },
    ],
  },
  {
    id: "notices",
    title: "Bringing the notice",
    summary: "The notice people read before they consent.",
    roles: ["rnd_user", "dpo"],
    blocks: [
      {
        kind: "steps",
        title: "Upload the filled notice template (R&D User)",
        items: [
          "On the project, open [[Setup]] and in the [[Notices]] card click [[Upload a notice document]].",
          "Choose the filled DPDP notice template (.docx) and click [[Check the document]]. Nothing is written yet: you see the purposes and data categories it found, and any warnings.",
          "Click [[Create the notice]]. It is created as [[Draft]] with its purposes.",
        ],
      },
      {
        kind: "steps",
        title: "Start from a PDF or a text file (DPO)",
        items: [
          "In the [[Notices]] card click [[Upload a notice document]] and choose the .pdf or .txt file.",
          "Click [[Read the text]]. The [[New notice]] form opens with the file's wording as the notice text. A scanned PDF has no text to read and is refused.",
          "Read the text through against the original, fill in the links and the contact, and click [[Create notice]]. Then attach its purposes on the notice.",
        ],
      },
      {
        kind: "list",
        items: [
          "A draft can be changed or removed from the project's [[Notices]] card: [[Edit]] changes its links, contact and audience, and [[Delete]] removes a draft nobody has seen.",
          "On a published notice, [[New version]] starts the next version as a draft with the same text and purposes. Change it, approve it and publish it; it then replaces the published one, and the consent links move to it.",
        ],
      },
      {
        kind: "list",
        items: [
          "A template with placeholders still in it is refused.",
          "[[Copy an existing notice]] starts from any notice the Privacy Office has approved or published, on any project - it arrives as a draft, and each language must be approved again.",
          "Only the DPO writes or approves notice wording, purposes and translations.",
        ],
      },
      {
        kind: "steps",
        title: "Use a notice template (R&D User)",
        items: [
          "Ask the Privacy Office for the template ID, like TPL-0007.",
          "On the project, open [[Setup]] and in the [[Notices]] card click [[Use a notice template]].",
          "Enter the ID and click [[Look up]]. You see what it carries: its name, who it addresses, its purposes and languages.",
          "Click [[Make this project's notice from it]]. The project gets its own draft notice, which the DPO approves and publishes as usual.",
        ],
      },
      {
        kind: "steps",
        title: "Write a notice template (DPO)",
        items: [
          "Click [[New template]] - on your dashboard, or at the top of [[Notices]]. Your templates are listed in the [[Templates]] tab there.",
          "Give it a [[Template name]], the DPO contact and the three links, and paste the text if you have it - bold, highlight, alignment, lists and tables from Word are kept. Click [[Create template]].",
          "On its page, add its purposes and the text in each language. Nothing on a template needs approving - each language is approved on the project's notice made from it.",
          "Give its ID to the study's R&D User; [[Copy ID]] puts it on the clipboard. [[Retire]] stops it being used; notices already made from it are unaffected.",
        ],
      },
    ],
  },
  {
    id: "approval",
    title: "Submission and approval",
    summary: "From draft to approved - which publishes and freezes the notice.",
    roles: ["rnd_user", "dpo"],
    blocks: [
      {
        kind: "steps",
        title: "Submit (R&D User)",
        items: [
          "Click [[Upload approval]]. Choose the [[Type]] - security, legal, Knox or other - enter the [[Reference number]] and the [[Approved on]] date, which cannot be later than today, attach the [[Proof document]] and click [[Upload approval]]. An approval without a proof file does not count.",
          "In [[What happens next]], click [[Pending Approval]]. The DPO is told.",
        ],
      },
      {
        kind: "steps",
        title: "Review and approve (DPO)",
        items: [
          "Open the project from [[Needs attention]] › [[Projects pending approval]].",
          "[[What happens next]] lists what still blocks approval, with links: activate each purpose the notice carries, and legally approve each language.",
          "On the notice, [[Edit English text]] (or the language shown) to correct the wording, [[Add language]] for another language, then [[Approve]] each language. The approved text is hashed; consent is matched against it.",
          "Back on the project click [[Approved]], add an optional note and [[Confirm]]. The notice is published and frozen.",
          "To send it back instead, click [[In Draft]] - a reason is required and kept in the history.",
        ],
      },
      {
        kind: "p",
        text: "[[Approval documents]] lists the approvals of every project you can see; [[Project]] narrows it to one.",
      },
      {
        kind: "warning",
        text: "A published notice can never be edited. A correction is a new version of the notice, which supersedes the old one. Adding a site after publication adds a recipient, which also needs a new version. A project has one notice in force: publishing another supersedes it, and its consent links then show the new notice - consents already given keep the notice they were given under.",
      },
    ],
  },
  {
    id: "sites-and-links",
    title: "Collection sites and consent links",
    summary: "Where a project collects, and the link people open to consent.",
    roles: [...COLLECTORS, "rnd_user", "dpo"],
    blocks: [
      {
        kind: "steps",
        title: "Add a site",
        items: [
          "Third-party collection: the DCO Admin opens the approved project. In-house collection: the project's R&D User does.",
          "Open the project's [[Consent]] tab, click [[Add site]], choose the [[Data source]] (only sources under the project's processors are offered) and type the [[Location]].",
          "Click [[Add collection site]]. The source's owner runs the site; [[Who runs it]] changes that for this project only.",
        ],
      },
      {
        kind: "list",
        items: [
          "[[Edit site]] on a site's row corrects its name and location.",
          "[[Deactivate]] closes a site, for the DPO or whoever runs it, the DCO Admin included. Its own consent links stop working at once; other sites on the project carry on. Consents already given there are kept, and a deactivated site cannot be reopened - add it again to collect there.",
        ],
      },
      {
        kind: "steps",
        title: "Create a consent link (DCO or RCO running the site)",
        items: [
          "On the project, click [[Create link]] on the site's row.",
          "Set when it expires - an expiry is required - and how many times it may be used, then click [[Create link]].",
          "Copy the link from [[Copy this now]]. It opens on the portal, not the console. Share it with the people you collect from.",
        ],
      },
      {
        kind: "list",
        items: [
          "[[Collection sites]] and [[Consent links]] list every project's at once; [[Project]] narrows either to one.",
          "[[Replace link]] issues a new link; the old one stops working at once. Tick [[Give the new link its own expiry and use limit]] to choose new ones; otherwise it keeps the old link's.",
          "[[Change expiry]] moves the date a link stops working - later or sooner - and its use limit, and the URL stays the same, so whoever already has it can keep using it. A link that has run out shows [[Renew (same URL)]] instead. A reason is required and kept with the change; [[Earlier changes]] lists them. A revoked link cannot be renewed: make a new one from its site.",
          "[[Runs out]] on [[Consent links]] lists the live links ending within 7 or 30 days.",
          "A revoked, expired or used-up link shows people [[This link is not valid]] and nothing else.",
        ],
      },
    ],
  },
  {
    id: "consents",
    title: "The consent register",
    summary: "Every decision people made, and the exact notice they were shown.",
    roles: ["dpo", ...COLLECTORS, "legal", "hr_user"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[Consents]] lists each person once, at their current decision: [[Consented]], [[Partial]], [[Declined]] or [[Withdrawn]]. A DCO or RCO sees only the sites they run.",
          "Withdrawn means a withdrawal left nothing agreed. Someone who withdrew one purpose of several is [[Partial]], and the rest still stands.",
          "Narrow the list with [[Project]], [[Site]] (once a project is chosen), [[Status]] - [[Full - every purpose]] or [[Partial - some purposes]], declined or withdrawn - and [[Given from]] and [[Given to]], the days the consent was given. [[Clear filters]] shows everything again; the address bar keeps the filters, so a view can be bookmarked.",
          "Open a person for the record: the purposes agreed and refused, the exact notice text served, and the assets they appear in. [[Audit trail]] opens the trail filtered to that record.",
          "One project's consents are also on the project: its [[Consent]] tab lists them under [[Consents]], by site and status, each opening its record. A consent figure under [[At a glance]] opens that list narrowed to what it counts; [[Open in Consents]] brings the project's consents here.",
        ],
      },
      {
        kind: "note",
        text: "A consent record is never edited. A withdrawal is a new record that supersedes the old one, which stays as evidence of what was agreed at the time.",
      },
    ],
  },
  {
    id: "exports",
    title: "Exports",
    summary:
      "The file of people whose consent covers a project, and the checks on where it goes.",
    roles: ["dpo", ...COLLECTORS, "legal", "hr_user"],
    blocks: [
      {
        kind: "steps",
        items: [
          "On an approved project open [[Collections & exchanges]] and click [[Generate export]]. Read the warning: the file holds names and contacts, and each row is recorded as a disclosure.",
          "Click [[Generate the export]].",
          "Open [[Exports]] and click [[Download]]. Downloading again gives the same file and creates no new export.",
          "Every row carries three IDs - [[Project ID]], [[Person ID]] and [[Consent ID]] - the numbers the console shows on the project, the account and the consent. The list for the Data Collection Tool carries the same three beside its own identifiers, as project_no, person_no and consent_no, so a file tagged there can be traced back here by a number.",
        ],
      },
      {
        kind: "warning",
        title: "When an export is refused",
        text: "Before writing anything, every row's destination - the processor running its site - is checked. The export is refused if a processor has no recorded country, is in a restricted country, or is abroad while a purpose the person agreed to does not permit transfer outside India. The message says which.",
      },
    ],
  },
  {
    id: "imports",
    title: "Imports, collections and assets",
    summary: "The manifest of what a site collected, under whose consent.",
    roles: ["dpo", ...COLLECTORS],
    blocks: [
      {
        kind: "steps",
        items: [
          "Click [[Imports]], then [[Import file]]. [[Download the manifest template]] and fill it in; [[What the file must contain]] explains each column.",
          "Choose the [[Data source]] and the [[Project]], choose your file and click [[Validate only]]: it checks the file and saves nothing. Problems are listed by row and column.",
          "When it says [[Manifest is valid]], click [[Import]].",
          "The batch page shows what was accepted and rejected. [[Collections]] and each collection's assets follow from it.",
        ],
      },
      {
        kind: "list",
        items: [
          "Every row marked consented needs the consent it was collected under; a bystander is marked incidental with none.",
          "The same file is never imported twice.",
          "An asset holding someone with no consent is flagged on its collection.",
        ],
      },
    ],
  },
  {
    id: "rights-requests",
    title: "Rights requests",
    summary:
      "Access, erasure and grievances - sections 11 to 13 - on a legal clock, each about everything held about the person.",
    roles: ["dpo", "admin", "legal"],
    blocks: [
      {
        kind: "p",
        text: "[[Rights requests]] lists every request with its clock. Filter by [[Status]], [[Kind]], [[Clock]] and [[Tickets]]. A request that arrived by email is logged with [[Log request]]. A request opens on where it stands - when it is due, its current step, who has it and the next move or what blocks it. [[Clock and path]] opens the full checkpoints and steps. Work through the path below; [[What happens next]], under [[Next step]] straight after classification, always says what may be done now and what blocks the rest. Documents the person sent with the request are listed under the request text as [[Documents from the requester]]; each download is on the trail.",
      },
      {
        kind: "steps",
        title: "The path",
        items: [
          "Check identity: a request made signed in, or verified by code, is already verified.",
          "Classify it in [[A valid … request?]] and click [[Confirm classification]]. For an erasure, confirm [[They mean erasure]] - erasure is not withdrawal. Not a rights request, or one that cannot be met? Click [[Refuse this request]], write the reason and click [[Refuse and close]] - the person is told why, with the grievance route. A document the refusal rests on - a letter, the retention schedule - goes with it: click [[Attach files]] before you refuse, and the person downloads it from their account.",
          "Under [[Next step]], click [[In progress]]. As the request starts, the platform reads the records for who holds the person's data by itself; you do not press for it.",
          "Holders and tickets: the holders found are already listed. For each holder [[Confirm who answers]], then [[Send tickets]]. Click a holder to open its ticket: what it was asked, its answer and its messages. The main action is the button on its row; the rest are under [[More]].",
          "The reading finds the processors that hold the person's data: an export, an asset, an activity's processors. Where a project or activity has none of those yet, it names who answers for it instead: a DCO Admin for a project, the HR PoC who runs an activity. They answer in the console. Where there is more than one DCO Admin, choose one under [[Which DCO Admin answers]] when you [[Confirm who answers]]. A consent with nobody to ask is listed under the holders: [[Add a holder]] for it. [[Find who holds the data]] reads the records again, for anything recorded since. A request with no account behind it has no records to read: [[Add a holder]] for whoever holds the data. If the records name nobody and there is nothing to ask anyone, move the request to collating from [[Overview]].",
          "[[DataVault]], under the holders, lists what DataVault holds of the person: each asset with its consent, project, MID and data path. Click [[Check in DataVault]] to ask now. Where a project's DCO Admin is among the holders the platform asks by itself as the holders are found, and that DCO Admin sees their project's assets on their ticket. A consent or project DataVault names that is not this person's is shown as sent, with [[Not found among this person's records]]. A check that is not answered says why and leaves an earlier answer in place. If the card says DataVault is not set up, an administrator sets it under [[DataVault connection]].",
          "On an erasure request, once it is in progress, [[Erase in DataVault]] on the same card tells DataVault to erase what it listed. A pop-up asks first and says how many assets go; nothing is erased by itself. Only the assets matched to the person's records in the request's own office go - and, for a request about one consent, only that consent's; the others, and any DataVault gave no consent for, show [[Left out: this request does not reach it]]. Until it can be pressed the button stays greyed out with the reason beside it: the request not started yet, no check yet, or a legal hold on the person. The [[Erasure]] column shows what DataVault last said of each asset: [[Erased]], [[Pending]], [[Not erased]] with DataVault's reason, or [[Not held]]. Nothing asks again by itself: click [[Check status]]. While a legal hold stands it asks only about what DataVault has already answered. An asset that was not erased - or that DataVault refused to take - can be sent again with [[Erase in DataVault]]. The request can close with assets still pending - the [[Response]] tab says how many before you close - and [[Check status]] still works after it closes.",
          "Before sending, open a holder to read or change [[What their ticket will ask]] - the standard words for the request, which you can make that holder's own. For an erasure the ticket also lists each item that holder holds and what to do with it.",
          "How each holder answers is settled as the ticket goes: a colleague with a console login answers in their [[My tasks]]; one inside the organisation without a login is given a temporary login; anyone outside - a vendor, a processor - is emailed a link, opens it with a code sent to the same address, and answers on the portal. Their row says which.",
          "When an answer comes, the holder shows [[Answered - review]]. Open it, read it, then [[Accept the answer]] to count it, or [[Send back]] - the button beside it - with what is missing. Only an accepted answer counts toward closing the request.",
          "A holder who needs longer, or less: open the ticket and click [[Change the date]] beside [[Answer by]]. Give the new date - never later than the request's own response date - and the reason. The holder is told, and can change it the same way. The old date, the new date and the reason are on the ticket's messages, and the audit trail shows the change with its reason.",
          "An overdue holder is reminded every day by itself; [[Send a reminder]] sends one now, and [[Send final reminder]] - only once it is overdue - lets the response go out partial, naming the gap. [[Withdraw]] a ticket sent in error, and [[Reopen]] it if needed; [[Remove]] a holder found by mistake before it is sent anything.",
          "Every holder needs an email address: whoever answers is emailed the ticket. A holder without one says [[No email - add one before sending]]; click [[Add their email]]. Until the ticket goes, [[Change who answers]] changes the person or address. After it goes, a mistyped address is fixed with [[Correct their email]] under [[More]]: the ticket is sent again to the right address, and nobody at the wrong one is written to.",
          "Moved to collating too soon - a holder still to ask, or more needed from one? Under [[What happens next]], choose [[Why]] and click [[Back to awaiting holders]] (or [[Back to in progress]] if no ticket was ever sent). The reason is kept on the audit trail; the clock does not pause.",
          "Erasure scope: [[Find what is held]]. For each asset choose [[Erase]], [[Redact]], [[Retain]] (a retention floor, with its date) or [[Quarantine]], give the basis and [[Record the decision]], then [[Apply]].",
          "Reports from the public link: once identity is verified, an access or erasure request lists on the [[Holders]] tab the reports the person sent that an office dismissed, found by email: the address a request with no account gave, or an account's address once a code sent to it has come back, as at sign-up, at sign-in or when they confirmed it. A code from the rights form, one read back to an officer, or one that accepted a nomination on an account already there, does not count. With no such address the card says nothing was looked for. On an erasure, once the request is in progress, the button says how many, such as [[Erase their name and email from 2 reports]]; the reference, what they wrote, the reason and who dismissed it are kept. While a report still carries their name and email, the request cannot close as complete.",
          "Respond: write [[The response]], click [[Attach files]] for anything that goes with it, choose the outcome and click [[Release and close]]. The person is told, reads the response on the portal and downloads the files from there.",
        ],
      },
      {
        kind: "list",
        title: "How erasure is carried out",
        items: [
          "Applying an erasure takes the item out of use at once ([[quarantined - being erased]]). It shows as erased only when the holder confirms its copy is gone and the platform's pointer is cleared; each store's status is listed. [[Try again now]] retries what failed.",
          "[[Place a legal hold]] stops the erasure of an asset or a person until [[Release hold]]; what it stopped then carries on.",
          "[[Complete]] is offered only when everything asked was carried out with evidence. Otherwise the response goes out [[Partial]] and says what remains.",
        ],
      },
      {
        kind: "note",
        title: "Grievances",
        text: "A dispute of a response is a grievance linked to the original. The DPO decides it as upheld or not upheld. A grievance about the DPO's own decision goes to the Administrator, who sees it as [[Grievances about the DPO]].",
      },
    ],
  },
  {
    id: "which-office",
    title: "Which office answers a request",
    summary:
      "The DPO office and the Legal office each answer their own requests; one nobody could place waits in the shared intake.",
    roles: ["dpo", "legal"],
    blocks: [
      {
        kind: "p",
        text: "A request goes to the office whose notices the person consented on: the research projects' to the DPO office, the HR activities' to the Legal office. When nobody can tell - the public form before its code, a stranger, or a person with consents in both - it waits in the shared intake, which both offices see. In the register it is marked [[shared intake]].",
      },
      {
        kind: "steps",
        title: "Take a request from the shared intake",
        items: [
          "On [[Rights requests]], choose [[In the shared intake]] under [[Office]], or follow [[Requests in the shared intake to claim]] from your dashboard.",
          "Verify who it is as you would any request; then click [[Claim]] on its row, or [[Claim for this office]] on the request. Work cannot start until it is claimed.",
          "Once one office has claimed it, the other is told it is not there.",
        ],
      },
      {
        kind: "steps",
        title: "Send a request to the other office",
        items: [
          "On the request, click [[Transfer to the Legal office]] (or [[Transfer to the DPO office]]).",
          "Say [[Why it belongs to the other office]], then [[Transfer]]. The received date and the due date stay as they are.",
          "The other office's officers are emailed, and the request leaves your queue. It shows them where it came from and your reason.",
        ],
      },
    ],
  },
  {
    id: "legal-office",
    title: "The Legal office's registry",
    summary:
      "Categories of HR activity, the processors that hold their data, and the template versions an activity is made from.",
    roles: ["legal"],
    blocks: [
      {
        kind: "steps",
        title: "A category",
        items: [
          "[[HR categories]] → [[New HR category]]: a [[Code]], a [[Name]], a [[Description]], and [[Who its links reach]] - employees, [[Candidates]], [[Vendors]] or [[Visitors]].",
          "On the category, [[Add a processor]] for each system or vendor that holds its data: the [[Processor]], [[What it is to the category]] and [[Who answers for it]]. [[Save processors]]. A person who withdraws is answered by these, and a rights request about her finds them as holders.",
          "An administrator assigns HR PoCs to the category on their account pages; the category lists them under [[HR PoCs]].",
        ],
      },
      {
        kind: "steps",
        title: "A template, and the version an activity uses",
        items: [
          "Write the Legal office's purposes on [[Purposes]], and a notice template under the category on [[Notice templates]].",
          "On the template, click [[Open version 1]] (later versions start as a copy of the last). Write the [[Locked text]] with its two slots - the purposes and the activity's description - and [[Save text]].",
          "Under [[Purposes an activity may choose]], add each purpose, tick [[Mandatory]] for those every activity must ask, and [[Save purposes]]. Set the [[Guidance for the description]] and the [[Longest description]].",
          "[[Preview]] the notice as an activity would publish it, then [[Approve]]. An approved version never changes; [[Retire]] stops new activities using it.",
        ],
      },
      {
        kind: "note",
        title: "Your requests and breaches",
        text: "[[Rights requests]] and [[Breaches]] work for the Legal office exactly as they do for the DPO, on the Legal office's own records. The DPO does not see them, and you do not see the DPO office's.",
      },
    ],
  },
  {
    id: "hr-activities",
    title: "HR activities",
    summary:
      "An activity - a wellness programme, a survey - made from an approved template version, live with its link the moment it is created.",
    roles: ["hr_user", "legal"],
    blocks: [
      {
        kind: "steps",
        title: "Create an activity (HR PoC)",
        items: [
          "Click [[New activity]] on your dashboard or on [[HR activities]].",
          "Choose the [[Category]] and the [[Template version]]. Its mandatory purposes are ticked and cannot be unticked; tick any others you need.",
          "Give the [[Activity name]] and its [[Description]], within the length Legal set. Choose [[Who signs in through the link]] - employees, or anyone - and the date [[The link works until]].",
          "An employee link signs people in with their organisation account once that sign-in is connected. Until then it works like any other link: a new person fills in the short form, and everyone signs in with a one-time code by text or email. The link does not need to be made again when the sign-in is connected.",
          "[[Create the activity]]. It is live: [[The activity is live]] shows its link to share. [[Open the activity]] for its consents.",
        ],
      },
      {
        kind: "list",
        title: "While it runs",
        items: [
          "Its consents and exports are on the activity's page, and on [[Consents]] and [[Exports]].",
          "When someone withdraws, you and each processor's named contact are emailed which purposes to stop, by employee ID - never the person's name.",
          "[[Upgrade]] moves the activity to a newer approved version. If Legal marked the version as needing fresh consent, each participant is asked again; their consent stands until they answer.",
          "[[Close the activity]] when it is over. Its link stops taking consent; what was given stays on record.",
          "Your dashboard warns you when an activity's link ends within a week.",
        ],
      },
    ],
  },
  {
    id: "breaches",
    title: "Incidents and personal data breaches",
    summary:
      "From a report or an incident's first minutes to closing it: validation, the duties and their clocks, the reports, the notices, the tickets.",
    roles: ["dpo", "legal"],
    blocks: [
      {
        kind: "p",
        text: "[[Breaches]] is the Privacy Office's alone; every other role is told it is not there. The platform logs, records, drafts and tracks every clock, and mails the organisation's board. It never sends anything to the DPDP Board or CERT-In: a person does, through the regulator's own channel, and keeps the proof here.",
      },
      {
        kind: "list",
        title: "Reports from the public link",
        items: [
          "Anyone can report a breach through the public link, with no account: they give their name and confirm their email address with a code. The link is on [[Breach settings]].",
          "The report arrives with an INC reference under [[Reported through the public link]], above the register. The DPO and Legal are both mailed, and both see it until one claims or dismisses it. No clock runs and no duty exists until then.",
          "The list shows fifty at a time, the oldest first, with [[Previous]] and [[Next]] when there are more.",
          "Click [[Open report]], then [[Claim for this office]]: it becomes an incident in your register under the same reference, and the other office no longer sees it. What they said about a cyber attack starts nothing; mark it yourself once you have read it. Or [[Dismiss]] it with a reason: the report is kept.",
          "A dismissed report keeps the reporter's name and email until an erasure request from that address takes them off it. [[Dismissed]] then says when they were erased, and keeps the reference, the reason and who dismissed it.",
          "Three figures head the page: [[New reports waiting]], [[New in your register]] - incidents logged or reassigned to your office in the last 24 hours that nobody has validated yet - and [[Breaches with a duty overdue]]. Click one to see only those; a new incident is in bold with a blue dot and a New mark until it is validated or a day has passed.",
          "A report that waits half an hour with neither office claiming or dismissing it is escalated: the addresses on the escalation list in [[Breach settings]] are mailed, once, and the report says so in the list.",
          "Once a report is claimed, the incident's [[Details]] show who reported it. Click [[Send acknowledgement]] to thank the reporter and tell them the office is dealing with it. Only that is sent: nothing of what the office found, decided or did.",
          "If an incident or breach you took up belongs to the other office, open it and click [[Reassign to the Legal office]] or [[Reassign to the DPO office]], and say why. It goes exactly as it stands - status, validation, duties and their clocks, people, reports and tickets - and nothing starts again. It leaves your register, and the other office's officers are mailed.",
        ],
      },
      {
        kind: "tip",
        title: "Finding an incident",
        text: "On [[Incidents and personal data breaches]], [[Search]] by either reference (INC- or BR-), the title or where it occurred. Narrow the list with [[Validation]], [[Duties]] (overdue, or due within 24 hours), [[Recent activity]] and [[Tickets]], and [[Sort]] by the most recent activity or by what is due soonest. [[Clear filters]] shows everything again.",
      },
      {
        kind: "tip",
        title: "Finding your way on a breach's page",
        text: "[[Next]], at the top, names the one step to take now, with its clock: the validation first, then each duty in the order the work runs - the organisation's board and CERT-In, whichever runs out sooner, the first intimation, the people affected, then the 72-hour report - then a ticket's answer to review, and closing once nothing stands in the way. Its button takes the step, or opens the tab it is taken on; [[Also due]] lists what else is running, and says what is overdue. Where it says something is on its way, nothing is needed from you. [[Close the breach]] sits under it, with a list of everything that still stands in the way. Below that the work is in tabs, in the order it runs: [[Duties]], [[Validation]], [[Reports]], [[People & notices]], [[Tickets]], [[Assessment]], [[Attachments]] and [[Activity]]. A red count on [[Duties]] or [[Tickets]] means something there is late.",
      },
      {
        kind: "steps",
        title: "From incident to close",
        items: [
          "[[Log incident]] - from your dashboard or [[Breaches]] - with the time it was [[First noticed]], not now. Under [[What is known so far]] answer what you can: [[Is it a cyber attack?]] (Yes starts the CERT-In duty at once), where it started, how it was found, the systems, how much, countries, kinds of data, whose data, our entities and third parties - all optional. [[Attach a file]] for the email that reported it, a screenshot or a chat; more can go on the [[Attachments]] tab later. It gets an INC reference. Nothing else is due yet.",
          "If it may be a reportable cyber incident, [[Mark reportable to CERT-In]]: six hours from first noticed. If that turns out to be a mistake, click [[Not reportable to CERT-In]] on its row, at any stage of validation, and say why: the duty is set aside and nobody is mailed. A report to CERT-In already recorded as sent stands. A later yes does not bring it back; mark it again if it is reportable. A report to CERT-In waiting for validation does not go to the board while it is set aside.",
          "Record the [[Validation]]: is it a personal data breach under s.2(u)? The first yes records it with a BR reference, starts the DPDP Board and principals duties, and gives you 30 minutes to tell the organisation's board. A later no sets them aside; the reasoning is kept. A yes after a no brings them back, and only these are done at once by what was done meanwhile: the organisation's board's duty, from the first of its reports to have run its course and reached somebody (one still sending is passed over), and the initial intimation and the 72-hour report, from the first recorded as sent. Nothing is sent again. The notice to the people affected is not done by the yes, even when every notice arrived: send it again on [[People & notices]]. A no leaves the CERT-In duty as it is.",
          "Click [[Notify Organization Board]]. A window opens with a report drafted from what the incident holds. Change what you need to. Under [[Who it goes to]] everyone on the board's list from [[Breach settings]] is ticked: untick anyone this report should not go to, or give a [[Mail ID]] and click [[Add for this report]]. A [[Mandatory]] address cannot be left out. The list itself does not change. Click [[Send to the board]]. The duty is done when the mail lands, once every address has had its try and at least one was reached. If none was, the duty stays outstanding: open the [[Reports]] tab, see which address failed under [[Address by address]] and click [[Try again]], which mails again every address this report went to and has not reached, and nobody who already has it. An address added or put right on the list since is reached by a new version.",
          "On the [[Reports]] tab, click [[Draft it]] for each report that applies: the initial intimation to the DPDP Board, the report to CERT-In, the 72-hour report and, if you want one, the closure report. Each is its own draft, started from what the incident holds and yours to rewrite. The closure report is optional and never stops the breach closing.",
          "When a report is ready, choose who it goes to and click [[Finalise and tell the board]]. It is frozen, and the organisation's board is mailed for its information. Nothing goes to the regulator: send it yourself, through the regulator's own channel. To change a finalised report, start a [[New version]]. A report to CERT-In finalised before the incident is validated is held: the button reads [[Finalise and hold for validation]], and the board is mailed at the first yes, less any address taken off the list since. Only the newest version goes: it is not mailed at all if a later version replaced it before the yes, if CERT-In is set aside then, if nobody it was chosen for is still on the list, or if no yes comes.",
          "Then click [[Record as sent]]: attach the proof of internal approval and the mail you sent, and give when it was sent and the reference returned. That is what completes the duty. If the reference has not come back yet, [[Attach and finish later]] keeps the files, and you come back to record it. An initial intimation or 72-hour report recorded as sent while a no stands completes its duty at the next yes, dated when it was sent; when more than one version is, the first recorded is the one that counts. A report to CERT-In recorded as sent completes its duty at once: a no does not set it aside.",
          "On [[People & notices]], under [[Affected people]], click [[Add people]] and choose how: [[From a project or activity]], [[From a vendor]], [[From a data source]], [[Upload an Excel list]] or [[Add by mail ID or mobile number]], which takes many at once, separated by commas, whether or not they are on the platform. Adding someone tells them nothing. Keep the assessment current as you learn more.",
          "People the records cannot show, such as anyone not on the platform: choose [[Upload an Excel list]], [[Download the template]] and fill in Name, Mail ID and Mobile number. [[Check the file]] shows what it would add and which rows it cannot read; then [[Add to the list]]. People with no account are sent the notice by email and SMS, like everyone else.",
          "[[Draft the notice]] from the assessment, which starts it for you; a box can hold 4,000 characters, so anything longer is cut there and the draft says which. [[Save draft]] and [[Approve]] it. One button then mails every affected Data Principal; it says how many, for example [[Send to all 12 affected people]]. It waits until the breach is recorded.",
          "To change a notice, [[Start an updated notice]]. While that draft is open the button stays, for the version last approved, and says so: [[Send version 1 to all 12 affected people]]. Anyone added meanwhile can be told without waiting for the update.",
          "Assign work to the people who must act: click [[Assign a ticket]]. For a [[Staff member]], type three or more letters of a name, or a full email address, in [[Assign to]] and choose the person from the list that appears. For somebody else on the organisation's domains, choose [[Person without a console account]] and give their [[Name]] and [[Work email]]. Add the [[Instruction]], an optional [[Resolve by]] date and, if it helps, an [[Attachment]], then click [[Assign ticket]].",
          "A ticket opens with [[Open]], or [[Review the answer]] once the holder has answered. The window reads as a rights ticket does: [[Their answer]] first, then [[Close the ticket]] or [[Send back]] with what is missing, then what they were asked and the messages.",
          "Either side can [[Change the date]] on an open ticket, with a reason and no approval. The other is told, and the old date, the new date and the reason stay on the ticket.",
          "Close it once validated, every duty is done or not applicable, and no ticket is open. The page lists what is in the way.",
        ],
      },
      {
        kind: "note",
        title: "What a ticket holder sees",
        text: "The breach reference, your instruction, the thread, the date to resolve it by and their ticket's state - nothing else from the register. Their email says only that a ticket from the Privacy Office is waiting; it names no breach.",
      },
      {
        kind: "list",
        title: "Temporary logins and colleagues",
        items: [
          "Somebody with no console login, on one of the organisation's own email domains, is given a login for this breach only. They are emailed a code to set a password, and sign in with an emailed code like all staff. The list on the [[Tickets]] tab marks it [[Temporary login]], and says whether they have signed in yet.",
          "A holder can [[Add a colleague]] while their ticket is open. The colleague gets their own ticket on the breach, opening with the holder's note rather than your instruction, and shows on the list under the person who added them. You can see every addition; you do not approve it.",
          "When you [[Withdraw]] that person's ticket or the breach closes, their part is over: they keep their login, read only, so they can still read their ticket. The list marks it [[Temporary login · read only]]. Reopening their ticket lets them answer again. Only an administrator's [[End temporary access]] removes the login.",
        ],
      },
    ],
  },
  {
    id: "breach-settings",
    title: "Breach settings",
    summary:
      "Who hears of a breach: the public link, who is told of a report, escalation to management, and the organisation's board.",
    roles: ["dpo", "legal", "admin"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[The public link]] is where anyone reports a breach, with no account, once they have confirmed their email address. [[Copy]] it and put it wherever people will look for it: the intranet, a notice, a staff handbook.",
          "[[Who is told when a report arrives]]: every active account in the roles you tick is mailed that a report has arrived, not what it says. The DPO and the Legal PoC are always told.",
          "[[Escalation to management]] lists who is mailed when a reported incident has waited 30 minutes and neither the DPO nor Legal has claimed or dismissed it. Give an [[Escalation mail ID]], with a [[Manager's name]] if you wish, and click [[Add to escalation]]. The mail gives the reference and how long it has waited, not what was reported. This list is separate from the organisation's board.",
          "[[The organisation's board]] lists the addresses its reports are mailed to. Give a [[Mail ID]], with a [[Name]] if you wish, and click [[Add]]. Whoever sends a report may leave an address out of it, or add one for it alone. With the list empty, a report goes only to an address added for it.",
          "Tick [[Mandatory]] for an address every report must go to: it cannot be left out when a report is sent, or removed until it is unticked. Every change to the list is mailed to the DPO and the Legal PoC.",
        ],
      },
      {
        kind: "note",
        text: "Nothing here says anything about a breach, so the administrator can keep it without seeing one.",
      },
    ],
  },
  {
    id: "retention",
    title: "Retention reviews",
    summary:
      "What to do when consents run out and when their data must go: one review per project, purpose and month, and an answer from each one responsible.",
    roles: ["dpo", "legal"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[Retention]] lists two kinds of review, apart from rights requests and breaches. [[Consent validity]]: consents for a purpose are about to run out. [[Data retention]]: consents ended - withdrawn, or run out - and the time their data may be kept, counted from the end, has passed.",
          "The night finds them. [[Look again]] does the night's work at once. A review counts its people; a legal hold keeps a person out, and a person who consents again leaves it.",
          "Each one responsible is asked once, in [[Retention actions]]: the project's DCO Admin (the HR PoC for an HR activity, or the R&D User when the project collects in-house) and every processor holding the data - in the console when it has a login, otherwise by an emailed link with a code.",
          "On a validity review the owner says whether to invite the people to consent again - asked only while the project is active. [[Accept]] their yes and each person is sent the project's consent link.",
          "On a retention review each says what was done: [[Erased]], [[Anonymised]] with the reason it could not be erased, [[Kept]] with the reason and a date to look again, or [[Not held]]. [[Accept]] an answer, or [[Send back]] saying what is missing; [[Not needed]] sets an action aside. An answer may carry a [[Proof]] file: download it from the answer, with its SHA-256 shown.",
          "[[Close the review]] once every answer is accepted or set aside. A closed review has its [[Certificate]] - a PDF to file, or a CSV - with the consents by number, every answer and its reason, who accepted it and who closed it.",
          "[[Settings]]: the days before a review falls due that its owner is reminded (90, 30 and 7), the hours before an erasure that each person is told (48), the days the ones asked have to answer (30), and when a late answer is escalated to you (14).",
        ],
      },
      {
        kind: "note",
        text: "Each purpose says whether its people are told before their data is erased ([[Tell each person before their data is erased]], on unless switched off). The quarantine of data whose consent lapsed still happens by itself; a review is how erasure is asked for, answered and proved.",
      },
    ],
  },
  {
    id: "retention-actions",
    title: "Answering a retention review",
    summary:
      "When the Privacy Office asks what to do with data whose consent or retention has run out.",
    roles: ["dpo", "legal", "admin", "rnd_user", "dco_admin", "dco", "rco", "hr_user"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[Retention actions]] lists what you are asked, with the date to answer by. You are told by email when one arrives, reminded when the date passes, and the Privacy Office is told when it is long overdue.",
          "A [[Consent validity]] review asks whether the people should be asked to consent again. Say [[Yes, invite them]] only if the project still needs the data: each person is sent the project's consent link once the Privacy Office accepts.",
          "A [[Data retention]] review asks what was done with the data, everywhere you hold it: [[Erased]], [[Anonymised]] (say why it was not erased), [[Kept]] (say which law or claim needs it, and when it will be looked at again) or [[Not held]].",
          "[[Proof (optional)]]: attach a deletion log, a screenshot or a letter - PDF, PNG, JPG, CSV or text, up to 25 MB. It goes with the answer; a new file replaces the last until the answer is sent.",
          "Click [[Send the answer]]. If it is sent back, the reason is shown above the form: answer again.",
        ],
      },
    ],
  },
  {
    id: "portal-address",
    title: "Portal address",
    summary:
      "The address every link to the data principal's portal starts with: copied consent links, the breach reporting link, and links in mail.",
    roles: ["admin"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[Portal address]] is where people reach the portal: http:// or https://, a host, and a port if it has one, with nothing after it. For example http://10.20.30.40:3001.",
          "[[Save]] takes effect within a few seconds; nothing is restarted. Links already handed out keep the address they were copied with, so replace them if the address has moved.",
          "[[Use the configured address]] goes back to the address the platform was installed with.",
          "Every change is on the [[Audit trail]], with the address before and after.",
        ],
      },
    ],
  },
  {
    id: "monitoring",
    title: "Monitoring",
    summary:
      "Grafana: dashboards and alerts on how the platform's services, queues and servers are running. For the administrator.",
    roles: ["admin"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[Open monitoring]] opens Grafana in a new tab, signed in as you. Grafana takes no password of its own: the console vouches for you with a token that lasts one minute, and Grafana keeps you signed in for up to 12 hours.",
          "It shows whether each service is up, errors and response times, the background work and its queues, the key service, the relay from the portal, the database, Redis, the servers' disks, and the portal on AWS. It never holds a person's record, name or address.",
          "Alerts are emailed: an address for the ones that need somebody now, and one for the ones to deal with the same day.",
          "If the page says [[Monitoring is not set up]], Grafana's address and the signing key have not been set on the API server yet.",
          "Each time you open it is on the [[Audit trail]], in the security events report.",
        ],
      },
    ],
  },
  {
    id: "datavault-connection",
    title: "DataVault connection",
    summary:
      "Where the platform asks DataVault what it holds of a person, tells it to erase, and tells it of consent changes.",
    roles: ["admin"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[DataVault address]] is where the platform reaches DataVault; it adds /lookup to it. The DataVault team gives the address.",
          "[[Erasure address]] is where erasures and consent changes go; the platform adds /erasures and /consent-changes to it. It is a second address because DataVault answers those calls elsewhere; the key is the same. Left empty, nothing is erased in DataVault and nothing is told.",
          "[[API key]] is the key DataVault asks for. It is stored encrypted and never shown again: type a new one to replace it, or tick [[Remove the stored key]].",
          "[[Header the key is sent in]] stays X-API-Key unless the DataVault team named another.",
          "[[How IDs are sent]] is one choice for every call: [[Numeric IDs]] - the Person ID, Consent ID and Project ID the console shows, and the request's reference - or [[UUIDs]]. Each asset goes back to DataVault with the consent DataVault itself gave for it, whichever is chosen.",
          "Tick [[Tell DataVault of consent changes]] to have every withdrawal, in full or in part, every consent given again and every validity that runs out sent by itself, as a restriction on the assets - never a deletion. Nothing on record before it is first switched on is sent. The [[Consent changes]] card shows how many wait and when the last one was delivered; one that cannot be delivered is tried again by itself.",
          "Tick [[Switched on]] and click [[Save]]. Switched off, the platform calls nothing and a rights request says DataVault is not set up.",
        ],
      },
      {
        kind: "note",
        text: "On a check the platform sends the request and the person, named as [[How IDs are sent]] says, and nothing else. Every call, and every change made here, is on the audit trail; the addresses and the key never are. A consent change is on the trail of the consent, of the person and of the project.",
      },
    ],
  },
  {
    id: "employee-check",
    title: "Employee check",
    summary:
      "Whether somebody signing in on the organisation's own email domains is an active employee, asked of VerifyEmail.",
    roles: ["admin"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[VerifyEmail address]] is where the organisation's VerifyEmail call is; the platform adds /VerifyEmail to it and sends the email address. Its team gives the address and, if it asks for one, the [[API key]] - stored encrypted and never shown again.",
          "[[The organisation's email domains]] lists the organisation's own domains, such as company.example; their subdomains count too. It is the one list of who is inside the organisation: who is checked at sign-in, and who may hold a breach or rights ticket as staff.",
          "Tick [[Check employees at sign-in]] and click [[Save]]. On the console, a member of staff on those domains is checked before their code is sent: an active employee signs in; a former employee is refused, and so is everyone on those domains while VerifyEmail cannot be reached. The administrator is never checked, so the platform can always be put right.",
          "On the portal a person is checked after signing in and is never refused: a former employee keeps every right over their consents. A link made for employees refuses somebody VerifyEmail found not active.",
          "[[Let staff on other domains sign in to the console]] is on for testing, with addresses such as cmp.local. Switch it off before production, so that only the organisation's own addresses can sign in.",
          "[[Check an address]] asks VerifyEmail about one address now, to see that the connection works. Nothing is recorded against any account.",
        ],
      },
      {
        kind: "note",
        text: "Every answer and every change made here is on the audit trail; the address asked about, the key and VerifyEmail's own address never are. [[Employee checks not answered]] on Analytics, Health counts the sign-ins VerifyEmail did not answer.",
      },
    ],
  },
  {
    id: "temporary-holder",
    title: "If you were given a login for a ticket",
    summary:
      "The Privacy Office has asked for your help - with a personal data breach, or with a person's request about their data - and given you a login that lasts as long as the work does.",
    roles: ["breach_holder"],
    blocks: [
      {
        kind: "steps",
        title: "Signing in",
        items: [
          "Your email from the Privacy Office has a link and a code. Open the link, type the [[Code]], choose a [[New password]] of at least 8 characters, confirm it and click [[Set the new password]].",
          "Sign in with your work email and that password. A six-digit code is emailed to you: type it in [[6-digit code]] and click [[Verify and continue]].",
          "You land on [[My tasks]]. Your ticket is there: a breach ticket at the top, a ticket on a rights request under [[To do]].",
        ],
      },
      {
        kind: "list",
        title: "What you can see",
        items: [
          "A breach ticket: the breach reference, what you are asked, the date to resolve it by if there is one, and the conversation with the Privacy Office. Nothing else about the breach.",
          "A rights ticket: the request's reference, what you are asked, what the platform already holds about the person, for an erasure the items you hold and what to do with each, and the conversation. Click [[Answer]], then [[Submit answer]] when your work is done; the Privacy Office reviews it.",
          "[[My tasks]], your notifications and your profile. Nothing else in the console is open to you.",
          "On a breach ticket, click [[Answer]]. It opens on [[Answer the ticket]]: choose what was done, say what you did, attach any proof and click [[Submit answer]]. To ask a question first, open [[Messages]] and click [[Send message]]; a message does not answer the ticket.",
          "If the date will not work, click [[Answer]], then [[Change the date]]. Give the new date and your reason. The Privacy Office is told, and the old date, the new date and your reason stay on the ticket. A rights ticket's date is changed the same way.",
        ],
      },
      {
        kind: "steps",
        title: "Bringing in a colleague",
        items: [
          "While your ticket is open, click [[Add a colleague]] on it.",
          "Give their name, their work email (on one of the organisation's own domains), a mobile if you wish, and a note saying what you are asking them to do.",
          "Click [[Add]]. They get their own ticket, which opens with your note; if they have no console login they are given one for this breach, as you were. The Privacy Office can see that you added them.",
        ],
      },
      {
        kind: "note",
        title: "When your part is over",
        text: "When the Privacy Office closes the breach or withdraws your ticket, you can no longer write on it, but you keep your login and can still read it. If the Privacy Office reopens your ticket, you are emailed that a ticket is waiting. Only an administrator can end the login itself.",
      },
    ],
  },
  {
    id: "tickets",
    title: "My tasks",
    summary:
      "Answering the Privacy Office when a rights request needs your team's records, or a breach needs you to act.",
    blocks: [
      {
        kind: "steps",
        items: [
          "[[My tasks]] in the sidebar shows a count of tickets with something unread.",
          "Rights tickets are in three groups: [[To do]], [[Waiting on the Privacy Office]] and [[Done]].",
          "Click [[Answer]] on a ticket. It shows what the platform already knows and opens on [[Answer the ticket]]. A DCO Admin answering for a project also sees [[Held in DataVault for this project]]: the assets DataVault lists for the person under that project, with where each is kept.",
          "When your work is done, choose what was done, say what you hold and did, attach any proof, and click [[Submit answer]]. This is what answers the ticket.",
          "To ask a question first, open [[Messages]], write it, attach a file if needed, and click [[Send message]]. Your message is on the ticket and the window stays open. A message does not answer the ticket.",
          "The Privacy Office reviews it. Accepted, it moves to [[Done]]; sent back, it returns to [[To do]] with what is missing and a new date. While a ticket is overdue you are reminded by email every day.",
        ],
      },
      {
        kind: "list",
        title: "Breach tickets",
        items: [
          "A breach ticket is the Privacy Office asking for your help with a personal data breach. It shows the breach reference, what you are asked and the date to resolve it by, if there is one - nothing else about the breach.",
          "Answer the same way as a rights ticket: click [[Answer]], and on [[Answer the ticket]] choose what was done, say what you did, attach any proof and click [[Submit answer]]. Questions go on [[Messages]].",
          "If the date will not work, click [[Answer]], then [[Change the date]]. Give the new date and your reason. The Privacy Office is told, and the old date, the new date and your reason stay on the ticket.",
          "Only the Privacy Office closes a breach ticket. They may [[Send back]] a return with a question; it comes back to you, and you are emailed that a ticket is waiting.",
        ],
      },
    ],
  },
  {
    id: "audit-trail",
    title: "The audit trail",
    summary: "The tamper-evident record of everything done on the platform.",
    roles: ["dpo", "admin", "legal"],
    blocks: [
      {
        kind: "list",
        items: [
          "[[Audit trail]] can be asked a question: filter by [[Area]], [[Event]], [[Actor role]], [[Record type]], a person ([[About]]) and a period. The address bar keeps the filters, so a question can be bookmarked or shared.",
          "The summary above the table counts entries by area, event, role and day.",
          "Click a row for its details; [[Show raw JSON]] shows exactly what was stored.",
          "[[Verify chain]] checks that no entry has been altered or removed. A [[Chain broken]] result must be reported at once.",
          "[[Export CSV]] downloads the filtered rows with names readable; the export is itself recorded.",
        ],
      },
      {
        kind: "note",
        text: "The trail holds facts and identifiers, never personal words: a reason is recorded as given, not quoted, and addresses are kept only as a keyed hash.",
      },
    ],
  },
  {
    id: "users",
    title: "Staff accounts",
    summary: "Provisioning accounts, invitations, roles and ending access.",
    roles: ["admin", "dpo"],
    blocks: [
      {
        kind: "steps",
        title: "Provision an account (Administrator)",
        items: [
          "Click [[Users]], then [[New account]].",
          "Enter [[Full name]] and [[Email]], choose the [[Role]] and [[Person type]]. For a DCO or an RCO, add the processors they collect for under [[Collects for]] - third parties for a DCO, in-house teams for an RCO - and you may tick the [[Data sources]] they own.",
          "Click [[Create account]]. No password is set here: an email invites the person to choose one, and the account is [[Pending]] until they do.",
        ],
      },
      {
        kind: "list",
        items: [
          "Each account's actions are in its row's [[⋯]] menu, and as buttons on the account's own page; click the name to open it.",
          "[[Resend invitation]] sends a fresh code to a pending account.",
          "Open a DCO's or an RCO's account and click [[Change processors]] to change whom they collect for. They see those processors' data sources and no others. A processor is not taken away while they are accountable for one of its sources: reassign the source first.",
          "[[Change role]] changes a role and signs the person out; [[Reset MFA]] clears their second factor.",
          "[[End staff access]] keeps the person as a data principal but removes every staff power.",
          "The DPO can read the register but not change it.",
        ],
      },
    ],
  },
  {
    id: "delegation",
    title: "Cover while you are away",
    summary: "Hand your work to a colleague in the same role for a period.",
    roles: ["dpo", "dco", "dco_admin", "rco", "admin"],
    blocks: [
      {
        kind: "steps",
        items: [
          "Click [[Delegations]], then [[Delegate work]].",
          "Choose [[Who takes over]] - colleagues in your role are listed - set [[Until]] and say [[Why]].",
          "Click [[Delegate]]. Your colleague sees it under [[Work delegated to me]] and can act on your records until the end date.",
          "[[End now]] ends it early.",
        ],
      },
      {
        kind: "note",
        text: "Every staff role but the R&D User can arrange cover: the DPO, DCO, DCO Admin, RCO and Administrator. For a DCO or an RCO it lets the colleague act on their projects; for a DPO, a DCO Admin or an Administrator - who already reach the same records - it is the record of who was covering.",
      },
      {
        kind: "steps",
        title: "Arranging cover for somebody away (Administrator)",
        items: [
          "Click [[Delegations]], then [[Arrange cover]].",
          "Choose [[Whose work]], then [[Who takes over]] - a colleague in their role - set [[Until]] and say [[Why]].",
          "Click [[Delegate]]. Both are emailed; the audit trail records that you arranged it.",
        ],
      },
    ],
  },
  {
    id: "messages",
    title: "Message wording",
    summary: "The words of every email and SMS the platform sends.",
    roles: ["admin", "dpo"],
    blocks: [
      {
        kind: "steps",
        items: [
          "Click [[Message templates]]. They are grouped by what they are about: Sign-in, Accounts, Projects, Consent, Rights, Breach and Staff. Click a category at the top to see only its messages, or type in [[Find a message]] - a name, what it is for, or its key. [[Sent by]] keeps email or SMS messages; [[Words]] keeps those changed from the default, or not. On a wide screen the list beside the messages jumps to any one of them.",
          "Edit a message's [[Subject]] and [[Body]]. Click a variable chip, such as {full_name}, to insert it where the cursor is.",
          "Click [[Preview]] to see it with sample values, then [[Save]].",
          "[[Reset to default]] brings back the original words.",
          "To copy an email to a team mailbox, put up to five addresses in [[Copy to]] and click [[Save copies]]. Emails that carry a code or a link, or a person's own record, can never be copied, and say so.",
        ],
      },
      {
        kind: "warning",
        text: "A message that uses a variable it does not provide is refused, so no one receives a message with a gap in it.",
      },
    ],
  },
  {
    id: "notifications",
    title: "Notifications",
    summary: "What happened on the records you can see.",
    blocks: [
      {
        kind: "p",
        text: "The bell at the top right opens [[Notifications]], which lists recent events on records your role can see - a notice published, a consent withdrawn, an export generated. Each links to the page it is about, and only where your role can open that page.",
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    summary: "Common questions and what to do.",
    blocks: [
      {
        kind: "faq",
        items: [
          {
            q: "My sign-in code has not arrived.",
            a: "Codes go to your registered work email and last five minutes. Wait a minute, check your junk folder, then use [[Send a new code]].",
          },
          {
            q: "It says my account is locked.",
            a: "Five wrong passwords lock it for 30 minutes. Wait, or use [[Forgotten your password?]] to set a new one.",
          },
          {
            q: "I was sent back to the sign-in page.",
            a: "Sessions end after 30 minutes without activity and after eight hours in any case. Sign in again; the console returns you to the page you were on.",
          },
          {
            q: "A page says “Not part of your account”.",
            a: "That section belongs to another role. Your administrator can tell you whether your role should have it.",
          },
          {
            q: "An export was refused.",
            a: "Read the reason: a processor with no country, a restricted country, or a purpose that does not permit transfer abroad. Fix the processor's country or the purpose, or remove the site.",
          },
          {
            q: "[[Complete]] is greyed out on a rights request.",
            a: "Something asked for has not been carried out with evidence yet - a ticket not returned, or an erasure not confirmed. Finish it, or respond [[Partial]] saying what remains.",
          },
          {
            q: "I see text beginning “SE::” where a name should be.",
            a: "That is encrypted data that failed to open. Report it straight away with the page it appeared on.",
          },
        ],
      },
    ],
  },
  {
    id: "glossary",
    title: "Glossary",
    summary: "The words the platform uses.",
    blocks: [
      {
        kind: "terms",
        items: [
          {
            term: "Data principal",
            meaning: "The person the data is about. Uses the portal.",
          },
          {
            term: "Purpose",
            meaning:
              "A reason for processing, with its lawful basis, data categories, retention and transfer rules.",
          },
          {
            term: "Notice",
            meaning:
              "What people read before consenting. Versioned; frozen once published.",
          },
          {
            term: "Processor",
            meaning:
              "An organisation, or an in-house team, that collects or handles data for you.",
          },
          {
            term: "Site",
            meaning: "A place a project collects at, run by a processor's data source.",
          },
          {
            term: "Consent link",
            meaning: "The link a person opens to read the notice and decide. Expires.",
          },
          {
            term: "Consent record",
            meaning: "The permanent record of one decision, with the exact notice served.",
          },
          {
            term: "Export",
            meaning:
              "The file of people whose consent covers a project; every row is a recorded disclosure.",
          },
          {
            term: "Manifest",
            meaning:
              "A file listing the assets a site collected and whose consent each is under.",
          },
          {
            term: "Holder / ticket",
            meaning:
              "A party that holds a person's data, and the instruction sent to it for a rights request.",
          },
          {
            term: "Legal hold",
            meaning:
              "A DPO record that stops erasure of an asset or a person until released.",
          },
          {
            term: "Audit trail",
            meaning:
              "The append-only, hash-chained log of everything done on the platform.",
          },
        ],
      },
    ],
  },
];
