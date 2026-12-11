/**
 * The R&D User takes a collector off a draft project (testing, 2026-12-11).
 */
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import { ProjectProcessors } from "@/features/projects/components/project-processors";
import { render, screen, waitFor, within } from "@/test/render";
import { API, server } from "@/test/server";

vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const PROJECT = "12121212-1212-4212-8212-121212121212";
const row = (uuid: string, legal_name: string) => ({
  processor_uuid: uuid,
  legal_name,
  is_in_house: false,
  status: "approved",
  has_site: false,
  added_at: "2026-12-01T00:00:00Z",
});
const A = row("34343434-3434-4434-8434-343434343434", "Acme Labs");
const B = row("56565656-5656-4656-8656-565656565656", "Pune Motion Lab");

describe("ProjectProcessors in draft", () => {
  it("removes a collector, sending the ones that stay", async () => {
    let sent: unknown = null;
    server.use(
      http.get(`${API}/projects/${PROJECT}/processors`, () => HttpResponse.json([A, B])),
      http.put(`${API}/projects/${PROJECT}/processors`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json([B]);
      }),
    );
    const { user } = render(
      <ProjectProcessors
        projectUuid={PROJECT}
        projectStatus="in_draft"
        canRequest
        canDecide={false}
      />,
    );
    await user.click(await screen.findByRole("button", { name: "Remove Acme Labs" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(sent).toEqual({ processor_uuids: [B.processor_uuid] }));
  });

  it("offers no Remove for the last collector, or once submitted", async () => {
    server.use(
      http.get(`${API}/projects/${PROJECT}/processors`, () => HttpResponse.json([A])),
    );
    const { unmount } = render(
      <ProjectProcessors
        projectUuid={PROJECT}
        projectStatus="in_draft"
        canRequest
        canDecide={false}
      />,
    );
    expect(await screen.findByText("Acme Labs")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
    unmount();

    server.use(
      http.get(`${API}/projects/${PROJECT}/processors`, () => HttpResponse.json([A, B])),
    );
    render(
      <ProjectProcessors
        projectUuid={PROJECT}
        projectStatus="approved"
        canRequest
        canDecide={false}
      />,
    );
    expect(await screen.findByText("Pune Motion Lab")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });
});
