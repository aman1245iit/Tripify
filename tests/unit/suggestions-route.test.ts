import { beforeEach, describe, expect, it, vi } from "vitest";

// API tests for POST /api/v1/trips/[tripId]/suggestions (proposal M5): auth, quota, output
// validation, and that nothing is saved. Supabase, the trip lookup and Gemini are mocked.
const m = vi.hoisted(() => ({
  access: null as unknown,
  aiOn: true,
  rpc: vi.fn(),
  generateJson: vi.fn(),
}));

vi.mock("@/server/trips", () => ({ getTripAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  // Only rpc exists: any table read or write would throw and fail the test.
  createClient: async () => ({ rpc: m.rpc }),
}));
vi.mock("@/server/itinerary", () => ({
  getItinerary: async () => ({
    stops: [
      { id: "s1", name: "Delhi", arrival_at: null },
      { id: "s2", name: "Jaipur", arrival_at: "2026-03-04T10:00:00Z" },
    ],
    legAfter: { s1: { mode: "train" } },
  }),
}));
vi.mock("@/server/gemini", () => {
  class AiError extends Error {
    constructor(
      readonly kind: string,
      message: string,
    ) {
      super(message);
    }
  }
  return {
    AiError,
    aiEnabled: () => m.aiOn,
    generateJson: m.generateJson,
  };
});

const { POST } = await import("@/app/api/v1/trips/[tripId]/suggestions/route");
const { AiError } = await import("@/server/gemini");

const USER = "00000000-0000-4000-a000-00000000000a";
const TRIP = "11111111-1111-4111-a111-111111111111";
const member = {
  userId: USER,
  isActiveMember: true,
  trip: {
    id: TRIP,
    origin: "Delhi",
    destination: "Udaipur",
    start_date: "2026-03-01",
    end_date: "2026-03-08",
  },
};

const call = async () => {
  const res = await POST(new Request("http://x", { method: "POST" }), {
    params: Promise.resolve({ tripId: TRIP }),
  } as never);
  return { status: res.status, body: await res.json() };
};

beforeEach(() => {
  m.access = member;
  m.aiOn = true;
  m.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  m.generateJson.mockReset().mockResolvedValue({ suggestions: [], draft: [] });
});

describe("suggestions API: auth and membership", () => {
  it("returns 404 when signed out or not allowed to see the trip, and uses no quota", async () => {
    m.access = null;
    const r = await call();
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("not_found");
    expect(m.rpc).not.toHaveBeenCalled();
    expect(m.generateJson).not.toHaveBeenCalled();
  });

  it("returns 409 for a former member, and uses no quota", async () => {
    m.access = { ...member, isActiveMember: false };
    const r = await call();
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("not_member");
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("returns 503 when AI is not configured, and uses no quota", async () => {
    m.aiOn = false;
    expect((await call()).status).toBe(503);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

describe("suggestions API: daily quota", () => {
  it("counts one trip_suggestions use per request", async () => {
    await call();
    expect(m.rpc).toHaveBeenCalledExactlyOnceWith("consume_ai_quota", {
      p_kind: "trip_suggestions",
    });
  });

  it("returns 429 and skips the AI once the limit is reached", async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    const r = await call();
    expect(r.status).toBe(429);
    expect(r.body.error.code).toBe("ai_limit");
    expect(m.generateJson).not.toHaveBeenCalled();
  });

  it("fails safely when the quota check errors, and skips the AI", async () => {
    m.rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: "boom" },
    });
    const r = await call();
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(r.body)).not.toContain("boom");
    expect(m.generateJson).not.toHaveBeenCalled();
  });
});

describe("suggestions API: output validation and privacy", () => {
  it("sends only places and dates, never the user id", async () => {
    await call();
    const sent = JSON.stringify(m.generateJson.mock.calls[0][0]);
    expect(sent).toContain("Delhi");
    expect(sent).toContain("2026-03-04");
    expect(sent).not.toContain(USER);
  });

  it("drops bad optional fields, unknown fields and stops already planned", async () => {
    m.generateJson.mockResolvedValue({
      suggestions: [
        { title: "Go early", detail: "Forts get busy by noon.", x: "<b>" },
      ],
      draft: [
        { name: "jaipur", why: "already planned" },
        { name: "Pushkar", why: "Lake town", estimate: "x".repeat(200) },
      ],
      total_cost: 12345,
    });
    const r = await call();
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      suggestions: [{ title: "Go early", detail: "Forts get busy by noon." }],
      draft: [{ name: "Pushkar", why: "Lake town" }],
    });
  });

  it("drops only the invalid items, not the whole list", async () => {
    m.generateJson.mockResolvedValue({
      suggestions: [
        { title: "Go early", detail: "Forts get busy by noon." },
        { title: "", detail: "no title" },
      ],
      draft: [{ name: "Pushkar" }, { name: 42 }, "<script>"],
    });
    expect((await call()).body).toEqual({
      suggestions: [{ title: "Go early", detail: "Forts get busy by noon." }],
      draft: [{ name: "Pushkar" }],
    });
  });

  it("treats a missing or non-object answer as no suggestions", async () => {
    m.generateJson.mockResolvedValue(null);
    const r = await call();
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ suggestions: [], draft: [] });
  });

  it("maps provider errors to safe messages", async () => {
    m.generateJson.mockRejectedValue(new AiError("busy", "Busy, try later."));
    expect((await call()).status).toBe(429);
    m.generateJson.mockRejectedValue(new Error("secret stack"));
    const r = await call();
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.body)).not.toContain("secret stack");
  });

  it("saves nothing: the only database call is the quota check", async () => {
    m.generateJson.mockResolvedValue({ draft: [{ name: "Pushkar" }] });
    expect((await call()).status).toBe(200);
    expect(m.rpc).toHaveBeenCalledTimes(1);
  });
});
