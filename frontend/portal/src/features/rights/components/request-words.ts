import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import type { MyRequest, RightsRequestChannel, RightsVerificationStatus } from "@/types";

/** How a request came in, said to the person whose request it is. */
export const CHANNEL: Record<RightsRequestChannel, string> = {
  portal: "This portal",
  public_form: "A notice link",
  staff_logged: "Our staff, for you",
  nominee: "Your nominee",
};

/** Whether it is known to be from her. */
export const CHECKED: Record<RightsVerificationStatus, string> = {
  pending: "Not confirmed yet",
  verified: "Confirmed",
  failed: "Could not be confirmed",
};

/** "Section 12(3)". */
export const sectionOf = (r: MyRequest) =>
  `Section ${REQUEST_TYPE_COPY[r.request_type].section.replace("s.", "")}`;
