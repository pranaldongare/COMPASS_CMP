/**
 * The way to report a personal data incident, shown plainly (2026-11-16).
 *
 * `/report-incident` is public: anybody may use it, signed in or not. It was
 * reachable only by the link the Privacy Office hands out, and by one small
 * line under the sign-in form. This is the same destination as a row nobody
 * has to look for, under the sign-in form; the signed-in menu has its own entry.
 */
import { ChevronRight, ShieldAlert } from "lucide-react";
import Link from "next/link";

export function ReportIncidentLink() {
  return (
    <Link href="/report-incident" className="auth-door">
      <span className="auth-door-tile">
        <ShieldAlert aria-hidden="true" />
      </span>
      <span className="flex-1">
        <b>Report a personal data incident</b> Lost, stolen or wrongly shared data
      </span>
      <ChevronRight aria-hidden="true" />
    </Link>
  );
}
