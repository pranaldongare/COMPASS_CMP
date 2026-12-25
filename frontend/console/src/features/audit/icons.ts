/** The trail's pictures: one for what an entry is about, one for who made it. */
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Cog,
  Database,
  FileDown,
  FileText,
  FileUp,
  FlaskConical,
  FolderKanban,
  HandHelping,
  History,
  Hourglass,
  KeyRound,
  Layers,
  Link2,
  type LucideIcon,
  MapPin,
  Microscope,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Target,
  UserCog,
  UserRound,
  UsersRound,
} from "lucide-react";

const KIND_ICON: Record<string, LucideIcon | undefined> = {
  approval: CheckCircle2,
  asset: Layers,
  auth: KeyRound,
  breach: ShieldAlert,
  breach_notice: ShieldAlert,
  breach_ticket: ShieldAlert,
  collection: Layers,
  consent: BadgeCheck,
  delegation: HandHelping,
  employee: UserRound,
  export: FileDown,
  import: FileUp,
  incident_report: ShieldAlert,
  link: Link2,
  nomination: UsersRound,
  notice: FileText,
  notice_template: FileText,
  processor: Building2,
  project: FolderKanban,
  purpose: Target,
  retention: Hourglass,
  rights: Scale,
  site: MapPin,
  source: Database,
  subject: UserRound,
  user: UserRound,
};

const ROLE_ICON: Record<string, LucideIcon | undefined> = {
  admin: UserCog,
  data_subject: UserRound,
  dco: ClipboardList,
  dco_admin: ClipboardCheck,
  dpo: ShieldCheck,
  hr_user: UsersRound,
  legal: Scale,
  management: Briefcase,
  rco: Microscope,
  rnd_user: FlaskConical,
  system: Cog,
};

/** By the first word of an event, which is also its area. */
export function kindIcon(eventType: string): LucideIcon {
  return KIND_ICON[eventType.split(".")[0]] ?? History;
}

export function roleIcon(role: string): LucideIcon {
  return ROLE_ICON[role] ?? UserRound;
}
