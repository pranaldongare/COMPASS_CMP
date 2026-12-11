/**
 * A draft notice is deleted, a published one gets a new version (testing,
 * 2026-12-11).
 */
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import { NoticeRowActions } from "@/features/notices/components/notice-row-actions";
import { render, screen, waitFor, within } from "@/test/render";
import { API, server } from "@/test/server";
import type { Notice } from "@/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  useRouter: () => ({ push, replace: vi.fn() }),
}));
vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
  useAuth: () => ({ me: { role: "dpo" } }),
}));

const PROJECT = "12121212-1212-4212-8212-121212121212";
const notice = (status: string) =>
  ({
    notice_uuid: "90909090-9090-4090-8090-909090909090",
    notice_code: "N-PUNE",
    version: 2,
    status,
    project_uuid: PROJECT,
  }) as unknown as Notice;

describe("NoticeRowActions", () => {
  it("deletes a draft after asking", async () => {
    let deleted = false;
    server.use(
      http.delete(`${API}/notices/:uuid`, () => {
        deleted = true;
        return HttpResponse.json({ ok: true, message: "deleted" });
      }),
    );
    const { user } = render(
      <NoticeRowActions
        notice={notice("draft")}
        projectUuid={PROJECT}
        canEdit
        canAuthor
        draftOpen
      />,
    );
    expect(screen.queryByRole("button", { name: /New version/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Delete N-PUNE v2" }));
    const dialog = await screen.findByRole("dialog");
    expect(deleted).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: "Delete draft" }));
    await waitFor(() => expect(deleted).toBe(true));
  });

  it("starts the next version of a published notice and opens it", async () => {
    server.use(
      http.post(`${API}/notices/:uuid/new-version`, () =>
        HttpResponse.json(
          {
            ...notice("draft"),
            notice_uuid: "a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1",
            version: 3,
          },
          { status: 201 },
        ),
      ),
    );
    const { user } = render(
      <NoticeRowActions
        notice={notice("published")}
        projectUuid={PROJECT}
        canEdit
        canAuthor
        draftOpen={false}
      />,
    );
    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Edit/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /New version/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Start new version" }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/notices/a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1"),
    );
  });

  it("holds back a second version while one is being drafted", () => {
    render(
      <NoticeRowActions
        notice={notice("published")}
        projectUuid={PROJECT}
        canEdit
        canAuthor
        draftOpen
      />,
    );
    expect(screen.getByRole("button", { name: /New version/ })).toBeDisabled();
  });
});
