import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { card, textLink } from "@/components/ui/styles";
import type { TripSummary } from "@/lib/trip-summary";
import type { ExpenseSummary } from "@/server/expenses";
import type { Itinerary } from "@/server/itinerary";

// Cards for the trip Overview tab (DECISIONS "Trip overview"). Server components; the page loads the data.

const stat = `${card} space-y-1`;
const value = "text-2xl font-bold tabular-nums";

/** Your position, total spent, and who is on the trip. */
export function SummaryCards({
  tripId,
  summary,
  money,
}: {
  tripId: string;
  summary: TripSummary;
  money: (minor: number) => string;
}) {
  const { position, total, paidCount, activeCount, lateCount, leftCount } =
    summary;
  const comings = [
    lateCount > 0 && `${lateCount} joined late`,
    leftCount > 0 && `${leftCount} left early`,
  ].filter(Boolean);

  return (
    <>
      <section className={stat} aria-label="Your position">
        <p className="text-sm text-text-secondary">Your position</p>
        <p
          className={`${value} ${position > 0 ? "text-success" : position < 0 ? "text-danger" : "text-text"}`}
        >
          {position > 0
            ? `Gets back ${money(position)}`
            : position < 0
              ? `Owes ${money(-position)}`
              : "Settled"}
        </p>
        <Link
          href={`/trips/${tripId}/balances`}
          className={`text-sm ${textLink}`}
        >
          See how it was worked out
        </Link>
      </section>
      <section className={stat} aria-label="Total spent">
        <p className="text-sm text-text-secondary">Total spent</p>
        <p className={`${value} text-text`}>{money(total)}</p>
        <p className="text-sm text-text-secondary">
          {paidCount} paid {paidCount === 1 ? "expense" : "expenses"}
        </p>
      </section>
      <section className={stat} aria-label="People">
        <p className="text-sm text-text-secondary">People</p>
        <p className={`${value} text-text`}>{activeCount} on the trip</p>
        <p className="text-sm text-text-secondary">
          {comings.join(" · ") || "Everyone from the start"}
        </p>
      </section>
    </>
  );
}

/** The stops in order, with the travel mode of each leg. */
export function RouteCard({
  tripId,
  itinerary: { stops, legAfter },
}: {
  tripId: string;
  itinerary: Itinerary;
}) {
  if (stops.length === 0) return null;
  return (
    <section className={`${card} lg:col-span-3`} aria-labelledby="route">
      <h2 id="route" className="text-lg font-semibold text-text">
        Route
      </h2>
      <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
        {stops.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2">
            <span className="rounded-full bg-background px-3 py-1 font-medium text-text">
              {s.name}
            </span>
            {i < stops.length - 1 && (
              <span className="inline-flex items-center gap-1 text-text-secondary">
                {legAfter[s.id]?.mode ?? "mode not set"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            )}
          </li>
        ))}
      </ol>
      <Link
        href={`/trips/${tripId}/itinerary`}
        className={`mt-3 inline-block text-sm ${textLink}`}
      >
        Open the map
      </Link>
    </section>
  );
}

/** The newest expenses that are not cancelled, with a link to the full list. */
export function LatestExpenses({
  tripId,
  expenses,
  nameOf,
  money,
}: {
  tripId: string;
  expenses: ExpenseSummary[];
  nameOf: (userId: string) => string;
  money: (minor: number) => string;
}) {
  if (expenses.length === 0) return null;
  return (
    <section className={`${card} lg:col-span-3`} aria-labelledby="recent">
      <h2 id="recent" className="text-lg font-semibold text-text">
        Latest expenses
      </h2>
      <ul className="mt-2 divide-y divide-border">
        {expenses.map((e) => (
          <li
            key={e.id}
            className="flex items-center justify-between gap-4 py-2.5 text-sm"
          >
            <div>
              <Link
                href={`/trips/${tripId}/expenses/${e.id}`}
                className="font-medium text-text hover:underline"
              >
                {e.title}
              </Link>
              <p className="text-text-secondary">
                {e.status === "planned" ? "Planned, to be paid by" : "Paid by"}{" "}
                {nameOf(e.payer_id)} · <LocalDateTime iso={e.occurred_at} />
              </p>
            </div>
            <span className="font-semibold text-text tabular-nums">
              {money(e.base_amount)}
            </span>
          </li>
        ))}
      </ul>
      <Link
        href={`/trips/${tripId}/expenses`}
        className={`mt-2 inline-block text-sm ${textLink}`}
      >
        All expenses
      </Link>
    </section>
  );
}
