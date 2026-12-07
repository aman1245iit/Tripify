import { describe, expect, it } from "vitest";
import { parseProfilePatch } from "../../../lib/validation/profile";

describe("parseProfilePatch", () => {
  it("accepts a name and normalises whitespace", () => {
    expect(parseProfilePatch({ display_name: "  Aman   Kumar " })).toEqual({
      ok: true,
      value: { display_name: "Aman Kumar" },
    });
  });

  it("accepts a theme", () => {
    expect(parseProfilePatch({ theme: "dark" })).toEqual({
      ok: true,
      value: { theme: "dark" },
    });
  });

  it("accepts the auto theme and a travel theme", () => {
    expect(parseProfilePatch({ theme: "auto", world: "aurora" })).toEqual({
      ok: true,
      value: { theme: "auto", world: "aurora" },
    });
    expect(parseProfilePatch({ world: "moon" }).ok).toBe(false);
  });

  it("accepts a default theme and a day-cycle choice, each on its own", () => {
    expect(parseProfilePatch({ default_world: "aurora" })).toEqual({
      ok: true,
      value: { default_world: "aurora" },
    });
    for (const day_cycle of ["auto", "sunrise", "daylight", "sunset", "night"])
      expect(parseProfilePatch({ day_cycle }).ok).toBe(true);
    expect(parseProfilePatch({ default_world: "moon" }).ok).toBe(false);
    expect(parseProfilePatch({ day_cycle: "noon" }).ok).toBe(false);
  });

  it("rejects bad names", () => {
    for (const display_name of ["", "   ", "x".repeat(81), 42, null]) {
      expect(parseProfilePatch({ display_name }).ok).toBe(false);
    }
  });

  it("rejects bad themes, unknown fields, and non-objects", () => {
    expect(parseProfilePatch({ theme: "blue" }).ok).toBe(false);
    expect(parseProfilePatch({ id: "someone-else" }).ok).toBe(false);
    expect(parseProfilePatch({ display_name: "A", role: "admin" }).ok).toBe(
      false,
    );
    for (const body of [null, [], "x", 1, {}])
      expect(parseProfilePatch(body).ok).toBe(false);
  });
});
