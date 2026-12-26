import type { MyRequest } from "@/types";

const DAY = 86_400_000;

/** `met`: answered in time. `running`: still in time. `late`: past its deadline. */
export type Pace = "met" | "running" | "late";

export interface Taken {
  /** Days from when it was received to its answer, or to today. */
  days: number;
  /** Days there are for it. */
  allowed: number;
  pace: Pace;
}

export const isOpen = (r: MyRequest) => r.status !== "closed";

const between = (from: string, to: number) =>
  Math.max(0, Math.round((to - new Date(from).getTime()) / DAY));

/** How long a request has taken, against the time there is for it. Closed with no
 *  answer date, there is nothing to measure. */
export function timeTaken(request: MyRequest, now: number): Taken | null {
  const open = isOpen(request);
  const answered = request.responded_at ?? request.closed_at;
  if (!open && !answered) return null;
  const end = open ? now : new Date(answered!).getTime();
  const allowed = between(request.received_at, new Date(request.due_at).getTime());
  const late = open ? request.clock.overdue : end > new Date(request.due_at).getTime();
  return {
    // While it runs, the server's own count of the days left is the one shown.
    days: open
      ? Math.max(0, allowed - request.clock.days_remaining)
      : between(request.received_at, end),
    allowed,
    pace: late ? "late" : open ? "running" : "met",
  };
}
