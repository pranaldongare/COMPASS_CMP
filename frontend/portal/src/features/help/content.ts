/**
 * The consent portal's help manual, for the people whose data is collected.
 *
 * Written against the screens as they are: every `[[Label]]` is the exact
 * words of a button, field or page. When a screen changes its words, the
 * manual changes with it.
 */
import type { HelpSection } from "@/features/help/types";

export const INTRO =
  "How to give, review and withdraw your consent, how to ask what we hold about you and have it corrected or erased, and how to name someone to act for you. It is free, and you can do all of it here.";

export const SECTIONS: HelpSection[] = [
  {
    id: "introduction",
    title: "Introduction",
    summary: "What this portal is for, and your rights.",
    blocks: [
      {
        kind: "p",
        text: "This portal is where you see and manage your consent for the studies that collect data about you, under the Digital Personal Data Protection Act 2023. Every choice you make here is recorded, with the exact notice you were shown.",
      },
      {
        kind: "list",
        title: "Your rights",
        items: [
          "Withdraw your consent at any time - as easily as you gave it.",
          "Ask for a summary of your data, what is done with it and who it was shared with (section 11).",
          "Ask for your data to be corrected, completed or erased (section 12).",
          "Raise a complaint (a grievance, section 13) if you are not satisfied with how we handled something.",
          "Name someone to act for you if you die or cannot act yourself (section 14).",
        ],
      },
    ],
  },
  {
    id: "creating-an-account",
    title: "Creating an account",
    summary:
      "Your name, a mobile number and your confirmation that you are over 18 - confirmed with codes.",
    blocks: [
      {
        kind: "steps",
        items: [
          "On the [[Sign in]] page click [[Create an account]], under [[Send code]].",
          "Fill in [[Full name]], [[Mobile number]] and [[Email address]] (optional), tick [[I confirm I am over 18 years]], then click [[Create account]]. You cannot create an account without ticking it.",
          "On [[Confirm your contacts]], type the code sent to your mobile and, if you gave one, the code sent to your email.",
          "Click [[Confirm and sign in]]. You land on [[Home]].",
        ],
      },
      {
        kind: "note",
        title: "Why we ask you to confirm you are over 18",
        text: "The law protects people under 18 differently. We cannot open an account for, or record consent from, anyone under 18.",
      },
      {
        kind: "tip",
        text: "A mobile number or email already registered cannot be used again; sign in with it instead.",
      },
    ],
  },
  {
    id: "signing-in",
    title: "Signing in",
    summary: "No password - a one-time code to your mobile or email.",
    blocks: [
      {
        kind: "steps",
        items: [
          "On the [[Sign in]] page choose [[Mobile]] or [[Email]] under [[Sign in with]].",
          "Type the number or address you registered with and click [[Send code]].",
          "Type the six-digit code in [[Six-digit code]] and click [[Verify]].",
          "You land on [[Home]]: your consents, your requests and your latest updates on one page. Each figure and row opens the record behind it, and [[Make a request]] is at the top.",
        ],
      },
      {
        kind: "list",
        items: [
          "A code works for ten minutes. If we have no account for the mobile or email you type, we say so and take you to [[Create your account]].",
          "Signing in with your work email? We first ask the organisation whether you are a current employee and tell you: [[Verification successful]] - click [[Send my code]] - or [[Verification failed]], or that we could not check just now. Either way you carry on and sign in, or register, with a code as anyone does: a former employee keeps every right over their consents.",
          "You are signed out after 30 minutes without activity. [[Sign out]] is in the card your initials open, at the top right.",
          "If you have not yet confirmed that you are over 18, we ask you to before you give a new consent. You can still withdraw a consent or make a request without it.",
        ],
      },
    ],
  },
  {
    id: "consent-link",
    title: "Giving consent through a link",
    summary: "Read the notice, then agree or not to each purpose.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Open the link you were given. The page names the study and the place, with four steps: [[Your details]], [[Confirm]], [[The notice]], [[Done]].",
          "Choose where to send your code under [[Send my code to]], type your mobile or email and click [[Send the code]]. New here? Use [[Create one]] and come back to the link.",
          "Type the code and click [[Verify and continue]].",
          "Read the notice. [[Read this in]] changes the language when there is a choice.",
          "Under [[What are you agreeing to?]], choose [[I agree]] or [[I do not agree]] for every purpose. Nothing is chosen for you.",
          "Click [[Record my choices]] - or [[Decline everything]] to say no to all of it.",
          "[[Your choices are recorded]] shows your reference, and a receipt is sent to you. [[Review your consents]] takes you to them.",
        ],
      },
      {
        kind: "note",
        title: "“This link is not valid”",
        text: "A link that has expired, been replaced or been mistyped shows only this. Ask the person who gave it to you for a current one.",
      },
    ],
  },
  {
    id: "your-consents",
    title: "My consents",
    summary: "What you agreed to, the notice you were shown, and the history.",
    blocks: [
      {
        kind: "p",
        text: "[[My consents]] lists your consents, one per study, each with its status: [[Consented]] (everything agreed), [[Partial]] (some agreed), [[Declined]] (nothing agreed) or [[Withdrawn]] (you withdrew everything). Click a card for its details, or the name to open its page.",
      },
      {
        kind: "list",
        items: [
          "[[Purposes]] lists each purpose, what data it uses and how long it is kept.",
          "[[Notice]] shows the text as it was when you decided. [[Integrity verified]] means it has not changed since.",
          "[[History]] lists every change to this consent, oldest first - the same record the Privacy Office sees.",
          "[[Download record]] saves the consent as a PDF.",
        ],
      },
    ],
  },
  {
    id: "withdrawing",
    title: "Withdrawing consent",
    summary: "One purpose, or everything - at any time.",
    blocks: [
      {
        kind: "steps",
        items: [
          "On [[My consents]], find the study.",
          "Click [[Withdraw]] on its card to withdraw all of it. To withdraw one purpose, open the study and click [[Withdraw]] beside that purpose.",
          "Confirm with [[Withdraw]], or change your mind with [[Cancel]].",
          "[[Withdrawal recorded]] confirms it, and a confirmation is sent to you. Anything you still agree to stays in place and can be withdrawn later.",
        ],
      },
      {
        kind: "warning",
        title: "Withdrawing is not erasing",
        text: "Withdrawal stops future processing. It does not by itself delete data already collected - to have that erased, make an erasure request.",
      },
    ],
  },
  {
    id: "shared-with",
    title: "Data sharing",
    summary: "Every organisation your data went to, and when.",
    blocks: [
      {
        kind: "p",
        text: "On [[My consents]], [[Data sharing]] - the button above the list - shows each organisation that received your data in an export, with the study and the date. It is answered from the record of every disclosure, not from memory.",
      },
    ],
  },
  {
    id: "requests",
    title: "Making a request",
    summary: "Access, erasure or a grievance - with a deadline you can see.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Click [[My requests]], then [[Make a request]].",
          "Choose [[What are you asking for]]: [[Access (s.11)]], [[Erasure (s.12(3))]] or [[Complaint (grievance) (s.13)]]. A request is about everything we hold about you - every project and every consent.",
          "Say what you want in [[Your request]]. To send documents with it - a proof of who you are, a letter, a screenshot - click [[Add documents]]: PDF, image, text or Word, up to 10 files of 25 MB each.",
          "Click [[Send the request]]. Your documents are sent once the request is recorded; if one is not accepted you are told which, and the request stands.",
          "You are given a reference, [[RR-…]], and the date you will hear by. Signed in, your request counts as verified and the clock starts at once.",
        ],
      },
      {
        kind: "list",
        items: [
          "Each request is a card with its status and the days left. Click its name to open it - our answer first when there is one, then [[Where it is]] in four steps with the date you will hear by, then what you asked. [[All requests]] goes back.",
          "An answer waiting for you is marked [[Ready to download]] in the list.",
          "[[History]] lists everything that happened to it.",
          "With several requests, the search box, [[Status]], [[Kind]] and the dates above the list narrow it down.",
        ],
      },
    ],
  },
  {
    id: "responses",
    title: "Responses and disputes",
    summary: "Reading an answer, its files, and what to do if you disagree.",
    blocks: [
      {
        kind: "list",
        items: [
          "When a request is answered you are told, and the request shows [[Your answer]]. Files released with it each have a [[Download]] button; they are available for a limited time, so keep a copy.",
          "An answer is [[Complete]] only when everything you asked for was done. Otherwise it is [[Partial]] and says what remains.",
        ],
      },
      {
        kind: "steps",
        title: "Disputing a response",
        items: [
          "Click [[Dispute this answer]] on the answered request.",
          "Say what was wrong - late, incomplete, sent the wrong way, or the outcome itself.",
          "Tick [[This is about the Data Protection Officer's own decision]] if it is; it then goes to someone other than the DPO.",
          "Click [[Raise the grievance]]. It is linked to the original request.",
        ],
      },
      {
        kind: "note",
        title: "If you are still not satisfied",
        text: "You may complain to the Data Protection Board of India, independently of us.",
      },
    ],
  },
  {
    id: "without-an-account",
    title: "Making a request without signing in",
    summary: "The public rights page, verified by a code.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Open [[Your rights and how to exercise them]] from the sign-in page.",
          "In [[Make a request]], choose what you are asking for and give the email or mobile you registered with.",
          "Click [[Send the request]]. You are given a reference.",
          "Type the code we send to the contact we already hold for you in [[The code we sent]] and click [[Verify identity]].",
        ],
      },
      {
        kind: "note",
        text: "The code always goes to the contact we already hold - never to a new one typed on the form.",
      },
    ],
  },
  {
    id: "nominations",
    title: "Naming someone to act for you",
    summary: "A nominee, for if you die or cannot act yourself.",
    blocks: [
      {
        kind: "steps",
        items: [
          "On [[My nominations]], click [[Add nominee]]. You can have one nominee at a time; if you have one, you are asked to revoke them first.",
          "Enter [[Their name]], [[Their mobile]] and optionally [[Their email]], and tick [[Which of your rights they may exercise]].",
          "Click [[Add nominee]]. The list shows [[Waiting for them]]; we send them a link.",
          "When they accept with a code, it shows [[In place]]. Nothing happens until the event you named.",
        ],
      },
      {
        kind: "steps",
        title: "If somebody named you",
        items: [
          "Open the link you were sent, choose where to receive a code, and click [[Send code]].",
          "Type the code and click [[Accept the nomination]]. Keep the nomination reference you are shown. If you have an account here, it is also under [[My nominations]].",
          "If the time comes, use [[Act on their behalf here]] on the sign-in page, with that reference.",
        ],
      },
    ],
  },
  {
    id: "profile",
    title: "My profile",
    summary: "Your contacts, a second email and your confirmation that you are over 18.",
    blocks: [
      {
        kind: "list",
        items: [
          "[[My profile]], in the card your initials open at the top right, shows your name, contacts, status, and when you confirmed you are over 18.",
          "Changing your mobile, or adding a second email, is confirmed with a code sent to it; until then it cannot sign you in.",
          "If you are under 18, your profile says so: we cannot record consent from you.",
        ],
      },
    ],
  },
  {
    id: "notifications",
    title: "Notifications",
    summary: "What happened to your records.",
    blocks: [
      {
        kind: "p",
        text: "[[Updates]] lists events about you - a consent recorded, a request received or answered - each linking to your own page about it.",
      },
    ],
  },
  {
    id: "breach-notices",
    title: "If we tell you about a personal data breach",
    summary: "What a breach notice says, where to read it, and whom to ask.",
    blocks: [
      {
        kind: "p",
        text: "If a personal data breach may affect your personal data, we tell you by your registered email or mobile, and the same notice is written to your account. Open it from [[Updates]], or go to [[Personal data breach notices]].",
      },
      {
        kind: "list",
        title: "What each notice tells you",
        items: [
          "[[What happened]]: the breach, in plain words.",
          "[[What it may mean for you]]: the consequences that could follow.",
          "[[What we have done, and are doing]]: the steps taken to limit the harm.",
          "[[What you can do]]: what you can do to protect yourself.",
          "[[Questions]]: whom to ask, and how.",
        ],
      },
      {
        kind: "note",
        text: "A later notice about the same breach is marked as an update, and the earlier ones stay in your account.",
      },
    ],
  },
  {
    id: "reporting-an-incident",
    title: "Reporting an incident",
    summary: "Tell us about a suspected breach of personal data. No account needed.",
    blocks: [
      {
        kind: "p",
        text: "Anyone can tell us if they think personal data we hold has been lost, stolen or seen by someone who should not have seen it.",
      },
      {
        kind: "steps",
        items: [
          "On the [[Your rights]] page, click [[Report an incident]].",
          "Fill in [[Your name]], [[Your email]], [[What happened in one line]] and [[What happened]]. Add anything else you know under [[More details (optional)]].",
          "Click [[Send code]]. Type the code we email you in [[The code we sent]].",
          "Click [[Send the report]]. You are shown a reference, and we email it to you. Quote it if you contact us.",
        ],
      },
      {
        kind: "note",
        title: "What happens next",
        text: "The Privacy Office reads every report, and either takes it up as an incident or closes it and records why. We keep your name and email with the report, and the people handling it may contact you. If we close your report without taking it up, you can ask us through your rights, from the same email address, to see it or to erase your name and email from it. If that address is also on your account with us, sign in with it once, or confirm it under [[My profile]], first.",
      },
    ],
  },
  {
    id: "retention-link",
    title: "If we sent you a link to a retention review",
    summary:
      "For a company or team outside our organisation that holds personal data for us, once the time we may keep it has passed: how to open the review and answer it.",
    blocks: [
      {
        kind: "p",
        text: "People gave consent for a purpose, and their consent has ended - withdrawn, or run out - and the time we may keep their data afterwards has passed. You hold some of that data for us, so we ask what you did with it. Our email carries a link, the review's reference, the project, the purpose, how many people, and the date to answer by. No person is named.",
      },
      {
        kind: "steps",
        title: "Opening the review",
        items: [
          "Open the link in our email. The page shows where the code will go - the address the link was sent to.",
          "Click [[Send code]]. Type the code from your email in [[Six-digit code]] and click [[Open the review]].",
          "The review stays open on that device for an hour. [[Close the review on this device]] closes it sooner.",
        ],
      },
      {
        kind: "steps",
        title: "Answering",
        items: [
          "Choose what was done with the data, everywhere you hold it: [[Erased]], [[Anonymised]], [[Kept]] or [[Not held]].",
          "Anonymising instead of erasing needs the reason it could not be erased. Keeping needs the reason - a law, or a claim - and the date it will be looked at again.",
          "If you can, attach proof in [[Proof (optional)]] - a deletion log, a screenshot or a letter: PDF, PNG, JPG, CSV or text, up to 25 MB.",
          "Click [[Send the answer]]. We accept it, or send it back saying what is missing; you are emailed either way.",
        ],
      },
    ],
  },
  {
    id: "ticket-link",
    title: "If we sent you a link to a ticket",
    summary:
      "For a company or team outside our organisation that holds some of a person's data: how to open the ticket, answer it, and what happens next.",
    blocks: [
      {
        kind: "p",
        text: "A person has asked us about their personal data - what we hold, or to erase it - and you hold some of it for us. We answer them on a fixed legal clock, so we ask you for your part on a ticket. Our email carries only a link and the date to answer by; what we ask is on the ticket.",
      },
      {
        kind: "steps",
        title: "Opening the ticket",
        items: [
          "Open the link in our email. The page names the ticket and shows where the code will go - the address the ticket was sent to.",
          "Click [[Send code]]. Type the code from your email in [[Six-digit code]] and click [[Open the ticket]].",
          "The ticket stays open on that device for an hour. After that, ask for a new code. [[Close the ticket on this device]] closes it sooner.",
        ],
      },
      {
        kind: "list",
        title: "What the ticket shows",
        items: [
          "[[What you are asked]]: what we need from you, and the date to answer by.",
          "For an erasure, each item you hold and what to do with it: erase it, remove the person from it, keep it until a date, or set it aside until we decide.",
          "The messages so far, starting with what our records show about the person, so you can find them in yours.",
        ],
      },
      {
        kind: "steps",
        title: "Answering",
        items: [
          "The ticket opens on [[Answer the ticket]]. When your work is done, choose [[Completed]], [[Partially Done]] or [[Not Applicable]], say what you hold and what you did, attach any proof, and click [[Submit answer]]. This is what answers the ticket.",
          "To ask us something first, open [[Messages]], write in [[Message to the Privacy Office]], attach a file if it helps, and click [[Send message]]. We are told at once, and you are emailed when we reply. A message does not answer the ticket.",
          "We review your answer. If something is missing we send it back with what we need and a new date; you are emailed, and the same link opens it.",
        ],
      },
      {
        kind: "note",
        text: "If the page says the link is not valid, the ticket has been sent to somebody else or replaced by a newer email - use the newest one, or ask the Privacy Office. Please answer on the ticket rather than by replying to our email.",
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
            q: "My code has not arrived.",
            a: "Check you typed the contact you registered with. Codes can take a minute and last ten minutes; then ask for a new one. After several requests in an hour you may need to wait before asking again.",
          },
          {
            q: "It says my code is invalid or expired.",
            a: "Use the newest code only - asking for a new one cancels the old. After five wrong tries the code is cancelled; ask for another.",
          },
          {
            q: "The link says “This link is not valid”.",
            a: "It has expired, been replaced, or was mistyped. Ask the person who gave it to you for a current one.",
          },
          {
            q: "I cannot create an account.",
            a: "A contact already registered cannot be used again - sign in with it. Anyone under 18 cannot open an account.",
          },
          {
            q: "I was signed out.",
            a: "For your safety you are signed out after 30 minutes without activity. Sign in again with a new code.",
          },
          {
            q: "I withdrew, but my data is still held.",
            a: "Withdrawal stops future processing. To have data already collected erased, make an erasure request.",
          },
        ],
      },
    ],
  },
  {
    id: "glossary",
    title: "Glossary",
    summary: "The words this portal uses.",
    blocks: [
      {
        kind: "terms",
        items: [
          { term: "Data principal", meaning: "You - the person the data is about." },
          {
            term: "Data fiduciary",
            meaning: "The organisation that decides why and how your data is processed.",
          },
          {
            term: "Purpose",
            meaning:
              "A reason your data is used, with what it uses and how long it is kept.",
          },
          {
            term: "Notice",
            meaning:
              "What you read before you decide. The exact version you saw is kept with your consent.",
          },
          {
            term: "Consent",
            meaning:
              "Your yes or no to each purpose, recorded with the notice and the time.",
          },
          {
            term: "Withdrawal",
            meaning: "Stopping a consent you gave. It stops future processing.",
          },
          {
            term: "Erasure",
            meaning: "Deleting data already collected - asked for with a request.",
          },
          {
            term: "Nominee",
            meaning: "Someone you name to exercise your rights if you die or cannot act.",
          },
          {
            term: "Reference",
            meaning: "The RR-… number of a request. Quote it if you contact us.",
          },
        ],
      },
    ],
  },
];
