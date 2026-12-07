import { CalendarDays, Luggage, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { createClient } from "@/lib/supabase/server";
import Loading from "../loading";

export const metadata: Metadata = { title: "My Trips · Tripify" };

export default function TripsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text sm:text-3xl">My Trips</h1>
      <Suspense fallback={<Loading />}>
        <TripList />
      </Suspense>
    </div>
  );
}

// Trip dates are calendar days; format in UTC so they never shift by the viewer's time zone.
const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const fmt = (d: string) => dateFmt.format(new Date(`${d}T00:00:00Z`));

async function TripList() {
  await io();
  const supabase = await createClient();
  // RLS returns only trips the user has (or had) a membership in.
  const { data: trips, error } = await supabase
    .from("trips")
    .select("id, name, origin, destination, start_date, end_date, status")
    .order("start_date", { ascending: false });
  if (error) throw new Error("Could not load trips");

  if (!trips.length) {
    return (
      <EmptyState icon={Luggage} title="You're not part of any trips yet">
        Create a trip or join one with an invite link. Trip creation is coming
        in the next update.
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {trips.map((t) => (
        <li
          key={t.id}
          className="rounded-xl border border-border bg-surface p-5"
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
            {fmt(t.start_date)} – {fmt(t.end_date)}
          </p>
        </li>
      ))}
    </ul>
  );
}
