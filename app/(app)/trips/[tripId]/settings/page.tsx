import { notFound } from "next/navigation";
import { TripForm } from "@/components/trips/trip-form";
import { card } from "@/components/ui/styles";
import { currencyOptions } from "@/lib/currencies";
import { hasExpenses } from "@/server/expenses";
import { getTripAccess } from "@/server/trips";

export default async function TripSettingsPage({
  params,
}: PageProps<"/trips/[tripId]/settings">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, isAdmin } = access;

  return (
    <section className={card} aria-labelledby="trip-settings">
      <h2 id="trip-settings" className="text-lg font-semibold text-text">
        Trip details
      </h2>
      {isAdmin ? (
        <div className="mt-4">
          <TripForm
            tripId={trip.id}
            currencies={currencyOptions()}
            currencyLocked={await hasExpenses(trip.id)}
            initial={{
              name: trip.name,
              origin: trip.origin,
              destination: trip.destination,
              start_date: trip.start_date,
              end_date: trip.end_date,
              base_currency: trip.base_currency,
            }}
          />
        </div>
      ) : (
        <p className="mt-2 text-sm text-text-secondary">
          Only a trip Admin can change these details.
        </p>
      )}
    </section>
  );
}
