import { ArrowRight, Scale } from "lucide-react";
import { notFound } from "next/navigation";
import {
  BalanceTable,
  RecordedPayments,
} from "@/components/balances/balance-sections";
import { RecordPaymentButton } from "@/components/balances/record-payment-button";
import { ShareExplanations } from "@/components/balances/share-explanations";
import { EmptyState } from "@/components/empty-state";
import { card } from "@/components/ui/styles";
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
                      role="img"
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

      <BalanceTable
        balances={balances}
        userId={userId}
        who={who}
        money={money}
      />

      <ShareExplanations
        expenses={expenses}
        periods={periods}
        who={who}
        money={money}
      />

      {transfers.length > 0 && (
        <RecordedPayments
          transfers={transfers}
          userId={userId}
          isAdmin={isAdmin}
          isActiveMember={isActiveMember}
          who={who}
          nameOf={nameOf}
          money={money}
        />
      )}
    </div>
  );
}
