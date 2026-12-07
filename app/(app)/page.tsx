import { Luggage } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { getProfile } from "@/server/profile";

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
      <EmptyState icon={Luggage} title="No trips yet">
        Trips you create or join will show up here.{" "}
        <Link
          href="/trips"
          className="font-semibold text-primary underline underline-offset-2 dark:text-text"
        >
          Go to My Trips
        </Link>
      </EmptyState>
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
