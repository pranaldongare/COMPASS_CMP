/** Telling her breach notices apart: one breach may have several, each later one an
 *  update of the one before. */
import type { MyBreachNotice } from "@/types";

type Which = Pick<MyBreachNotice, "reference" | "version">;

/** One notice's name in an address, "BR-2026-0033-v1": her updates know the breach and
 *  the version, and not the notice's own id. */
export const noticeKey = (n: Which) => `${n.reference}-v${n.version}`;

export const noticeHref = (n: Which) =>
  `/breach-notices?notice=${encodeURIComponent(noticeKey(n))}`;

export const versionName = ({ version }: Which) =>
  version > 1 ? `Update ${version - 1}` : "First notice";

/** Everything she was told about the same breach, newest first. */
export const aboutSame = (all: MyBreachNotice[], n: Which) =>
  all.filter((o) => o.reference === n.reference).sort((a, b) => b.version - a.version);
