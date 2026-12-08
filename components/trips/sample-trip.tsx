import { ChevronDown, FlaskConical } from "lucide-react";
import { card, focusRing } from "@/components/ui/styles";
import { SampleBalances, SampleSettlement } from "./sample-trip-balances";
import { SampleCharts } from "./sample-trip-charts";
import { SampleExpenses } from "./sample-trip-expenses";
import { SampleRoute, SampleSteps } from "./sample-trip-story";

/** PRD §12 sample scenario, computed by the real finance engine; illustration only, nothing saved. */
export function SampleTrip() {
  return (
    <section aria-labelledby="sample-trip">
      <details className={`group/sample ${card}`}>
        <summary
          className={`flex cursor-pointer list-none items-center gap-3 rounded-md ${focusRing}`}
        >
          <FlaskConical aria-hidden className="size-5 shrink-0 text-accent" />
          <div className="flex-1">
            <h2 id="sample-trip" className="text-lg font-semibold text-text">
              Sample trip: Rajasthan (illustrative)
            </h2>
            <span className="text-sm text-text-secondary">
              How Tripify handles a 6-day trip with a late joiner. Example data
              only, not saved and not a real trip.
            </span>
          </div>
          <ChevronDown
            aria-hidden
            className="size-5 shrink-0 text-text-secondary transition-transform group-open/sample:rotate-180 motion-reduce:transition-none"
          />
        </summary>

        <div className="mt-6 space-y-6">
          <SampleSteps />
          <SampleRoute />
          <SampleExpenses />
          <SampleCharts />
          <SampleBalances />
          <SampleSettlement />
        </div>
      </details>
    </section>
  );
}
