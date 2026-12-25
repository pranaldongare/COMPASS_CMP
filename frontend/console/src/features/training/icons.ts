/** The picture on a module's card: what the module is about, and the sidebar's
 *  own icon where the module teaches one of its pages. */
import {
  ArrowUpDown,
  BookUser,
  Compass,
  FileChartColumn,
  FileCheck2,
  FolderPlus,
  Gauge,
  GraduationCap,
  Hourglass,
  IdCard,
  Inbox,
  KeyRound,
  LibraryBig,
  type LucideIcon,
  MapPinned,
  MessageSquareReply,
  Route,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "getting-started": Compass,
  "handling-personal-data": ShieldCheck,
  "answering-a-ticket": Inbox,
  "register-a-project": FolderPlus,
  "approve-a-project": FileCheck2,
  "rights-requests": Scale,
  "breach-response": ShieldAlert,
  "registry-and-wording": LibraryBig,
  "sites-and-links": MapPinned,
  "imports-and-exports": ArrowUpDown,
  "routing-third-party-work": Route,
  "staff-accounts": UserCog,
  "platform-settings-and-health": SlidersHorizontal,
  "hr-registry": BookUser,
  "hr-activity": IdCard,
  "reading-the-scorecard": Gauge,
  "reports-and-schedules": FileChartColumn,
  "temporary-holder": KeyRound,
  "retention-reviews": Hourglass,
  "retention-answering": MessageSquareReply,
};

export function iconOf(id: string): LucideIcon {
  return ICONS[id] ?? GraduationCap;
}
