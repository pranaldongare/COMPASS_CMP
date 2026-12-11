/**
 * A PDF or text file brings the notice's wording to the New notice form
 * (testing, 2026-12-11).
 */
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";

import { NoticeImportForm } from "@/features/notices/components/notice-import";
import { render, screen, waitFor } from "@/test/render";
import { API, server } from "@/test/server";

vi.mock("@/providers", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const PROJECT = "12121212-1212-4212-8212-121212121212";
const pdf = () => new File(["%PDF-1.4 ..."], "notice.pdf", { type: "application/pdf" });

describe("NoticeImportForm with a PDF", () => {
  it("reads the text and hands it to the composing form", async () => {
    server.use(
      http.post(`${API}/projects/${PROJECT}/notices/import/text`, () =>
        HttpResponse.json({
          rendered_text: "Notice of collection.",
          kind: "pdf",
          pages: 1,
          characters: 21,
          warnings: [],
        }),
      ),
    );
    const onPlainText = vi.fn();
    const { user, container } = render(
      <NoticeImportForm projectUuid={PROJECT} onDone={vi.fn()} onPlainText={onPlainText} />,
    );
    await user.upload(
      container.querySelector("input[type=file]") as HTMLInputElement,
      pdf(),
    );
    expect(screen.queryByRole("button", { name: /Check the document/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /Read the text/ }));
    await waitFor(() =>
      expect(onPlainText).toHaveBeenCalledWith(
        expect.objectContaining({ rendered_text: "Notice of collection." }),
      ),
    );
  });

  it("sends a non-DPO to the Privacy Office instead", async () => {
    const { user, container } = render(
      <NoticeImportForm projectUuid={PROJECT} onDone={vi.fn()} />,
    );
    await user.upload(
      container.querySelector("input[type=file]") as HTMLInputElement,
      pdf(),
    );
    expect(screen.queryByRole("button", { name: /Read the text/ })).toBeNull();
    expect(screen.getByText(/Send it to your DPO/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create the notice/ })).toBeDisabled();
  });
});
