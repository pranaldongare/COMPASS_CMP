/**
 * The account page shows the over-18 confirmation (0078, 2026-12-03) and no
 * date of birth: when she confirmed it, or that she has not yet, or - from a
 * date of birth on record - that she is under 18.
 */
import { describe, expect, it, vi } from "vitest";

import AccountPage from "@/app/(app)/account/page";
import { makeMe } from "@/test/fixtures";
import { render, screen } from "@/test/render";
import type { Me } from "@/types";

let currentMe: Me = makeMe({ role: "data_subject" });

vi.mock("@/providers", () => ({
  useAuth: () => ({ me: currentMe, refresh: vi.fn() }),
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/account",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("account page: over 18", () => {
  it("shows when she confirmed it, and no date of birth", async () => {
    currentMe = makeMe({
      role: "data_subject",
      is_minor: false,
      dob: null,
      adult_confirmed_at: "2026-12-03T10:00:00Z",
    });
    render(<AccountPage />);
    expect(await screen.findByText("Over 18")).toBeInTheDocument();
    expect(screen.getByText(/^Confirmed on/)).toBeInTheDocument();
    expect(screen.queryByText(/date of birth/i)).not.toBeInTheDocument();
  });

  it("says when it is not yet confirmed", async () => {
    currentMe = makeMe({ role: "data_subject", is_minor: null, adult_confirmed_at: null });
    render(<AccountPage />);
    expect(await screen.findByText("Not yet confirmed.")).toBeInTheDocument();
  });

  it("says a person under 18 by a date on record cannot consent", async () => {
    currentMe = makeMe({ role: "data_subject", is_minor: true, adult_confirmed_at: null });
    render(<AccountPage />);
    expect(await screen.findByText(/under 18/i)).toBeInTheDocument();
  });
});
