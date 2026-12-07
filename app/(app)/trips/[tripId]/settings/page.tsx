import { notFound } from "next/navigation";
import { TripForm } from "@/components/trips/trip-form";
import { TripStatusButton } from "@/components/trips/trip-status-button";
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
  const { trip, isAdmin, isActiveMember } = access;
  const closed = trip.status === "closed";

  return (
    <div className="space-y-6">
      <section className={card} aria-labelledby="trip-settings">
        <h2 id="trip-settings" className="text-lg font-semibold text-text">
          Trip details
        </h2>
        {isAdmin && !closed ? (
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
            {closed
              ? "This trip is closed, so its details can't be changed."
              : "Only a trip Admin can change these details."}
          </p>
        )}
      </section>
      {isAdmin && isActiveMember && (
        <section className={card} aria-labelledby="trip-status">
          <h2 id="trip-status" className="text-lg font-semibold text-text">
            {closed ? "Trip is closed" : "Close the trip"}
          </h2>
          <p className="mt-1 mb-4 text-sm text-text-secondary">
            {closed
              ? "Nothing but payments can be changed. Reopen the trip to fix a mistake."
              : "When the trip is over, close it to freeze expenses, the itinerary and members. Payments can still be recorded."}
          </p>
          <TripStatusButton
            tripId={trip.id}
            tripName={trip.name}
            closed={closed}
          />
        </section>
      )}
    </div>
  );
}
