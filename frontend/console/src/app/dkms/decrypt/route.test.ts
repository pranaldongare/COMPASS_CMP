/**
 * The decryption route opens ciphertext only for a browser the API knows
 * (platform review, 2026-12-17): a cookie that is merely present is not a
 * session.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];

function stubFetch(apiAnswer: number) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      if (url.endsWith("/bulk_decrypt")) {
        return new Response(JSON.stringify({ data: [{ NAME: "Asha" }] }), { status: 200 });
      }
      return new Response(null, { status: apiAnswer });
    }),
  );
}

function post(cookie: string | null) {
  return new NextRequest("http://portal.test/dkms/decrypt", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify({ data: [{ NAME: "SE::abc" }], key: { NAME: "NAME" } }),
  });
}

async function load() {
  vi.resetModules();
  process.env.DKMS_URL = "http://dkms.test:32688";
  process.env.API_ORIGIN = "http://api.test:8000";
  return import("./route");
}

describe("POST /dkms/decrypt", () => {
  beforeEach(() => {
    calls.length = 0;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses a request with no cookie, without asking anyone", async () => {
    stubFetch(200);
    const { POST } = await load();
    const res = await POST(post(null));
    expect(res.status).toBe(401);
    expect(calls).toEqual([]);
  });

  it("refuses a session cookie the API does not recognise", async () => {
    stubFetch(401);
    const { POST } = await load();
    const res = await POST(post("cmp_session=made-up"));
    expect(res.status).toBe(401);
    expect(calls).toEqual(["http://api.test:8000/auth/me"]);
  });

  it("opens the values for a session the API recognises", async () => {
    stubFetch(200);
    const { POST } = await load();
    const res = await POST(post("cmp_session=real"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: [{ NAME: "Asha" }] });
    expect(calls).toEqual([
      "http://api.test:8000/auth/me",
      "http://dkms.test:32688/bulk_decrypt",
    ]);
  });

  it("asks about an outside holder's ticket by its own route", async () => {
    stubFetch(401);
    const { POST } = await load();
    const res = await POST(post("cmp_ticket=made-up"));
    expect(res.status).toBe(401);
    expect(calls).toEqual(["http://api.test:8000/holder-tickets/session"]);
  });
});
