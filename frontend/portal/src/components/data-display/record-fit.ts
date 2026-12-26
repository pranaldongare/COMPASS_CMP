/**
 * What a record's line has room for (record-card.tsx, both apps).
 *
 * A line never squeezes its columns: a reference, a date or a status cut in half
 * tells nobody anything. Each item keeps a width of its own, the same on every
 * card, so they stand in columns; and where the list is too narrow for all of
 * them, the least telling one leaves the line. It is still in the open part.
 *
 * This works out, for every item, how wide the list has to be before it is shown
 * (`data-from`, in rem). The steps are CSS container queries, so nothing is
 * measured and nothing moves after the page is drawn.
 */

/** Room in rem: on a laptop, and on a wide screen. 0 is not shown there. */
export type Room = number | [laptop: number, wide: number];

/** The widths the stylesheet has a step for (console-list.css, portal-list.css). */
const STEPS = [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90] as const;

/** The space between two items, and what every line holds: its edges, the mark
 *  before the name and the arrow at the end. */
const GAP = 0.7333;
const FRAME = 7.9;

/** Always there, from a step on, or only on a wide screen. */
export type From = number | "wide" | undefined;

export function roomAt(width: Room, screen: 0 | 1): number {
  return typeof width === "number" ? width : width[screen];
}

/** The least room the second text is worth showing in. */
export function leastOf(line: number, least?: number): number {
  return least ?? Math.min(line, Math.max(6, line * 0.6));
}

export function fitLine({
  name,
  code,
  line,
  lineLeast,
  facts,
  end,
  state,
  yields,
}: {
  name: number;
  code: number;
  line: Room;
  lineLeast?: number;
  facts: Room[];
  end: number;
  /** Which fact is the record's own status: the last to leave. -1: it has none. */
  state: number;
  /** The facts that leave first, the first of them first. Not given: those in
   *  the middle, from the right. */
  yields?: number[];
}): { code: From; line: From; facts: From[] } {
  const last = facts.length - 1;
  const lead = state >= 0 ? state : last;
  const middle = facts.map((_, i) => i).filter((i) => i !== lead && i !== last && i !== 0);
  const rest = [last, 0, ...middle].filter((i) => i !== lead && !yields?.includes(i));
  const order = [...new Set([...rest, ...[...(yields ?? [])].reverse()])];

  const from: { code: From; line: From; facts: From[] } = {
    code: undefined,
    line: undefined,
    facts: facts.map(() => undefined),
  };
  let used = FRAME + name + (end > 0 ? end + GAP : 0);
  const take = (width: number): From => {
    if (width === 0) return "wide";
    used += width + GAP;
    return used <= 40 ? undefined : (STEPS.find((s) => used <= s) ?? "wide");
  };

  if (lead >= 0) from.facts[lead] = take(roomAt(facts[lead], 0));
  if (code > 0) from.code = take(code);
  if (roomAt(line, 0) > 0) from.line = take(leastOf(roomAt(line, 0), lineLeast));
  else if (line !== 0) from.line = "wide";
  for (const i of order) if (i >= 0) from.facts[i] = take(roomAt(facts[i], 0));
  return from;
}
