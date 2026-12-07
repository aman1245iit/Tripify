import { MapPin, Plus, Route } from "lucide-react";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { LegMode } from "@/components/itinerary/leg-mode";
import { StopActions } from "@/components/itinerary/stop-actions";
import { StopDialog } from "@/components/itinerary/stop-dialog";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { buttonPrimary, buttonSecondary, card } from "@/components/ui/styles";
import { formatDuration } from "@/lib/dates";
import { TRAVEL_MODES } from "@/lib/validation/itinerary";
import { RouteMap } from "@/components/itinerary/route-map";
import { TripSuggestions } from "@/components/itinerary/trip-suggestions";
import { aiEnabled } from "@/server/gemini";
import { getItinerary } from "@/server/itinerary";
import { getTripAccess } from "@/server/trips";

export default async function ItineraryPage({
  params,
}: PageProps<"/trips/[tripId]/itinerary">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, canChange: canEdit, isActiveMember } = access;
  const mapToken =
    process.env.NEXT_PUBLIC_MAPBOX_TOKEN || process.env.MAPBOX_TOKEN;
  const ideas = isActiveMember && aiEnabled();
  const { version, stops, legAfter } = await getItinerary(trip.id);
  const suggestions = ideas && (
    <div className={card}>
      <TripSuggestions tripId={trip.id} version={version} canEdit={canEdit} />
    </div>
  );

  const addAt = (
    position: number | null,
    label: string,
    cls = buttonPrimary,
  ) => (
    <StopDialog
      tripId={trip.id}
      version={version}
      position={position}
      triggerClassName={cls}
      trigger={
        <>
          <Plus className="size-4" aria-hidden="true" /> {label}
        </>
      }
    />
  );

  // The AI panel sits in the same slot in both layouts, so its draft survives adding the first stops.
  return (
    <div className="space-y-4">
      {stops.length === 0 ? (
        <EmptyState icon={Route} title="No stops yet">
          <p>
            Plan the route from {trip.origin} to {trip.destination}, with any
            stops in between.
          </p>
          {canEdit && (
            <div className="mt-4 flex justify-center">
              {addAt(null, "Add first stop")}
            </div>
          )}
        </EmptyState>
      ) : (
        <section className="space-y-4" aria-labelledby="itinerary">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="itinerary" className="text-lg font-semibold text-text">
                Itinerary
              </h2>
              <p className="text-sm text-text-secondary">
                {stops.length} {stops.length === 1 ? "stop" : "stops"}.
              </p>
            </div>
            {canEdit && addAt(null, "Add stop")}
          </div>

          {mapToken && (
            <RouteMap
              token={mapToken}
              stops={stops.map((s) => ({
                id: s.id,
                name: s.name,
                modeToNext: legAfter[s.id]?.mode ?? null,
                arrival_at: s.arrival_at,
                departure_at: s.departure_at,
              }))}
            />
          )}

          <ol className="space-y-0">
            {stops.map((s, i) => {
              const leg = legAfter[s.id];
              const next = stops[i + 1];
              return (
                <li key={s.id}>
                  <div className={card}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 gap-3">
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white"
                          aria-hidden="true"
                        >
                          {i + 1}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-text">
                            <span className="sr-only">Stop {i + 1}: </span>
                            {s.name}
                          </h3>
                          {(s.arrival_at || s.departure_at) && (
                            <p className="mt-0.5 text-sm text-text-secondary">
                              {s.arrival_at && (
                                <>
                                  Arrive <LocalDateTime iso={s.arrival_at} />
                                </>
                              )}
                              {s.arrival_at && s.departure_at && " · "}
                              {s.departure_at && (
                                <>
                                  Leave <LocalDateTime iso={s.departure_at} />
                                </>
                              )}
                              {s.arrival_at &&
                                s.departure_at &&
                                ` · Stay ${formatDuration(s.arrival_at, s.departure_at)}`}
                            </p>
                          )}
                          {s.notes && (
                            <p className="mt-1 whitespace-pre-line text-sm text-text">
                              {s.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StopDialog
                            tripId={trip.id}
                            version={version}
                            stop={s}
                            triggerClassName={`${buttonSecondary} px-2.5 py-1 text-sm`}
                            trigger="Edit"
                          />
                          <StopActions
                            tripId={trip.id}
                            version={version}
                            stopId={s.id}
                            name={s.name}
                            index={i}
                            count={stops.length}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  {next && (
                    <div className="ml-4 flex flex-wrap items-center gap-3 border-l-2 border-dashed border-border py-3 pl-6">
                      <MapPin
                        className="size-4 text-accent"
                        aria-hidden="true"
                      />
                      <span className="sr-only">
                        From {s.name} to {next.name}:
                      </span>
                      {canEdit && leg ? (
                        <LegMode
                          tripId={trip.id}
                          version={version}
                          segmentId={leg.id}
                          mode={leg.mode}
                          notes={leg.notes}
                          label={`Transport from ${s.name} to ${next.name}`}
                        />
                      ) : (
                        <span className="text-sm text-text">
                          {leg?.mode
                            ? TRAVEL_MODES[leg.mode]
                            : "Transport not set"}
                        </span>
                      )}
                      {canEdit &&
                        addAt(
                          i + 1,
                          "Insert stop here",
                          `${buttonSecondary} px-2.5 py-1 text-sm`,
                        )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {suggestions}
    </div>
  );
}
