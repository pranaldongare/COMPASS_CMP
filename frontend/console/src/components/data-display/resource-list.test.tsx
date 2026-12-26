/**
 * The four states every list screen has to distinguish.
 *
 * Fifteen list pages share this component, so a mistake here is a mistake
 * fifteen times, and the one that matters most is the third test below: a table
 * that renders empty while loading reads as "no results", and sends somebody
 * looking for a bug in the data when the request simply had not finished.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import { ResourceList, useCursorStack } from "@/components/data-display/resource-list";
import { apiGet } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { render, renderHook, screen, act } from "@/test/render";
import { makeNoticeRow, makePage } from "@/test/fixtures";
import { API, HttpResponse, errorResponse, http, server } from "@/test/server";

vi.mock("next/navigation", () => ({
  // The stack lives in the URL (UX-5); the mock reads it as Next would.
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => window.location.pathname,
}));

vi.mock("@/providers", () => ({ useAuth: () => ({ me: null }) }));

beforeEach(() => {
  window.history.replaceState(null, "", "/notices");
});

type Row = ReturnType<typeof makeNoticeRow>;

const columns = ["Code", "Status"];
const row = (n: Row) => (
  <>
    <td>{n.notice_code}</td>
    <td>{n.status}</td>
  </>
);

function renderList(
  query: Partial<{
    data: ReturnType<typeof makePage<Row>>;
    isLoading: boolean;
    isFetching: boolean;
    error: ApiError | null;
  }>,
) {
  function Harness() {
    const stack = useCursorStack();
    return (
      <ResourceList
        query={{ isLoading: false, isFetching: false, error: null, ...query }}
        columns={columns}
        row={row}
        caption="Notices"
        empty={{ title: "No notices yet", description: "Create one to get started." }}
        stack={stack}
        keyOf={(n) => n.notice_uuid}
      />
    );
  }
  return render(<Harness />);
}

describe("ResourceList", () => {
  it("renders a row per item", () => {
    renderList({
      data: makePage([
        makeNoticeRow({ notice_code: "NOT-0001" }),
        makeNoticeRow({ notice_uuid: "aaa", notice_code: "NOT-0002" }),
      ]),
    });

    expect(screen.getByText("NOT-0001")).toBeInTheDocument();
    expect(screen.getByText("NOT-0002")).toBeInTheDocument();
  });

  it("shows the empty state when the list is genuinely empty", () => {
    renderList({ data: makePage([]) });

    expect(screen.getByText("No notices yet")).toBeInTheDocument();
  });

  it("does not show the empty state while loading", () => {
    // The bug this guards: an empty table during a pending request is
    // indistinguishable from "there is nothing here", and the second reading is
    // the one people act on.
    renderList({ isLoading: true, data: undefined });

    expect(screen.queryByText("No notices yet")).not.toBeInTheDocument();
  });

  it("explains a 403 as access, not an outage, with a way back", () => {
    // A person looking at a forbidden list needs to know it is a permission
    // boundary and not an outage, and what to do next. It used to lead with
    // the attempt being recorded, which is true and helps nobody act (UX
    // review 2026-10-05).
    renderList({
      error: new ApiError(403, {
        code: "forbidden",
        message: "Not permitted",
        request_id: "req_1",
      }),
    });

    expect(screen.getByText(/you can't open this list/i)).toBeInTheDocument();
    expect(screen.getByText(/ask your administrator/i)).toBeInTheDocument();
    expect(screen.queryByText("No notices yet")).not.toBeInTheDocument();
  });
});

describe("a page that fails past the first", () => {
  it("says what the API said and offers a way back to the first page", async () => {
    server.use(
      http.get(`${API}/notices`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        if (cursor === "stale") {
          return errorResponse("bad_cursor", "That page of results no longer exists.", 400);
        }
        return HttpResponse.json(
          makePage([makeNoticeRow({ notice_code: "NOT-0001" })], { nextCursor: "stale" }),
        );
      }),
    );

    function Harness() {
      const stack = useCursorStack();
      const query = useQuery<ReturnType<typeof makePage<Row>>, ApiError>({
        queryKey: ["notices", stack.cursor ?? ""],
        queryFn: () => apiGet(`/notices${stack.cursor ? `?cursor=${stack.cursor}` : ""}`),
      });
      return (
        <ResourceList
          query={{ ...query, error: query.error ?? null }}
          columns={columns}
          row={row}
          caption="Notices"
          empty={{ title: "No notices yet" }}
          stack={stack}
          keyOf={(n) => n.notice_uuid}
        />
      );
    }
    const { user } = render(<Harness />);

    expect(await screen.findByText("NOT-0001")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /next/i }));

    expect(await screen.findByText(/no longer exists/i)).toBeInTheDocument();
    expect(screen.getByText(/bad_cursor/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to first page" }));

    expect(await screen.findByText("NOT-0001")).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });
});

describe("useCursorStack", () => {
  it("resets to the first page when a filter changes", () => {
    // A cursor describes a position in one particular result set. Carrying it
    // across a filter change asks the server for a page of a set that no longer
    // exists, and the answer is either wrong rows or an error.
    const { result } = renderHook(() => useCursorStack());

    act(() => result.current.next("cursor-page-2"));
    expect(result.current.cursor).toBe("cursor-page-2");

    act(() => result.current.reset());
    expect(result.current.cursor).toBeUndefined();
  });

  it("goes back one page at a time, not to the start", () => {
    const { result } = renderHook(() => useCursorStack());

    act(() => result.current.next("page-2"));
    act(() => result.current.next("page-3"));
    act(() => result.current.back());

    expect(result.current.cursor).toBe("page-2");
  });
});
