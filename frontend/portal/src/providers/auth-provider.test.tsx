/**
 * A session that ends clears what was fetched for it (platform review,
 * 2026-12-17): on a shared device the next person signs in in the same tab.
 */
import { waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import { apiGet } from "@/lib/api/client";
import { AuthProvider } from "@/providers/auth-provider";
import { render } from "@/test/render";
import { API, server } from "@/test/server";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/my-consents",
}));

describe("AuthProvider", () => {
  it("drops the last person's data when their session ends", async () => {
    window.history.pushState({}, "", "/my-consents");
    const { queryClient } = render(
      <AuthProvider>
        <p>page</p>
      </AuthProvider>,
    );
    queryClient.setQueryData(["consents", "mine"], [{ consent_uuid: "theirs" }]);

    server.use(
      http.get(`${API}/me/consents`, () =>
        HttpResponse.json({ code: "unauthenticated", message: "expired" }, { status: 401 }),
      ),
    );
    await expect(apiGet("/me/consents")).rejects.toBeTruthy();

    await waitFor(() => expect(queryClient.getQueryData(["consents", "mine"])).toBeUndefined());
    expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/sign-in\?next=/));
  });
});
