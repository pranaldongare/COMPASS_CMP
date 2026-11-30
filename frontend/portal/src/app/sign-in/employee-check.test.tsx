/**
 * An address on the organisation's domains is checked before its code
 * (2026-11-30): a dialog says verified, or not, and the person carries on as
 * anyone does. An address the check does not cover goes straight to its code.
 */
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import SignInPage from "@/app/sign-in/page";
import { render, screen } from "@/test/render";
import { API, server } from "@/test/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/sign-in",
}));
vi.mock("@/components/security", () => ({
  AuthPageGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/providers", () => ({ useAuth: () => ({ refresh: vi.fn(), me: null }) }));

async function byEmail(user: ReturnType<typeof render>["user"], email: string) {
  await user.click(await screen.findByLabelText("Email"));
  await user.type(screen.getByLabelText(/email address/i), email);
  await user.click(screen.getByRole("button", { name: /send|code|continue/i }));
}

function serve(result: string, message: string | null, sent: string[]) {
  server.use(
    http.post(`${API}/auth/employee-check`, () => HttpResponse.json({ result, message })),
    http.post(`${API}/auth/otp/request`, async ({ request }) => {
      sent.push(String(((await request.json()) as { contact: string }).contact));
      return HttpResponse.json({ ok: true, message: "" });
    }),
  );
}

describe("the employee check before a code", () => {
  it("says verification succeeded, then sends the code", async () => {
    const sent: string[] = [];
    serve("active", "Verified: the organisation lists you as a current employee.", sent);
    const { user } = render(<SignInPage />);
    await byEmail(user, "asha@company.example");

    expect(await screen.findByRole("dialog", { name: "Verification successful" })).toBeInTheDocument();
    expect(sent).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Send my code" }));
    expect(await screen.findByText(/check your messages/i)).toBeInTheDocument();
    expect(sent).toEqual(["asha@company.example"]);
  });

  it("says verification failed, and carries on as for anyone", async () => {
    const sent: string[] = [];
    serve("inactive", "We could not verify you as a current employee.", sent);
    const { user } = render(<SignInPage />);
    await byEmail(user, "ravi@company.example");

    expect(await screen.findByRole("dialog", { name: "Verification failed" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/check your messages/i)).toBeInTheDocument();
    expect(sent).toEqual(["ravi@company.example"]);
  });

  it("says when the check could not be made", async () => {
    const sent: string[] = [];
    serve("failed", "We could not check your employment just now.", sent);
    const { user } = render(<SignInPage />);
    await byEmail(user, "mira@company.example");
    expect(await screen.findByRole("dialog", { name: "We could not verify you just now" })).toBeInTheDocument();
  });

  it("sends the code at once to an address the check does not cover", async () => {
    const sent: string[] = [];
    serve("not_checked", null, sent);
    const { user } = render(<SignInPage />);
    await byEmail(user, "someone@elsewhere.example");
    expect(await screen.findByText(/check your messages/i)).toBeInTheDocument();
    expect(screen.queryByText(/verification/i)).not.toBeInTheDocument();
  });
});
