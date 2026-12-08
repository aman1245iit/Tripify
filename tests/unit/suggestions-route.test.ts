import { beforeEach, describe, expect, it, vi } from "vitest";

// API tests for POST /api/v1/trips/[tripId]/suggestions (proposal M5): auth, quota, output
// validation, and that nothing is saved. Supabase, the trip lookup and Gemini are mocked.
const m = vi.hoisted(() => ({
  access: null as unknown,
  aiOn: true,
  rpc: vi.fn(),
  generateJson: vi.fn(),
}));

vi.mock("@/server/trips", () => ({
  getTripAccess: async () => m.access,
  // Two people on the trip now, one who left: the AI should hear "2 travellers" and no names.
  listMemberPeriods: async () => [
    { user_id: "a", display_name: "Neha Sharma", left_at: null },
    { user_id: "b", display_name: "Ravi Kumar", left_at: null },
    {
      user_id: "c",
      display_name: "Old Friend",
      left_at: "2026-03-02T00:00:00Z",
    },
  ],
}));
// Paid: food 3,000 + stay 9,000; planned 2,000; one cancelled (ignored). Totals only reach the AI.
vi.mock("@/server/expenses", () => ({
  listExpenses: async () => [
    {
      category: "stay",
      base_amount: 900000,
      status: "actual",
      cancelled_at: null,
    },
    {
      category: "food",
      base_amount: 300000,
      status: "actual",
      cancelled_at: null,
    },
    {
      category: "food",
      base_amount: 200000,
      status: "planned",
      cancelled_at: null,
    },
    {
      category: "shopping",
      base_amount: 50000,
      status: "actual",
      cancelled_at: "2026-03-02T00:00:00Z",
    },
  ],
}));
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
    base_currency: "INR",
  },
};

const call = async (body?: object) => {
  const init: RequestInit = { method: "POST" };
  if (body) init.body = JSON.stringify(body);
  const res = await POST(new Request("http://x", init), {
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
  it("sends only places, dates, a head count and totals, never the user id", async () => {
    await call();
    const sent = JSON.stringify(m.generateJson.mock.calls[0][0]);
    expect(sent).toContain("Delhi");
    expect(sent).toContain("2026-03-04");
    expect(sent).not.toContain(USER);
  });

  it("tells the AI the group size and where today falls in the trip, without names", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-03T12:00:00Z"));
    try {
      await call();
    } finally {
      vi.useRealTimers();
    }
    const sent = JSON.stringify(m.generateJson.mock.calls[0][0]);
    expect(sent).toContain("Group: 2 travellers.");
    expect(sent).toContain(
      "Today is 2026-03-03: the trip is under way, day 3 of 8.",
    );
    for (const name of ["Neha", "Ravi", "Old Friend"])
      expect(sent).not.toContain(name);
  });

  it("tells the AI spending totals only: no per-person amounts or names", async () => {
    await call();
    const sent = JSON.stringify(m.generateJson.mock.calls[0][0]);
    expect(sent).toContain(
      "Paid so far: ₹12,000.00 (Stay ₹9,000.00, Food ₹3,000.00)",
    );
    expect(sent).toContain("about ₹6,000.00 per traveller");
    expect(sent).toContain("Planned, not yet paid: ₹2,000.00");
    expect(sent).not.toContain("Shopping"); // cancelled
  });

  it("passes a follow-up question and the ideas already shown", async () => {
    await call({
      question: "Cheaper stays in Jaipur?",
      previous: ["Go early"],
    });
    const sent = JSON.stringify(m.generateJson.mock.calls[0][0]);
    expect(sent).toContain(
      'The traveller now asks: \\"\\"\\"Cheaper stays in Jaipur?',
    );
    expect(sent).toContain("Ideas already shown, don't repeat them: Go early.");
  });

  it("remembers earlier questions in the conversation", async () => {
    await call({
      question: "Cheaper ones?",
      history: ["Hotels in Jaipur?", "Near the fort?"],
    });
    const sent = JSON.stringify(m.generateJson.mock.calls[0][0]);
    expect(sent).toContain("Earlier in this conversation the traveller asked:");
    expect(sent).toContain("Hotels in Jaipur?");
    expect(sent).toContain("Near the fort?");
    expect(sent).toContain("The traveller now asks:");
  });

  it("uses the visitor's own date, but not one far from the real date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-03T20:00:00Z")); // already 4 March in India
    try {
      await call({ today: "2026-03-04" });
      await call({ today: "2030-01-01" });
    } finally {
      vi.useRealTimers();
    }
    const [first, second] = m.generateJson.mock.calls.map((c) =>
      JSON.stringify(c[0]),
    );
    expect(first).toContain(
      "Today is 2026-03-04: the trip is under way, day 4 of 8.",
    );
    expect(second).toContain(
      "Today is 2026-03-03: the trip is under way, day 3 of 8.",
    );
  });

  it("rejects a bad request with 422 before using any quota", async () => {
    for (const body of [
      { question: "x".repeat(301) },
      { question: "   " },
      { today: "not-a-date" },
      { previous: Array(13).fill("idea") },
      { role: "admin" },
      { question: "q", history: ["a", "b", "c", "d"] },
    ]) {
      const r = await call(body);
      expect(r.status).toBe(422);
      expect(r.body.error.code).toBe("validation_failed");
    }
    expect(m.rpc).not.toHaveBeenCalled();
    expect(m.generateJson).not.toHaveBeenCalled();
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
