import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JoinCodeForm } from "@/components/trips/join-code-form";
import { TripList } from "@/components/trips/trip-list";
import { buttonPrimary } from "@/components/ui/styles";
import Loading from "../loading";

export const metadata: Metadata = { title: "My Trips · Tripify" };

export default function TripsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">My Trips</h1>
        <Link href="/trips/new" className={buttonPrimary}>
          <Plus className="size-4" aria-hidden="true" />
          Create trip
        </Link>
      </div>
      <JoinCodeForm />
      <Suspense fallback={<Loading />}>
        <TripList />
      </Suspense>
    </div>
  );
}
