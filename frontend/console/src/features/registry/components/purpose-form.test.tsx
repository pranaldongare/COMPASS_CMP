/**
 * Editing a purpose starts from what it holds (review, 2026-12-17).
 *
 * The form seeded every edit with a retention of 365 days and no consent
 * validity, whatever the purpose said - so saving any change to a draft, the
 * description say, quietly rewrote how long its data is kept and cleared how
 * long its consent lasts.
 */
import { describe, expect, it, vi } from "vitest";

import { PurposeForm } from "@/features/registry/components/purpose-form";
import { render, screen } from "@/test/render";
import type { Purpose } from "@/types";

vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const purpose = {
  purpose_uuid: "45454545-4545-4545-8545-454545454545",
  purpose_code: "PUR-0042",
  version: 1,
  status: "draft",
  name: "Gait model training",
  description: "Train the gait model",
  uses: "Model training",
  lawful_basis: "consent_s6",
  s7_clause: null,
  data_categories: ["video"],
  // As the API writes a timedelta: a year is 365 days.
  retention_period: "P1Y35D",
  retention_basis: "business_policy",
  erasure_trigger: "withdrawal",
  consent_validity_period: "P90D",
  cross_border_permitted: false,
  permitted_for_minors: false,
  lapse_behaviour: "quarantine",
  notify_before_erasure: true,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
} as unknown as Purpose;

describe("PurposeForm, editing", () => {
  it("seeds retention and consent validity from the purpose", () => {
    render(<PurposeForm purpose={purpose} onDone={() => undefined} />);
    expect(screen.getByLabelText(/retention \(days\)/i)).toHaveValue(400);
    expect(screen.getByLabelText(/consent validity \(days\)/i)).toHaveValue(90);
  });

  it("leaves consent validity blank for a purpose with none", () => {
    render(
      <PurposeForm
        purpose={{ ...purpose, consent_validity_period: null }}
        onDone={() => undefined}
      />,
    );
    expect(screen.getByLabelText(/consent validity \(days\)/i)).toHaveValue(null);
  });

  it("starts a new purpose at a year", () => {
    render(<PurposeForm onDone={() => undefined} />);
    expect(screen.getByLabelText(/retention \(days\)/i)).toHaveValue(365);
  });
});
