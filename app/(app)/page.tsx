import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Compass } from "lucide-react";
import { GlobeSection } from "@/components/experience/globe-section";
import { ThemeBackdrop } from "@/components/theme-backdrop";
import { SampleTrip } from "@/components/trips/sample-trip";
import { TripList } from "@/components/trips/trip-list";
import { focusRing } from "@/components/ui/styles";
import { getProfile } from "@/server/profile";
import Loading from "./loading";

export const metadata: Metadata = { title: "Dashboard · Tripify" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      {/* Themed band (DECISIONS "Theme ecosystem" T4): ivory on a night scrim, so contrast holds on any photo. */}
      <div className="relative isolate overflow-hidden rounded-2xl px-6 py-10 sm:px-8 sm:py-14">
        <ThemeBackdrop sizes="(min-width: 1024px) 64rem, 100vw" />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-r from-night/85 via-night/70 to-night/40"
        />
        <Suspense fallback={<Title>Dashboard</Title>}>
          <Greeting />
        </Suspense>
      </div>
      <section aria-labelledby="your-trips" className="space-y-3">
        <h2 id="your-trips" className="text-lg font-semibold text-text">
          Your trips
        </h2>
        <Suspense fallback={<Loading />}>
          <TripList />
        </Suspense>
      </section>
      <SampleTrip />
      <GlobeSection
        token={process.env.NEXT_PUBLIC_MAPBOX_TOKEN || process.env.MAPBOX_TOKEN}
        listHref="/discover"
        className="overflow-hidden rounded-2xl pt-8"
      />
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

function Title({ children }: { children: string }) {
  return <h1 className="text-h3 font-bold text-ivory">{children}</h1>;
}

async function Greeting() {
  const profile = await getProfile();
  return <Title>{profile ? `Hi, ${profile.displayName}` : "Dashboard"}</Title>;
}
