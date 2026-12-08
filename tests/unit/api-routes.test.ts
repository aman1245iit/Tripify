import { beforeEach, describe, expect, it, vi } from "vitest";

// API tests for the protected /api/v1 write endpoints (docs/TESTING.md "API tests"): each one
// refuses a bad id (404) and a signed-out caller (401) before touching data, validates its body
// (422), calls exactly one database function with the expected arguments, and maps database
// errors to safe responses. Supabase is mocked; permissions themselves are tested in pgTAP.
const m = vi.hoisted(() => ({
  userId: "user-1" as string | null,
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: m.userId ? { claims: { sub: m.userId } } : null,
      }),
    },
    rpc: m.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.maybeSingle }) }),
    }),
  }),
}));

const ID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const CODE = "abcdefghijklmnop1234";
const TRIP = {
  name: "Rajasthan",
  origin: "Delhi",
  destination: "Udaipur",
  start_date: "2026-03-01",
  end_date: "2026-03-06",
  base_currency: "INR",
};

// Each handler takes its own typed RouteContext; the tests pass plain params.
type Handler = (req: Request, ctx: never) => Promise<Response>;
type Case = {
  name: string;
  handler: Handler;
  params?: Record<string, string>;
  /** Params that fail the id check (404 before anything else). */
  badParams?: Record<string, string>;
  body?: unknown;
  /** A body the endpoint must refuse with 422. */
  badBody?: unknown;
  rpc: string;
  args: Record<string, unknown>;
  result?: unknown;
  status: number;
  json?: unknown;
};

const tripsRoute = await import("../../app/api/v1/trips/route");
const tripRoute = await import("../../app/api/v1/trips/[tripId]/route");
const statusRoute =
  await import("../../app/api/v1/trips/[tripId]/status/route");
const leaveRoute = await import("../../app/api/v1/trips/[tripId]/leave/route");
const invitationRoute =
  await import("../../app/api/v1/trips/[tripId]/invitation/route");
const regenerateRoute =
  await import("../../app/api/v1/trips/[tripId]/invitation/regenerate/route");
const joinRoute =
  await import("../../app/api/v1/invitations/[code]/join/route");
const membershipRoute =
  await import("../../app/api/v1/memberships/[membershipId]/route");
const undoRoute =
  await import("../../app/api/v1/transfers/[transferId]/undo/route");
const readRoute = await import("../../app/api/v1/notifications/read/route");
const expenseActionRoute =
  await import("../../app/api/v1/expenses/[expenseId]/[action]/route");
const itineraryRoute =
  await import("../../app/api/v1/trips/[tripId]/itinerary/route");
const transfersRoute =
  await import("../../app/api/v1/trips/[tripId]/transfers/route");

const TRANSFER_CASE: Case = {
  name: "POST /trips/{id}/transfers",
  handler: transfersRoute.POST,
  params: { tripId: ID },
  badParams: { tripId: "x" },
  body: { request_id: ID, from_user: ID, to_user: OTHER, amount: "500.50" },
  badBody: { request_id: ID, from_user: ID, to_user: ID, amount: "5" },
  rpc: "record_transfer",
  // Money is converted to integer minor units on the server: 500.50 INR = 50050 paise.
  args: { p_trip_id: ID, p_from: ID, p_to: OTHER, p_amount: 50050 },
  result: OTHER,
  status: 201,
  json: { id: OTHER },
};

