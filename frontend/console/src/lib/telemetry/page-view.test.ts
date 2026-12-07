import { describe, expect, it } from "vitest";

import { classify, pageView, referrerCategory, routePattern } from "./page-view";

const EDGE =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

function request(path: string, headers: Record<string, string>) {
  const h = new Headers(headers);
  return { headers: h, nextUrl: { pathname: path, host: "privacy.example.in" } };
}

describe("routePattern", () => {
  it("never keeps a token, an id or a typed value", () => {
    expect(routePattern("/c/AbC123-secret_tok")).toBe("/c/[token]");
    expect(routePattern("/ticket/xyz/done")).toBe("/ticket/[token]/done");
    expect(routePattern("/breach-notice/t0k")).toBe("/breach-notice/[token]");
    expect(routePattern("/rights/nominations/t0k")).toBe("/rights/nominations/[token]");
    expect(routePattern("/requests/3f2a9c1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b")).toBe(
      "/requests/[uuid]",
    );
    expect(routePattern("/training/42")).toBe("/training/[id]");
    expect(routePattern("/search/Asha%20Rao")).toBe("/search/[x]");
    expect(routePattern("/")).toBe("/");
    expect(routePattern("/a/b/c/d/e/f/g/h")).toBe("/a/b/c/d/e/f");
  });
});

describe("referrerCategory", () => {
  it("keeps only the kind of source", () => {
    expect(referrerCategory(null, "privacy.example.in")).toBe("direct");
    expect(referrerCategory("https://privacy.example.in/c/tok", "privacy.example.in")).toBe(
      "internal",
    );
    expect(
      referrerCategory("https://www.google.com/search?q=x", "privacy.example.in"),
    ).toBe("search");
    expect(referrerCategory("https://mail.example.com/x", "privacy.example.in")).toBe(
      "other",
    );
    expect(referrerCategory("not a url", "privacy.example.in")).toBe("other");
  });
});

describe("classify", () => {
  it("uses the fixed families", () => {
    expect(classify(EDGE)).toEqual({ browser: "edge", os: "windows", device: "desktop" });
    expect(classify(IPHONE)).toEqual({ browser: "safari", os: "ios", device: "mobile" });
    expect(classify("curl/8.5.0").device).toBe("bot");
    expect(classify(null).device).toBe("bot");
  });
});

describe("pageView", () => {
  it("is written for a page load and holds nothing identifying", () => {
    const line = pageView(
      request("/c/s3cr3t", {
        "sec-fetch-dest": "document",
        "user-agent": EDGE,
        referer: "https://privacy.example.in/c/s3cr3t?x=1",
      }),
      "portal",
      false,
      "served",
    );
    expect(line).toEqual({
      event: "page.view",
      app: "portal",
      route: "/c/[token]",
      referrer: "internal",
      browser: "edge",
      os: "windows",
      device: "desktop",
      signed_in: false,
      outcome: "served",
    });
    expect(JSON.stringify(line)).not.toMatch(/s3cr3t|Edg\/131/);
  });

  it("is not written for a fetch or a prefetch", () => {
    expect(
      pageView(request("/x", { "sec-fetch-dest": "empty" }), "portal", true, "served"),
    ).toBe(null);
    expect(
      pageView(
        request("/x", {
          "sec-fetch-dest": "document",
          "sec-purpose": "prefetch;prerender",
        }),
        "portal",
        true,
        "served",
      ),
    ).toBe(null);
  });
});
