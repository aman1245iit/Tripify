import type { Metadata } from "next";
import { Suspense } from "react";
import { TripForm } from "@/components/trips/trip-form";
import { card } from "@/components/ui/styles";
import { currencyOptions } from "@/lib/currencies";
import { tripDefaults } from "@/lib/globe";

export const metadata: Metadata = { title: "Create trip · Tripify" };

export default function NewTripPage({ searchParams }: PageProps<"/trips/new">) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text sm:text-3xl">
        Create a trip
      </h1>
      <div className={card}>
        <Suspense fallback={<TripForm currencies={currencyOptions()} />}>
          <SuggestedTripForm searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

/** "Plan a trip here" (Discover, globe) passes ?destination= to pre-fill the form. */
async function SuggestedTripForm({
  searchParams,
}: Pick<PageProps<"/trips/new">, "searchParams">) {
  const { destination } = await searchParams;
  return (
    <TripForm
      currencies={currencyOptions()}
      initial={tripDefaults(destination)}
    />
  );
}
