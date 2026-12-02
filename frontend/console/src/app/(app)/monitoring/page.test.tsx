/**
 * Monitoring (2026-12-02): the administrator opens Grafana with a one-minute
 * token from the API; with nothing set up, the page says what is missing.
 */
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import MonitoringPage from "@/app/(app)/monitoring/page";
import { render, screen } from "@/test/render";
import { API, server } from "@/test/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/monitoring",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
}));
vi.mock("@/providers", () => ({
  useToast: () => toast,
  useOptionalAuth: () => null,
}));

const GRAFANA = "https://grafana.internal/?auth_token=abc.def.ghi";

afterEach(() => {
  vi.restoreAllMocks();
  toast.error.mockReset();
});

describe("Monitoring", () => {
  it("opens Grafana in a new tab with the token the API gave", async () => {
    server.use(
      http.get(`${API}/monitoring`, () => HttpResponse.json({ enabled: true })),
      http.post(`${API}/monitoring/token`, () =>
        HttpResponse.json({ url: GRAFANA, expires_at: "2026-12-02T10:01:00Z" }),
      ),
    );
    const tab = { location: { href: "about:blank" }, opener: {}, close: vi.fn() };
    const opened = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const { user } = render(<MonitoringPage />);

    await user.click(await screen.findByRole("button", { name: /open monitoring/i }));

    expect(opened).toHaveBeenCalledWith("about:blank", "_blank");
    await vi.waitFor(() => expect(tab.location.href).toBe(GRAFANA));
    expect(tab.opener).toBeNull();
    expect(tab.close).not.toHaveBeenCalled();
  });

  it("closes the tab and says why when the API refuses", async () => {
    server.use(
      http.get(`${API}/monitoring`, () => HttpResponse.json({ enabled: true })),
      http.post(`${API}/monitoring/token`, () =>
        HttpResponse.json(
          {
            error: {
              code: "service_unavailable",
              message: "Monitoring's signing key is not usable.",
            },
          },
          { status: 503 },
        ),
      ),
    );
    const tab = { location: { href: "about:blank" }, opener: {}, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const { user } = render(<MonitoringPage />);

    await user.click(await screen.findByRole("button", { name: /open monitoring/i }));

    await vi.waitFor(() => expect(tab.close).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith("Monitoring did not open", expect.any(String));
  });

  it("says what is missing when monitoring is not set up", async () => {
    server.use(http.get(`${API}/monitoring`, () => HttpResponse.json({ enabled: false })));
    render(<MonitoringPage />);

    expect(await screen.findByText(/monitoring is not set up/i)).toBeInTheDocument();
    expect(screen.getByText(/GRAFANA_URL/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /open monitoring/i }),
    ).not.toBeInTheDocument();
  });
});
