import { beforeEach, describe, expect, it, vi } from "vitest";

// lib/api.ts: body parsing limits and the mapping from database errors to safe responses.
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
const { MAX_JSON_BYTES, dbError, readJson } = await import("@/lib/api");

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://tripify.test/api", { method: "POST", body, headers });

describe("readJson", () => {
  it("parses a small JSON body", async () => {
    expect(await readJson(post('{"a":1}'))).toEqual({ a: 1 });
  });

  it.each([
    ["an empty body", ""],
    ["invalid JSON", "{nope"],
    ["a body over the limit", JSON.stringify("x".repeat(MAX_JSON_BYTES))],
  ])("returns undefined for %s", async (_label, body) => {
    expect(await readJson(post(body))).toBeUndefined();
  });

  it("refuses a declared length over the limit without reading the body", async () => {
    const req = post("{}", { "content-length": String(MAX_JSON_BYTES + 1) });
    const text = vi.spyOn(req, "text");
    expect(await readJson(req)).toBeUndefined();
    expect(text).not.toHaveBeenCalled();
  });
});

describe("dbError", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("maps a known database code to its status and user-facing text", async () => {
    const res = dbError({ code: "P0001", message: "version_conflict" });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("version_conflict");
  });

  it.each(["23514", "23502", "22001", "22P02", "22007"])(
    "treats Postgres input error %s as 422",
    async (code) => {
      const res = dbError({ code, message: "raw detail from postgres" });
      expect(res.status).toBe(422);
      const body = await res.json();
      expect(body.error.code).toBe("validation_failed");
      expect(JSON.stringify(body)).not.toContain("raw detail");
    },
  );

  it.each(["constructor", "toString", "__proto__", "boom"])(
    "answers 500 for an unknown message (%s) without leaking it",
    async (message) => {
      const res = dbError({ code: "XX000", message });
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({
        error: {
          code: "internal",
          message: "Something went wrong. Please try again.",
        },
      });
      expect(console.error).toHaveBeenCalledWith("database call failed", {
        code: "XX000",
      });
    },
  );
});
