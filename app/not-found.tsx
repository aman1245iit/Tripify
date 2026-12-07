import { Compass } from "lucide-react";
import Link from "next/link";
import { buttonPrimary } from "@/components/ui/styles";

export const metadata = { title: "Page not found · Tripify" };

// Root 404: unmatched URLs and notFound() calls with no closer not-found.tsx.
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-background px-6 py-16 text-center">
      <Compass className="size-12 text-accent" aria-hidden="true" />
      <p className="mt-4 text-sm font-semibold text-text-secondary">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-text">Page not found</h1>
      <p className="mt-2 max-w-sm text-text-secondary">
        This page doesn&apos;t exist or may have moved.
      </p>
      <Link href="/" className={`mt-6 ${buttonPrimary}`}>
        Go home
      </Link>
    </main>
  );
}
