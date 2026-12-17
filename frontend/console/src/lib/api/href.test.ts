/**
 * Download links follow the client's base (review 2026-12): a link built from
 * `config.apiUrl` skipped the loopback fallback, so a page opened by IP linked
 * to the viewer's own localhost while every request through `http` worked.
 */
import { describe, expect, it } from "vitest";

import { apiHref, http } from "@/lib/api/client";

describe("a download link", () => {
  it("is built on the client's own base, fallback included", () => {
    const configured = http.defaults.baseURL;
    try {
      // What reachableApiBase hands the client when a localhost API URL meets
      // a page opened by IP: links must follow it, not the raw config.
      http.defaults.baseURL = "/api";
      expect(apiHref("/breaches/b1/attachments/a1")).toBe("/api/breaches/b1/attachments/a1");
      http.defaults.baseURL = "https://api.example.org/";
      expect(apiHref("tickets/t1/messages/m1/evidence")).toBe(
        "https://api.example.org/tickets/t1/messages/m1/evidence",
      );
    } finally {
      http.defaults.baseURL = configured;
    }
  });
});
