import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Compass } from "lucide-react";
import { TripList } from "@/components/trips/trip-list";
import { focusRing } from "@/components/ui/styles";
import { getProfile } from "@/server/profile";
import Loading from "./loading";

export const metadata: Metadata = { title: "Dashboard · Tripify" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            Dashboard
          </h1>
        }
      >
        <Greeting />
      </Suspense>
      <section aria-labelledby="your-trips" className="space-y-3">
        <h2 id="your-trips" className="text-lg font-semibold text-text">
          Your trips
        </h2>
        <Suspense fallback={<Loading />}>
          <TripList />
        </Suspense>
      </section>
      <Link
        href="/discover"
        className={`inline-flex items-center gap-2 rounded-md text-sm font-semibold text-primary hover:underline dark:text-text ${focusRing}`}
      >
        <Compass aria-hidden className="size-4 text-accent" />
        Looking for ideas? Discover destinations
      </Link>
    </div>
  );
}

async function Greeting() {
  const profile = await getProfile();
  return (
    <h1 className="text-2xl font-bold text-text sm:text-3xl">
      {profile ? `Hi, ${profile.displayName}` : "Dashboard"}
    </h1>
  );
}
