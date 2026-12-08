import { LocalDateTime } from "@/components/ui/local-date-time";
import { card } from "@/components/ui/styles";
import { explainShares, type LeftOutReason } from "@/lib/finance/fairness";
import type { TripBalances } from "@/server/balances";
import type { MemberPeriod } from "@/server/trips";

/**
 * "How each share was worked out" on the Balances tab (DECISIONS "Share explanations"): per member,
 * the paid expenses they share and why they have no share in the rest.
 */
export function ShareExplanations({
  expenses,
  periods,
  who,
  money,
}: {
  expenses: TripBalances["expenses"];
  periods: MemberPeriod[];
  who: (userId: string) => string;
  money: (minor: number) => string;
}) {
  const stories = explainShares(
    expenses,
    periods.map((p) => ({
      userId: p.user_id,
      joinedAt: Date.parse(p.joined_at),
      leftAt: p.left_at ? Date.parse(p.left_at) : null,
    })),
  );
  const paidCount = expenses.filter((e) => e.status === "actual").length;
  const titleOf = new Map(expenses.map((e) => [e.id, e.title]));
  // The moment that explains a reason: first join, or last leave.
  const when = (userId: string, reason: LeftOutReason): string | undefined => {
    const mine = periods.filter((p) => p.user_id === userId);
    if (reason === "before_join") return mine.map((p) => p.joined_at).sort()[0];
    if (reason === "after_leave")
      return (
        mine
          .map((p) => p.left_at ?? "")
          .sort()
          .at(-1) || undefined
      );
    return undefined; // left out of the split by hand: no moment to show
  };
  const REASON: Record<LeftOutReason, string> = {
    before_join: "from before they joined",
    after_leave: "from after they left",
    not_included: "they were left out of",
  };

  return (
    <section className={card} aria-labelledby="fairness">
      <h2 id="fairness" className="text-lg font-semibold text-text">
        How each share was worked out
      </h2>
      <p className="mt-1 text-sm text-text-secondary">
        Each paid expense is split only among the people on the trip when it
        happened, unless the split was changed by hand.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {stories.map((st) => (
          <li key={st.userId} className="space-y-1 py-3 text-sm">
            <p className="text-text">
              <span className="font-medium">{who(st.userId)}</span>{" "}
              {st.leftOut.length === 0
                ? `shares all ${paidCount} paid ${paidCount === 1 ? "expense" : "expenses"}.`
                : `shares ${st.shared} of ${paidCount} paid expenses.`}
            </p>
            {(Object.keys(REASON) as LeftOutReason[]).map((reason) => {
              const items = st.leftOut.filter((x) => x.reason === reason);
              if (items.length === 0) return null;
              const at = when(st.userId, reason);
              const total = items.reduce((n, x) => n + x.amount, 0);
              return (
                <p key={reason} className="text-text-secondary">
                  Not charged for {items.length}{" "}
                  {items.length === 1 ? "expense" : "expenses"} {REASON[reason]}
                  {at && (
                    <>
                      {" "}
                      (<LocalDateTime iso={at} />)
                    </>
                  )}
                  , {money(total)}:{" "}
                  {items.map((x) => titleOf.get(x.expenseId)).join(", ")}.
                </p>
              );
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}