const CASES: Case[] = [
  {
    name: "POST /trips",
    handler: tripsRoute.POST,
    body: TRIP,
    badBody: { ...TRIP, end_date: "2026-02-01" },
    rpc: "create_trip",
    args: {
      p_name: "Rajasthan",
      p_origin: "Delhi",
      p_destination: "Udaipur",
      p_start_date: "2026-03-01",
      p_end_date: "2026-03-06",
      p_base_currency: "INR",
    },
    result: ID,
    status: 201,
    json: { id: ID },
  },
  {
    name: "PATCH /trips/{id}",
    handler: tripRoute.PATCH,
    params: { tripId: ID },
    badParams: { tripId: "not-a-uuid" },
    body: TRIP,
    badBody: { ...TRIP, base_currency: "XXX1" },
    rpc: "update_trip",
    args: { p_trip_id: ID, p_name: "Rajasthan", p_base_currency: "INR" },
    status: 204,
  },
  {
    name: "POST /trips/{id}/status (close)",
    handler: statusRoute.POST,
    params: { tripId: ID },
    badParams: { tripId: "1" },
    body: { status: "closed" },
    badBody: { status: "deleted" },
    rpc: "close_trip",
    args: { p_trip_id: ID },
    status: 204,
  },
  {
    name: "POST /trips/{id}/status (reopen)",
    handler: statusRoute.POST,
    params: { tripId: ID },
    body: { status: "active" },
    rpc: "reopen_trip",
    args: { p_trip_id: ID },
    status: 204,
  },
  {
    name: "POST /trips/{id}/leave",
    handler: leaveRoute.POST,
    params: { tripId: ID },
    badParams: { tripId: "../x" },
    rpc: "leave_trip",
    args: { p_trip_id: ID },
    status: 204,
  },
  {
    name: "POST /trips/{id}/invitation",
    handler: invitationRoute.POST,
    params: { tripId: ID },
    badParams: { tripId: "x" },
    rpc: "get_or_create_invitation",
    args: { p_trip_id: ID },
    result: CODE,
    status: 200,
    json: { code: CODE },
  },
  {
    name: "POST /trips/{id}/invitation/regenerate",
    handler: regenerateRoute.POST,
    params: { tripId: ID },
    badParams: { tripId: "x" },
    rpc: "regenerate_invitation",
    args: { p_trip_id: ID },
    result: CODE,
    status: 200,
    json: { code: CODE },
  },
  {
    name: "POST /invitations/{code}/join",
    handler: joinRoute.POST,
    params: { code: CODE },
    badParams: { code: "short" },
    rpc: "join_trip",
    args: { p_code: CODE },
    result: ID,
    status: 200,
    json: { tripId: ID },
  },
  {
    name: "PATCH /memberships/{id}",
    handler: membershipRoute.PATCH,
    params: { membershipId: ID },
    badParams: { membershipId: "x" },
    body: { joined_at: "2026-03-04T00:00:00Z", left_at: null },
    badBody: {
      joined_at: "2026-03-04T00:00:00Z",
      left_at: "2026-03-01T00:00:00Z",
    },
    rpc: "edit_membership_times",
    args: {
      p_membership_id: ID,
      p_joined_at: "2026-03-04T00:00:00Z",
      p_left_at: null,
    },
    status: 204,
  },
  {
    name: "POST /transfers/{id}/undo",
    handler: undoRoute.POST,
    params: { transferId: ID },
    badParams: { transferId: "x" },
    rpc: "undo_transfer",
    args: { p_transfer_id: ID },
    status: 204,
  },
  {
    name: "POST /notifications/read",
    handler: readRoute.POST,
    body: { ids: [ID] },
    badBody: { ids: ["not-a-uuid"] },
    rpc: "mark_notifications_read",
    args: { p_ids: [ID] },
    status: 204,
  },
  {
    name: "POST /expenses/{id}/cancel",
    handler: expenseActionRoute.POST,
    params: { expenseId: ID, action: "cancel" },
    badParams: { expenseId: ID, action: "constructor" },
    body: { version: 3 },
    badBody: { version: 0 },
    rpc: "cancel_expense",
    args: { p_expense_id: ID, p_version: 3 },
    result: 4,
    status: 200,
    json: { version: 4 },
  },
  {
    name: "POST /expenses/{id}/restore",
    handler: expenseActionRoute.POST,
    params: { expenseId: ID, action: "restore" },
    badParams: { expenseId: "x", action: "restore" },
    body: { version: 4 },
    rpc: "restore_expense",
    args: { p_expense_id: ID, p_version: 4 },
    result: 5,
    status: 200,
    json: { version: 5 },
  },
  {
    name: "POST /trips/{id}/itinerary (move)",
    handler: itineraryRoute.POST,
    params: { tripId: ID },
    badParams: { tripId: "x" },
    body: { op: "move", version: 2, stop_id: OTHER, position: 1 },
    badBody: { op: "teleport", version: 2, stop_id: OTHER },
    rpc: "move_stop",
    args: { p_stop_id: OTHER, p_version: 2, p_position: 1 },
    result: 3,
    status: 200,
    json: { version: 3 },
  },
  {
    name: "POST /trips/{id}/itinerary (remove)",
    handler: itineraryRoute.POST,
    params: { tripId: ID },
    body: { op: "remove", version: 2, stop_id: OTHER },
    rpc: "remove_stop",
    args: { p_stop_id: OTHER, p_version: 2 },
    result: 3,
    status: 200,
    json: { version: 3 },
  },
  TRANSFER_CASE,
];

const call = async (c: Case, params = c.params, body = c.body) =>
  c.handler(
    new Request("https://tripify.test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params ?? {}) } as never,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.userId = "user-1";
  m.maybeSingle.mockResolvedValue({ data: { base_currency: "INR" } });
});

describe.each(CASES)("$name", (c) => {
  it("calls its database function once and returns the result", async () => {
    m.rpc.mockResolvedValue({ data: c.result ?? null, error: null });
    const res = await call(c);
    expect(res.status).toBe(c.status);
    if (c.json !== undefined) expect(await res.json()).toEqual(c.json);
    expect(m.rpc).toHaveBeenCalledTimes(1);
    expect(m.rpc).toHaveBeenCalledWith(c.rpc, expect.objectContaining(c.args));
  });

  it("refuses a signed-out caller with 401 and touches nothing", async () => {
    m.userId = null;
    const res = await call(c);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthenticated");
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("maps a database permission error to a safe 403", async () => {
    m.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "forbidden" },
    });
    const res = await call(c);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: { code: "forbidden", message: "Only a trip Admin can do that." },
    });
  });
});

describe.each(CASES.filter((c) => c.badParams))("$name", (c) => {
  it("answers 404 for a malformed id, before auth", async () => {
    m.userId = null;
    const res = await call(c, c.badParams);
    expect(res.status).toBe(404);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

describe.each(CASES.filter((c) => c.badBody !== undefined))("$name", (c) => {
  it("rejects an invalid body with 422", async () => {
    const res = await call(c, c.params, c.badBody);
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("validation_failed");
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

describe("POST /trips/{id}/transfers amounts", () => {
  const transfers = TRANSFER_CASE;
  it.each(["0", "0.00"])("refuses a zero amount (%s)", async (amount) => {
    const res = await call(transfers, transfers.params, {
      ...(transfers.body as object),
      amount,
    });
    expect(res.status).toBe(422);
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("refuses more decimals than the currency has", async () => {
    m.maybeSingle.mockResolvedValue({ data: { base_currency: "JPY" } });
    const res = await call(transfers);
    expect(res.status).toBe(422);
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("answers 404 when the trip isn't visible to the caller", async () => {
    m.maybeSingle.mockResolvedValue({ data: null });
    const res = await call(transfers);
    expect(res.status).toBe(404);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
