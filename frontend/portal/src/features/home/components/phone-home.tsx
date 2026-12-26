/**
 * How a phone's home begins, over the figures and the charts every screen has: a
 * picture, and on the sheet under it what she comes for, as round things to press -
 * her consents, the rights she can use, and the people of her nominations. The order
 * and the shapes are a payments app's: whom, what, and only then how much.
 */
"use client";

import {
  Check,
  ChevronRight,
  FileX2,
  type LucideIcon,
  Minus,
  Plus,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Skeleton } from "@/components/ui/primitives";
import { HomePicture } from "@/features/home/components/home-picture";
import { REQUEST_ICON } from "@/features/rights/components/copy";
import { entries, isLive, nameOf, SIDE } from "@/features/rights/nominations";
import { useMyNominations, useNominationsNamingMe } from "@/features/rights/queries";
import { initials } from "@/lib/format";
import { useAuth } from "@/providers";
import type { TakenRequestType } from "@/types";

export type ConsentState = "active" | "partial" | "declined" | "withdrawn";

/** Two lines of four, the last of them the way to all of them. */
const FACES = 7;

const MARK: Record<ConsentState, { icon: LucideIcon; words: string }> = {
  active: { icon: Check, words: "Consented" },
  partial: { icon: Minus, words: "Partly consented" },
  declined: { icon: X, words: "Declined" },
  withdrawn: { icon: Undo2, words: "Withdrawn" },
};

export function PhoneHome({
  consents,
  waiting,
}: {
  /** Newest first. */
  consents: { uuid: string; project: string; state: ConsentState }[];
  waiting: boolean;
}) {
  const { me } = useAuth();
  const may = (key: string) => me?.nav.includes(key) ?? false;
  return (
    <>
      <HomePicture />
      <div className="home-sheet">
        {may("consents") && (
          <Group title="My consents">
            {waiting ? (
              <Waiting />
            ) : (
              <ul className="faces">
                {consents.slice(0, FACES).map((c) => (
                  <Face
                    key={c.uuid}
                    href={`/my-consents?consent=${c.uuid}`}
                    name={c.project}
                    mark={c.state}
                  />
                ))}
                <Way href="/my-consents" icon={ChevronRight}>
                  {consents.length > 0 ? "See all" : "None yet"}
                </Way>
              </ul>
            )}
          </Group>
        )}
        <Rights requests={may("requests")} consents={may("consents")} />
        {may("requests") && <People />}
      </div>
    </>
  );
}

/** The rights, in the words of somebody who wants one of them. Each opens its form. */
const ASK: { type: TakenRequestType; words: string }[] = [
  { type: "access", words: "See my data" },
  { type: "erasure", words: "Erase my data" },
  { type: "grievance", words: "Make a complaint" },
];

function Rights({ requests, consents }: { requests: boolean; consents: boolean }) {
  if (!requests && !consents) return null;
  return (
    <Group title="Your rights">
      <ul className="tiles">
        {requests &&
          ASK.map(({ type, words }) => (
            <Tile
              key={type}
              href={`/my-requests?new=1&type=${type}`}
              icon={REQUEST_ICON[type]}
            >
              {words}
            </Tile>
          ))}
        {consents && (
          <Tile href="/my-consents" icon={FileX2}>
            Withdraw consent
          </Tile>
        )}
      </ul>
    </Group>
  );
}

/** Whom she named, and who named her; the ones that are over are on their own page. */
function People() {
  const mine = useMyNominations();
  const theirs = useNominationsNamingMe();
  const live = entries(mine.data, theirs.data).filter((e) => isLive(e.n));
  const named = live.some((e) => e.side === "mine");
  if (mine.error && !mine.data) return null;
  return (
    <Group title="My nominations">
      {mine.isLoading || theirs.isLoading ? (
        <Waiting />
      ) : (
        <ul className="faces">
          {live.slice(0, FACES).map((e) => (
            <Face
              key={e.uuid}
              href={`/my-nominations?nomination=${e.uuid}`}
              name={nameOf(e)}
              note={SIDE[e.side]}
            />
          ))}
          {named ? (
            <Way href="/my-nominations" icon={ChevronRight}>
              See all
            </Way>
          ) : (
            <Way href="/my-nominations?new=1" icon={Plus}>
              Add nominee
            </Way>
          )}
        </ul>
      )}
    </Group>
  );
}

/* ------------------------------------------------------------------- pieces */

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="home-group">
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

/** Somebody, or a project: the initials in a circle, and the name under it. */
function Face({
  href,
  name,
  note,
  mark,
}: {
  href: string;
  name: string;
  note?: string;
  mark?: ConsentState;
}) {
  const Mark = mark && MARK[mark].icon;
  return (
    <li>
      <Link href={href} className="face">
        <span aria-hidden="true" className="face-disc">
          {initials(name)}
          {Mark && (
            <span className="face-mark" data-mark={mark}>
              <Mark />
            </span>
          )}
        </span>
        <span className="face-name">{name}</span>
        {mark && <span className="sr-only">, {MARK[mark].words}</span>}
        {note && <span className="face-note">{note}</span>}
      </Link>
    </li>
  );
}

/** The last circle of a group: on to the rest, or to a new one. */
function Way({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="face is-way">
        <span aria-hidden="true" className="face-disc">
          <Icon />
        </span>
        <span className="face-name">{children}</span>
      </Link>
    </li>
  );
}

function Tile({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="tile">
        <span aria-hidden="true" className="tile-box">
          <Icon />
        </span>
        <span className="face-name">{children}</span>
      </Link>
    </li>
  );
}

function Waiting() {
  return (
    <div className="faces" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="mx-auto size-14 rounded-full" />
      ))}
    </div>
  );
}
