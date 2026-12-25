import type { Nomination, NominationStatus, NomineeOf } from "@/types";

/** The two sides of a nomination, in one list: whom she named, and who named her. */
export type Entry =
  | { side: "mine"; uuid: string; n: Nomination }
  | { side: "theirs"; uuid: string; n: NomineeOf };

/** Whose side it is, said as what it lets happen. */
export const SIDE: Record<Entry["side"], string> = {
  mine: "Acts for you",
  theirs: "You act for them",
};

export const isLive = (n: { status: NominationStatus }) =>
  n.status === "pending" || n.status === "active";

export const nameOf = (e: Entry) =>
  e.side === "mine" ? e.n.nominee_name : e.n.principal_name;

/** What needs her first, then what is in effect, then what is over; newest first. */
export function entries(
  mine: Nomination[] | undefined,
  theirs: NomineeOf[] | undefined,
): Entry[] {
  const all: Entry[] = [
    ...(theirs ?? []).map((n) => ({
      side: "theirs" as const,
      uuid: n.nomination_uuid,
      n,
    })),
    ...(mine ?? []).map((n) => ({ side: "mine" as const, uuid: n.nomination_uuid, n })),
  ];
  const rank = (e: Entry) =>
    e.side === "theirs" && e.n.status === "pending" ? 0 : isLive(e.n) ? 1 : 2;
  return all.sort(
    (a, b) => rank(a) - rank(b) || b.n.created_at.localeCompare(a.n.created_at),
  );
}

/** The last thing that happened to it, as far as this side is told. */
export function lastStep(e: Entry): { at: string; label: string } {
  if (e.side === "mine") {
    if (e.n.revoked_at) return { at: e.n.revoked_at, label: "Revoked" };
    if (e.n.declined_at) return { at: e.n.declined_at, label: "Declined" };
  }
  if (e.n.status === "active" && e.n.accepted_at) {
    return { at: e.n.accepted_at, label: "Accepted" };
  }
  return { at: e.n.created_at, label: "Named" };
}
