import type { UserId } from "./split";

/** One membership period. Timestamps are UTC epoch milliseconds; `leftAt` null = still a member. */
export type MembershipPeriod = {
  userId: UserId;
  joinedAt: number;
  leftAt: number | null;
};

/** Eligible when some period covers the time: join inclusive, leave exclusive (docs/DECISIONS.md). */
export function isEligible(
  periods: MembershipPeriod[],
  userId: UserId,
  at: number,
): boolean {
  return periods.some(
    (p) =>
      p.userId === userId &&
      p.joinedAt <= at &&
      (p.leftAt === null || at < p.leftAt),
  );
}

/** Default participants for an expense at `at`, sorted by user ID. Admin overrides are applied by the caller. */
export function defaultParticipants(
  periods: MembershipPeriod[],
  at: number,
): UserId[] {
  const ids = new Set(periods.map((p) => p.userId));
  return [...ids].filter((id) => isEligible(periods, id, at)).sort();
}
