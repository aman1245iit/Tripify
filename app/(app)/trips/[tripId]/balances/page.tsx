import { ArrowRight, Scale } from "lucide-react";
import { notFound } from "next/navigation";
import { RecordPaymentButton } from "@/components/balances/record-payment-button";
import { UndoPaymentButton } from "@/components/balances/undo-payment-button";
import { EmptyState } from "@/components/empty-state";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { card } from "@/components/ui/styles";
import { explainShares, type LeftOutReason } from "@/lib/finance/fairness";
import { formatMinor, toDecimal } from "@/lib/finance/money";
import { getTripBalances } from "@/server/balances";
import { memberDirectory } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

export default async function BalancesPage({
  params,
}: PageProps<"/trips/[tripId]/balances">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, userId, isAdmin, isActiveMember } = access;
  const [
    { balances, suggestions, transfers, plannedCount, expenses },
    periods,
  ] = await Promise.all([getTripBalances(trip.id), listMemberPeriods(trip.id)]);
  const { nameOf } = memberDirectory(periods);
  const cur = trip.base_currency;
  const money = (n: number) => formatMinor(n, cur);
  const who = (id: string) =>
    id === userId ? `${nameOf(id)} (you)` : nameOf(id);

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
  const when = (userId: string, reason: LeftOutReason) => {
    const mine = periods.filter((p) => p.user_id === userId);
    if (reason === "before_join") return mine.map((p) => p.joined_at).sort()[0];
    if (reason === "after_leave")
      return (
        mine
          .map((p) => p.left_at ?? "")
          .sort()
          .at(-1) || undefined
      );
  };
  const REASON: Record<LeftOutReason, string> = {
    before_join: "from before they joined",
    after_leave: "from after they left",
    not_included: "they were left out of",
  };

  const plannedNote = plannedCount > 0 && (
    <p className="text-sm text-text-secondary">
      {plannedCount} planned{" "}
      {plannedCount === 1 ? "expense isn't" : "expenses aren't"} counted until
      marked as paid.
    </p>
  );

  if (balances.length === 0) {
    return (
      <EmptyState icon={Scale} title="Nothing to settle yet">
        <p>Balances appear once paid expenses are added.</p>
        {plannedNote}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-6">
      <section className={card} aria-labelledby="settle">
        <h2 id="settle" className="text-lg font-semibold text-text">
          Settle up
        </h2>
        {suggestions.length === 0 ? (
          <p className="mt-2 text-text">Everyone is settled up.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-text-secondary">
              The fewest payments that settle everyone, in {cur}.
            </p>
            <ul className="mt-4 divide-y divide-border">
              {suggestions.map((s) => (
                <li
                  key={`${s.from}-${s.to}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <p className="flex flex-wrap items-center gap-2 text-text">
                    <span className="font-medium">{who(s.from)}</span>
                    <ArrowRight
                      className="size-4 text-accent"
                      aria-label="pays"
                    />
                    <span className="font-medium">{who(s.to)}</span>
                    <span className="font-semibold tabular-nums">
                      {money(s.amount)}
                    </span>
                  </p>
                  {isActiveMember &&
                    (isAdmin || s.from === userId || s.to === userId) && (
                      <RecordPaymentButton
                        tripId={trip.id}
                        from={s.from}
                        to={s.to}
                        fromName={nameOf(s.from)}
                        toName={nameOf(s.to)}
                        suggested={toDecimal(s.amount, cur)}
                        currency={cur}
                      />
                    )}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-3">{plannedNote}</div>
      </section>

      <section className={card} aria-labelledby="balances">
        <h2 id="balances" className="text-lg font-semibold text-text">
          Balances
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-text-secondary">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Person
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Paid
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Their share
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Payments
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Position
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {balances.map((b) => (
                <tr
                  key={b.userId}
                  className={b.userId === userId ? "bg-background" : ""}
                >
                  <th
                    scope="row"
                    className="py-2.5 pr-3 text-left font-medium text-text"
                  >
                    {who(b.userId)}
                  </th>
                  <td className="py-2.5 pr-3 text-right text-text">
                    {money(b.paid)}
                  </td>
                  <td className="py-2.5 pr-3 text-right text-text">
                    {money(b.consumed)}
                  </td>
                  <td className="py-2.5 pr-3 text-right text-text-secondary">
                    {b.sent || b.received
                      ? [
                          b.sent && `sent ${money(b.sent)}`,
                          b.received && `got ${money(b.received)}`,
                        ]
                          .filter(Boolean)
                          .join(", ")
                      : "—"}
                  </td>
                  <td className="py-2.5 text-right font-semibold">
                    {b.net > 0 ? (
                      <span className="text-success">
                        Gets back {money(b.net)}
                      </span>
                    ) : b.net < 0 ? (
                      <span className="text-danger">Owes {money(-b.net)}</span>
                    ) : (
                      <span className="text-text-secondary">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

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
                    {items.length === 1 ? "expense" : "expenses"}{" "}
                    {REASON[reason]}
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

      {transfers.length > 0 && (
        <section className={card} aria-labelledby="payments">
          <h2 id="payments" className="text-lg font-semibold text-text">
            Recorded payments
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Reported by trip members; Tripify doesn&apos;t verify bank payments.
          </p>
          <ul className="mt-3 divide-y divide-border">
            {transfers.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div
                  className={t.undone_at ? "text-text-secondary" : "text-text"}
                >
                  <p className={t.undone_at ? "line-through" : ""}>
                    <span className="font-medium">{who(t.from_user)}</span> paid{" "}
                    <span className="font-medium">{who(t.to_user)}</span>{" "}
                    <span className="font-semibold tabular-nums">
                      {money(t.amount)}
                    </span>
                  </p>
                  <p className="text-sm text-text-secondary">
                    Recorded by {nameOf(t.recorded_by)} ·{" "}
                    <LocalDateTime iso={t.recorded_at} />
                    {t.undone_at && t.undone_by && (
                      <> · Undone by {nameOf(t.undone_by)}</>
                    )}
                  </p>
                </div>
                {!t.undone_at &&
                  isActiveMember &&
                  (isAdmin || t.recorded_by === userId) && (
                    <UndoPaymentButton transferId={t.id} />
                  )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
