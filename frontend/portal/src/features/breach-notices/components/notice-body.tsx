/** The five things a breach notice says, in the Rule's order: two beside each other
 *  where there is room. */
import {
  CircleHelp,
  ListChecks,
  type LucideIcon,
  ShieldAlert,
  UserRound,
  Wrench,
} from "lucide-react";

import { LinkedText } from "@/components/data-display/linked-text";
import { NOTICE_SECTIONS } from "@/features/breach-notices/link-api";
import type { MyBreachNotice } from "@/types";

type Contents = Pick<MyBreachNotice, (typeof NOTICE_SECTIONS)[number]["key"]>;

const ICONS: Record<keyof Contents, LucideIcon> = {
  what_happened: ShieldAlert,
  consequences: UserRound,
  measures: Wrench,
  protective_steps: ListChecks,
  contact: CircleHelp,
};

export function NoticeBody({ notice }: { notice: Contents }) {
  return (
    <div className="told-room">
      <div className="told-list">
        {NOTICE_SECTIONS.map(({ key, heading }) => {
          const Icon = ICONS[key];
          return (
            <section key={key} aria-labelledby={`notice-${key}`} className="told">
              <span aria-hidden="true" className="fact-disc">
                <Icon />
              </span>
              <div className="min-w-0">
                <h3 id={`notice-${key}`}>{heading}</h3>
                <p className="mt-1 max-w-prose text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                  <LinkedText text={notice[key]} />
                </p>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
