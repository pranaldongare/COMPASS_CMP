/**
 * The page's content security policy lets the browser reach an API on its
 * own origin when one is configured (platform review, 2026-12-17).
 */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

async function policyFor(apiUrl: string | undefined): Promise<string> {
  vi.resetModules();
  if (apiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = apiUrl;
  const { proxy } = await import("./proxy");
  const response = proxy(
    new NextRequest("http://app.test/sign-in", {
      headers: { cookie: "cmp_session=x" },
    }),
  );
  return response.headers.get("content-security-policy") ?? "";
}

function connectSrc(policy: string): string {
  return policy.split(";").find((d) => d.trim().startsWith("connect-src")) ?? "";
}

describe("connect-src", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it("is same-origin when the API is under /api", async () => {
    expect(connectSrc(await policyFor("/api"))).not.toMatch(/https?:/);
  });

  it("names an absolute API's origin", async () => {
    expect(connectSrc(await policyFor("https://api.example.org/v1"))).toContain(
      "https://api.example.org",
    );
  });
});
