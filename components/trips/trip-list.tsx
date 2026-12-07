import { CalendarDays, Luggage, MapPin } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { formatDay } from "@/lib/dates";
import { buttonPrimary, focusRing } from "@/components/ui/styles";
import { listTrips } from "@/server/trips";

export async function TripList() {
  const trips = await listTrips();

  if (!trips.length) {
    return (
      <EmptyState icon={Luggage} title="You're not part of any trips yet">
        <p>Create a trip, or ask a friend for their invite link.</p>
        <Link href="/trips/new" className={`${buttonPrimary} mt-4`}>
          Create a trip
        </Link>
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {trips.map((t) => (
        <li key={t.id}>
          <Link
            href={`/trips/${t.id}`}
            className={`block rounded-xl border border-border bg-surface p-5 hover:border-accent ${focusRing}`}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-text">{t.name}</h2>
              {t.status === "closed" && (
                <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-text-secondary">
                  Closed
                </span>
              )}
            </div>
            <p className="mt-2 flex items-center gap-2 text-sm text-text-secondary">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              {t.origin} → {t.destination}
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm text-text-secondary tabular-nums">
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              {formatDay(t.start_date)} – {formatDay(t.end_date)}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
