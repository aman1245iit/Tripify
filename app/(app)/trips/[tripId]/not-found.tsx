import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";

// Same message for "does not exist" and "no access", so trip IDs can't be probed.
export default function TripNotFound() {
  return (
    <EmptyState icon={SearchX} title="Trip not found">
      <p>It may not exist, or you don&apos;t have access to it.</p>
      <Link
        href="/trips"
        className="mt-3 inline-block font-semibold text-primary underline underline-offset-2 dark:text-text"
      >
        Back to My Trips
      </Link>
    </EmptyState>
  );
}
