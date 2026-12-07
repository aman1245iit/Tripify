import type { Metadata } from "next";
import { TripForm } from "@/components/trips/trip-form";
import { card } from "@/components/ui/styles";
import { currencyOptions } from "@/lib/currencies";

export const metadata: Metadata = { title: "Create trip · Tripify" };

export default function NewTripPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text sm:text-3xl">
        Create a trip
      </h1>
      <div className={card}>
        <TripForm currencies={currencyOptions()} />
      </div>
    </div>
  );
}
