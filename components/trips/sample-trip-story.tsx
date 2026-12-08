import { ArrowRight } from "lucide-react";
import { card } from "@/components/ui/styles";
import {
  SAMPLE_MEMBERS,
  SAMPLE_ROUTE_AFTER,
  SAMPLE_ROUTE_BEFORE,
} from "@/lib/sample-trip";
import { TRAVEL_MODES } from "@/lib/validation/itinerary";
import { h3, money } from "./sample-trip-shared";

function Route({ legs }: { legs: typeof SAMPLE_ROUTE_BEFORE }) {
  return (
    <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text">
      <li className="font-medium">{legs[0].from}</li>
      {legs.map((l) => (
        <li key={l.to} className="flex items-center gap-2">
          <ArrowRight aria-hidden className="size-3.5 text-accent" />
          <span className="text-text-secondary">({TRAVEL_MODES[l.mode]})</span>
          <span className="font-medium">{l.to}</span>
        </li>
      ))}
    </ol>
  );
}

/** The nine steps of the PRD §12 scenario. */
export function SampleSteps() {
  const neha = SAMPLE_MEMBERS.find((m) => m.userId === "neha")!;
  return (
    <ol className="list-decimal space-y-1.5 pl-5 text-sm text-text">
      <li>
        Aman (Admin) creates &ldquo;Rajasthan Trip&rdquo;, Day 1–6, base
        currency INR, and invites Riya and Karan with the trip link.
      </li>
      <li>
        He sets the legs: Delhi → Jaipur by train, Jaipur → Pushkar by cab,
        Pushkar → Udaipur by bus.
      </li>
      <li>
        Aman adds the Jaipur hotel booking ({money(900_000)}) as a fixed cost
        shared by the three.
      </li>
      <li>
        Riya pays {money(240_000)} for dinner in Jaipur on Day 2, split equally
        among all three.
      </li>
      <li>
        On Day 3 the group inserts Ajmer between Jaipur and Pushkar; everyone
        sees the new route.
      </li>
      <li>
        On Day 4 Neha joins with the link; Tripify records her join time (Day 4,{" "}
        {new Date(neha.joinedAt).toISOString().slice(11, 16)} UTC).
      </li>
      <li>
        Karan pays {money(120_000)} for a scooter rental on Day 4, split among
        all four. Neha is not charged for the dinner or the hotel.
      </li>
      <li>
        On a real trip, the Itinerary tab shows the route on a map and Travel
        ideas suggests places, food and travel times for each stop.
      </li>
      <li>
        On Day 6 the Admin closes the trip and sees the totals, charts and
        settlement below.
      </li>
    </ol>
  );
}

/** The route before and after Ajmer is inserted on Day 3. */
export function SampleRoute() {
  return (
    <div className={card}>
      <h3 className={h3}>Route</h3>
      <p className="mt-3 text-sm text-text-secondary">Planned on Day 1</p>
      <Route legs={SAMPLE_ROUTE_BEFORE} />
      <p className="mt-3 text-sm text-text-secondary">
        After adding Ajmer on Day 3 (the two new legs need a mode; the group
        picks cab)
      </p>
      <Route legs={SAMPLE_ROUTE_AFTER} />
    </div>
  );
}
