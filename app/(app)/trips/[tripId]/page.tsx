import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { card } from "@/components/ui/styles";
import { formatDay } from "@/lib/dates";
import { formatMinor } from "@/lib/finance/money";
import { getTripBalances } from "@/server/balances";
import { listExpenses, memberDirectory } from "@/server/expenses";
import { getItinerary } from "@/server/itinerary";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

const HOUR = 3_600_000;

export default async function TripOverviewPage({
  params,
}: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, userId, isAdmin, isActiveMember, canChange } = access;
  const [periods, { balances }, itinerary, expenses] = await Promise.all([
    listMemberPeriods(trip.id),
    getTripBalances(trip.id),
    getItinerary(trip.id),
    listExpenses(trip.id),
  ]);
  const activeCount = periods.filter((p) => p.left_at === null).length;
  const { nameOf } = memberDirectory(periods);
  const money = (n: number) => formatMinor(n, trip.base_currency);

  // At a glance: where you stand, what was spent, and who came and went.
  const mine = balances.find((b) => b.userId === userId)?.net ?? 0;
  const paid = expenses.filter((e) => e.status === "actual" && !e.cancelled_at);
  const total = paid.reduce((n, e) => n + e.base_amount, 0);
  const firstJoin = Math.min(...periods.map((p) => Date.parse(p.joined_at)));
  const people = [...new Set(periods.map((p) => p.user_id))];
  const lateCount = people.filter(
    (u) =>
      Math.min(
        ...periods
          .filter((p) => p.user_id === u)
          .map((p) => Date.parse(p.joined_at)),
      ) >
      firstJoin + HOUR,
  ).length;
  const leftCount = people.filter((u) =>
    periods.filter((p) => p.user_id === u).every((p) => p.left_at !== null),
  ).length;
  const recent = expenses.filter((e) => !e.cancelled_at).slice(0, 3);
  const { stops, legAfter } = itinerary;

  const rows: [string, string][] = [
    ["Route", `${trip.origin} → ${trip.destination}`],
    ["Dates", `${formatDay(trip.start_date)} – ${formatDay(trip.end_date)}`],
    ["Base currency", trip.base_currency],
    ["Members", `${activeCount} active`],
    [
      "Your role",
      isActiveMember ? (isAdmin ? "Admin" : "Member") : "Former member",
    ],
  ];

  const stat = `${card} space-y-1`;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className={stat} aria-label="Your position">
        <p className="text-sm text-text-secondary">Your position</p>
        <p
          className={`text-2xl font-bold tabular-nums ${mine > 0 ? "text-success" : mine < 0 ? "text-danger" : "text-text"}`}
        >
          {mine > 0
            ? `Gets back ${money(mine)}`
            : mine < 0
              ? `Owes ${money(-mine)}`
              : "Settled"}
        </p>
        <Link
          href={`/trips/${trip.id}/balances`}
          className="text-sm font-semibold text-primary underline underline-offset-2 dark:text-text"
        >
          See how it was worked out
        </Link>
      </section>
      <section className={stat} aria-label="Total spent">
        <p className="text-sm text-text-secondary">Total spent</p>
        <p className="text-2xl font-bold text-text tabular-nums">
          {money(total)}
        </p>
        <p className="text-sm text-text-secondary">
          {paid.length} paid {paid.length === 1 ? "expense" : "expenses"}
        </p>
      </section>
      <section className={stat} aria-label="People">
        <p className="text-sm text-text-secondary">People</p>
        <p className="text-2xl font-bold text-text tabular-nums">
          {activeCount} on the trip
        </p>
        <p className="text-sm text-text-secondary">
          {[
            lateCount > 0 && `${lateCount} joined late`,
            leftCount > 0 && `${leftCount} left early`,
          ]
            .filter(Boolean)
            .join(" · ") || "Everyone from the start"}
        </p>
      </section>

      {stops.length > 0 && (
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
            href={`/trips/${trip.id}/itinerary`}
            className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-2 dark:text-text"
          >
            Open the map
          </Link>
        </section>
      )}

      {recent.length > 0 && (
        <section className={`${card} lg:col-span-3`} aria-labelledby="recent">
          <h2 id="recent" className="text-lg font-semibold text-text">
            Latest expenses
          </h2>
          <ul className="mt-2 divide-y divide-border">
            {recent.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-4 py-2.5 text-sm"
              >
                <div>
                  <Link
                    href={`/trips/${trip.id}/expenses/${e.id}`}
                    className="font-medium text-text hover:underline"
                  >
                    {e.title}
                  </Link>
                  <p className="text-text-secondary">
                    {e.status === "planned"
                      ? "Planned, to be paid by"
                      : "Paid by"}{" "}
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
            href={`/trips/${trip.id}/expenses`}
            className="mt-2 inline-block text-sm font-semibold text-primary underline underline-offset-2 dark:text-text"
          >
            All expenses
          </Link>
        </section>
      )}

      <section className={`${card} lg:col-span-2`} aria-labelledby="details">
        <h2 id="details" className="text-lg font-semibold text-text">
          Trip details
        </h2>
        <dl className="mt-4 divide-y divide-border">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
              <dt className="text-text-secondary">{k}</dt>
              <dd className="text-right font-medium text-text">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      {isAdmin && canChange && (
        <section className={card} aria-labelledby="invite">
          <h2 id="invite" className="text-lg font-semibold text-text">
            Invite people
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            Share the trip&apos;s invite link so friends can join.
          </p>
          <Link
            href={`/trips/${trip.id}/members`}
            className="mt-4 inline-block font-semibold text-primary underline underline-offset-2 dark:text-text"
          >
            Go to Members
          </Link>
        </section>
      )}
    </div>
  );
}
