import Link from "next/link";
import { notFound } from "next/navigation";
import { card } from "@/components/ui/styles";
import { formatDay } from "@/lib/dates";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

export default async function TripOverviewPage({
  params,
}: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, isAdmin, isActiveMember, canChange } = access;
  const periods = await listMemberPeriods(trip.id);
  const activeCount = periods.filter((p) => p.left_at === null).length;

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

  return (
    <div className="grid gap-6 lg:grid-cols-3">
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
