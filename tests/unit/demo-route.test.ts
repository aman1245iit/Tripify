import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// POST /auth/demo (DECISIONS "Demo trip", "Join as guest"): same-origin only, guest sign-in,
// demo trip or invite destination, guest naming. Supabase is mocked.
const m = vi.hoisted(() => ({
  claims: null as null | { sub: string; is_anonymous?: boolean },
  signIn: vi.fn(),
  rpc: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({ data: m.claims ? { claims: m.claims } : null }),
      signInAnonymously: m.signIn,
    },
    rpc: m.rpc,
    from: () => ({ update: m.update }),
  }),
}));

const { POST } = await import("../../app/auth/demo/route");

const ORIGIN = "https://tripify.test";
const INVITE = "/join/abcdefghijklmnop1234";
const post = (next?: string, origin: string | null = ORIGIN) =>
  POST(
    new NextRequest(`${ORIGIN}/auth/demo`, {
      method: "POST",
      headers: origin ? { origin } : {},
      body: next === undefined ? undefined : new URLSearchParams({ next }),
    }),
  );
const location = (res: Response) =>
  res.headers.get("location")?.replace(ORIGIN, "");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.claims = null;
  m.signIn.mockResolvedValue({
    data: { user: { id: "abcd1234-0000" } },
    error: null,
  });
  m.rpc.mockResolvedValue({ data: "trip-1", error: null });
  m.update.mockReturnValue({ eq: m.eq });
  m.eq.mockResolvedValue({ error: null });
});

describe("POST /auth/demo", () => {
  it("refuses other sites and requests without an origin", async () => {
    expect((await post(undefined, "https://evil.example")).status).toBe(403);
    expect((await post(undefined, null)).status).toBe(403);
    expect(m.signIn).not.toHaveBeenCalled();
  });

  it("signs a visitor in as a named guest and opens their demo trip", async () => {
    const res = await post();
    expect(res.status).toBe(303);
    expect(location(res)).toBe("/trips/trip-1");
    expect(m.rpc).toHaveBeenCalledWith("create_demo_trip");
    expect(m.update).toHaveBeenCalledWith({ display_name: "Guest ABCD" });
    expect(m.eq).toHaveBeenCalledWith("id", "abcd1234-0000");
  });

  it("returns a new guest to a valid invite without making a demo trip", async () => {
    expect(location(await post(INVITE))).toBe(INVITE);
    expect(m.rpc).not.toHaveBeenCalled();
    expect(m.update).toHaveBeenCalledTimes(1);
  });

  it("ignores destinations that are not invites", async () => {
    for (const next of ["//evil.com/join/abcdefghijklmnop1234", "/trips/x"])
      expect(location(await post(next))).toBe("/trips/trip-1");
  });

  it("keeps an existing guest session and its name", async () => {
    m.claims = { sub: "guest", is_anonymous: true };
    expect(location(await post())).toBe("/trips/trip-1");
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("never turns a full account into a guest", async () => {
    m.claims = { sub: "member", is_anonymous: false };
    expect(location(await post())).toBe("/");
    expect(location(await post(INVITE))).toBe(INVITE);
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("sends people to login with a message when guest access fails", async () => {
    m.signIn.mockResolvedValue({
      data: { user: null },
      error: { status: 429 },
    });
    expect(location(await post(INVITE))).toBe(
      `/login?error=demo&next=${encodeURIComponent(INVITE)}`,
    );
    expect(location(await post())).toBe("/login?error=demo");

    m.signIn.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    m.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    expect(location(await post())).toBe("/login?error=demo");
    expect(m.update).not.toHaveBeenCalled(); // no trip, no rename
  });

  it("still opens the trip if naming the guest fails", async () => {
    m.eq.mockResolvedValue({ error: { code: "42501" } });
    expect(location(await post())).toBe("/trips/trip-1");
  });
});
