/**
 * My requests: a short list and the chosen request beside it (2026-10-30).
 *
 * A link that names a request opens that request (UX review 2026-10-05);
 * "ready to download" narrows the list to answers waiting for her. Opening a
 * request no longer unfolds the office's clock and flow diagram in the list:
 * the request shows beside it - its answer first, four plain steps, what she
 * asked - and the address names it.
 */
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MyRequestsPage from "@/app/(app)/my-requests/page";
import { makeMyRequest } from "@/test/fixtures";
import { render, screen, within } from "@/test/render";
import { API, server } from "@/test/server";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => "/my-requests",
}));
vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
  useAuth: () => ({ me: null, refresh: vi.fn() }),
}));

const NEWER = makeMyRequest({
  request_uuid: "11111111-1111-4111-8111-111111111111",
  reference: "RR-2026-000009",
  received_at: "2026-10-04T10:00:00Z",
});
const READY = makeMyRequest({
  request_uuid: "22222222-2222-4222-8222-222222222222",
  reference: "RR-2026-000002",
  status: "closed",
  outcome: "complete",
  response_text: "Here is everything we hold about you.",
  responded_at: "2026-09-20T10:00:00Z",
  closed_at: "2026-09-20T10:00:00Z",
  download_available: true,
  download_expires_at: "2026-11-01T00:00:00Z",
  response_files: [
    {
      file_uuid: "33333333-3333-4333-8333-333333333333",
      file_name: "extract.csv",
      file_hash: "9f2c".repeat(16),
      size_bytes: 2048,
      content_type: "text/csv",
      created_at: "2026-09-20T10:00:00Z",
    },
  ],
  received_at: "2026-09-01T10:00:00Z",
});

function detail(): HTMLElement {
  return document.getElementById("request-detail") as HTMLElement;
}

beforeEach(() => {
  router.replace.mockClear();
  server.use(http.get(`${API}/me/requests`, () => HttpResponse.json([NEWER, READY])));
});

/** A request's own page, once it has loaded. */
async function opened(): Promise<ReturnType<typeof within>> {
  await vi.waitFor(() => expect(detail()).not.toBeNull());
  return within(detail());
}

describe("My requests opened from a link", () => {
  it("shows the request the link names", async () => {
    window.history.replaceState(null, "", `/my-requests?request=${READY.request_uuid}`);
    render(<MyRequestsPage />);
    expect((await opened()).getByText(READY.reference)).toBeInTheDocument();
  });

  it("shows only the responses ready to download", async () => {
    window.history.replaceState(null, "", "/my-requests?view=ready");
    render(<MyRequestsPage />);
    const list = await screen.findByRole("list", { name: "Your requests" });
    expect(list).toHaveTextContent(READY.reference);
    expect(list).not.toHaveTextContent(NEWER.reference);
  });
});

describe("The list, and a request's own page", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/my-requests");
  });

  it("lists every request, each a link to its own page", async () => {
    render(<MyRequestsPage />);
    for (const r of [NEWER, READY]) {
      const [link] = await screen.findAllByRole("link", { name: new RegExp(r.reference) });
      expect(link).toHaveAttribute("href", `/my-requests?request=${r.request_uuid}`);
    }
  });

  it("says in the list which answer is ready to download", async () => {
    render(<MyRequestsPage />);
    const list = await screen.findByRole("list", { name: "Your requests" });
    const row = within(list)
      .getAllByRole("listitem")
      .find((li) => li.textContent?.includes(READY.reference));
    expect(row).toHaveTextContent(/ready/i);
  });

  it("puts her answer first, in plain steps, without the office's clock or flow", async () => {
    window.history.replaceState(null, "", `/my-requests?request=${READY.request_uuid}`);
    render(<MyRequestsPage />);
    const panel = await opened();
    expect(panel.getByRole("region", { name: "Your answer" })).toHaveTextContent(
      READY.response_text as string,
    );
    // The files released with it are what she downloads; the record as a data
    // file is no longer offered (2026-11-12).
    expect(panel.getByText("extract.csv")).toBeInTheDocument();
    expect(panel.getByRole("button", { name: "Download" })).toBeInTheDocument();
    expect(panel.getByText(/available until/i)).toBeInTheDocument();
    expect(
      panel.queryByRole("button", { name: /download your data/i }),
    ).not.toBeInTheDocument();
    expect(panel.getByRole("list", { name: "Where it is" })).toHaveTextContent(/answered/i);
    expect(panel.queryByText(/the path/i)).not.toBeInTheDocument();
    expect(panel.queryByText(/halfway|tickets issued|collate/i)).not.toBeInTheDocument();
  });
});

describe("Make a request from Home", () => {
  it("opens the form when the link asks for it (`?new=1`)", async () => {
    window.history.replaceState(null, "", "/my-requests?new=1");
    render(<MyRequestsPage />);
    expect(
      await screen.findByRole("dialog", { name: /make a request/i }),
    ).toBeInTheDocument();
  });

  it("does not open it otherwise", async () => {
    window.history.replaceState(null, "", "/my-requests");
    render(<MyRequestsPage />);
    await screen.findByRole("list", { name: "Your requests" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("A link on this page to another request (2026-12-07)", () => {
  it("opens the request it names, without a new tab", async () => {
    window.history.replaceState(null, "", `/my-requests?request=${NEWER.request_uuid}`);
    const { rerender } = render(<MyRequestsPage />);
    expect((await opened()).getByText(NEWER.reference)).toBeInTheDocument();

    // Following a link changes only the address; the page stays mounted.
    window.history.replaceState(null, "", `/my-requests?request=${READY.request_uuid}`);
    rerender(<MyRequestsPage />);
    expect(
      within(detail()).getByText(READY.reference),
    ).toBeInTheDocument();
  });
});

describe("A refused request", () => {
  it("is listed, with the reason given", async () => {
    const REFUSED = makeMyRequest({
      request_uuid: "44444444-4444-4444-8444-444444444444",
      reference: "RR-2026-000011",
      status: "closed",
      outcome: "refused",
      refusal_reason: "This is not a request we can act on under the Act.",
      responded_at: "2026-10-05T10:00:00Z",
      closed_at: "2026-10-05T10:00:00Z",
      received_at: "2026-10-05T09:00:00Z",
    });
    server.use(http.get(`${API}/me/requests`, () => HttpResponse.json([REFUSED, NEWER])));
    window.history.replaceState(null, "", `/my-requests?request=${REFUSED.request_uuid}`);
    render(<MyRequestsPage />);
    expect((await opened()).getByText(/not a request we can act on/)).toBeInTheDocument();
  });
});
