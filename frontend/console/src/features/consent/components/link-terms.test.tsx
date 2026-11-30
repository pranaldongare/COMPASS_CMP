/**
 * A link's expiry and use limit, changed in place (0077): the URL stays; an
 * expired link is renewed; the limit cannot fall below the uses made; a
 * reason is required.
 */
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import { LinkTermsDialog } from "@/features/consent/components/link-terms";
import { render, screen } from "@/test/render";
import { API, server } from "@/test/server";
import type { ConsentLink } from "@/types";

vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
  useOptionalAuth: () => null,
}));

const link = (over: Partial<ConsentLink> = {}): ConsentLink => ({
  link_uuid: "11111111-1111-4111-8111-111111111111",
  expires_at: "2026-11-20T10:00:00Z",
  max_uses: 50,
  use_count: 12,
  status: "expired",
  created_at: "2026-10-01T10:00:00Z",
  revoked_at: null,
  site_uuid: "22222222-2222-4222-8222-222222222222",
  site_label: "Pune clinic",
  notice_uuid: "33333333-3333-4333-8333-333333333333",
  notice_code: "N-1",
  version: 1,
  url_path: "/c/abc",
  ...over,
});

describe("changing a link's terms", () => {
  it("renews an expired link with the same URL, asking why", async () => {
    let sent: Record<string, unknown> | null = null;
    server.use(
      http.get(`${API}/links/:uuid/changes`, () => HttpResponse.json([])),
      http.post(`${API}/links/:uuid/terms`, async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          link_uuid: link().link_uuid,
          status: "active",
          expires_at: sent.expires_at,
          max_uses: sent.max_uses,
          use_count: 12,
        });
      }),
    );
    const onClose = vi.fn();
    const { user } = render(<LinkTermsDialog link={link()} onClose={onClose} />);

    expect(screen.getByText(/This link has run out/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Works until/), "2099-01-31T18:00");
    await user.clear(screen.getByLabelText(/Maximum uses/));
    await user.type(screen.getByLabelText(/Maximum uses/), "5");
    await user.click(screen.getByRole("button", { name: "Renew the link" }));
    expect(await screen.findByText(/cannot be lower/)).toBeInTheDocument();
    expect(sent).toBeNull();

    await user.clear(screen.getByLabelText(/Maximum uses/));
    await user.click(screen.getByRole("button", { name: "Renew the link" }));
    expect(await screen.findByText(/Say why/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Reason/), "Collection resumes in January");
    await user.click(screen.getByRole("button", { name: "Renew the link" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent).toMatchObject({ max_uses: null, reason: "Collection resumes in January" });
  });
});
