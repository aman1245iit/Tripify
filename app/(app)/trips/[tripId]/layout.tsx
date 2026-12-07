import { CalendarDays, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveTrip } from "@/components/live/live-trip";
import { TripNav } from "@/components/trips/trip-nav";
import { formatDay } from "@/lib/dates";
import { getTripAccess } from "@/server/trips";

export default function TripLayout({
  children,
  params,
}: LayoutProps<"/trips/[tripId]">) {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={<div className="h-24 animate-pulse rounded-xl bg-border" />}
      >
        <TripHeader params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function TripHeader({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, isActiveMember } = access;

  return (
    <header className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            {trip.name}
          </h1>
          {trip.status === "closed" && (
            <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-text-secondary">
              Closed
            </span>
          )}
          <LiveTrip tripId={trip.id} />
          {!isActiveMember && (
            <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-text-secondary">
              You left this trip
            </span>
          )}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden="true" />
            {trip.origin} → {trip.destination}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <CalendarDays className="size-4" aria-hidden="true" />
            {formatDay(trip.start_date)} – {formatDay(trip.end_date)}
          </span>
        </p>
      </div>
      <TripNav tripId={trip.id} />
    </header>
  );
}
