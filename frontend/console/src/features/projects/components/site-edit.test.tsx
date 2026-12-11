/**
 * A collection site can be corrected or closed (testing, 2026-12-11).
 */
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import { SiteRowActions } from "@/features/projects/components/site-edit";
import { render, screen, waitFor, within } from "@/test/render";
import { API, server } from "@/test/server";
import type { SiteWithOwner } from "@/types";

vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const SITE = {
  site_uuid: "78787878-7878-4878-8878-787878787878",
  site_label: "Pune Lab",
  location: "Pune",
  status: "active",
  active_links: 1,
} as unknown as SiteWithOwner;

describe("SiteRowActions", () => {
  it("saves a new name and location", async () => {
    let sent: unknown = null;
    server.use(
      http.put(`${API}/sites/${SITE.site_uuid}`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...SITE, site_label: "Pune Campus B" });
      }),
    );
    const { user } = render(<SiteRowActions site={SITE} canEdit canDeactivate={false} />);
    await user.click(screen.getByRole("button", { name: /Edit site/ }));
    const name = await screen.findByLabelText(/Site name/);
    await user.clear(name);
    await user.type(name, "Pune Campus B");
    await user.click(screen.getByRole("button", { name: "Save site" }));
    await waitFor(() =>
      expect(sent).toEqual({ site_label: "Pune Campus B", location: "Pune" }),
    );
  });

  it("deactivates only after asking, saying its links stop", async () => {
    let called = false;
    server.use(
      http.post(`${API}/sites/${SITE.site_uuid}/deactivate`, () => {
        called = true;
        return HttpResponse.json({ ok: true, message: "Site deactivated. 1 link(s) revoked." });
      }),
    );
    const { user } = render(<SiteRowActions site={SITE} canEdit={false} canDeactivate />);
    await user.click(screen.getByRole("button", { name: /Deactivate/ }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("1 live consent link(s) stop working");
    expect(called).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: "Deactivate site" }));
    await waitFor(() => expect(called).toBe(true));
  });

  it("offers nothing on a deactivated site", () => {
    render(
      <SiteRowActions
        site={{ ...SITE, status: "terminated" } as SiteWithOwner}
        canEdit
        canDeactivate
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});
