"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";

function Marker({
  href,
  exact,
  className,
}: {
  href: string;
  exact?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const active = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
  if (!active) return null;
  return (
    <>
      {/* The parent link styles itself with has-data-active: variants. */}
      <span data-active aria-hidden="true" className={className} />
      <span className="sr-only"> (current page)</span>
    </>
  );
}

/**
 * Active-link indicator. Reading the URL is isolated in this leaf (inside Suspense) so the rest
 * of the navigation stays in the prerendered shell (Next.js "instant navigation" rule).
 */
export function ActiveMarker(props: {
  href: string;
  exact?: boolean;
  className?: string;
}) {
  return (
    <Suspense fallback={null}>
      <Marker {...props} />
    </Suspense>
  );
}
