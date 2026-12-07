"use client";

import { RotateCw, TriangleAlert } from "lucide-react";

// Shows a generic message only; production errors carry just a digest to match server logs.
export default function AppError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-border bg-surface p-6 text-center"
    >
      <TriangleAlert
        className="mx-auto size-8 text-danger"
        aria-hidden="true"
      />
      <h1 className="mt-3 text-lg font-semibold text-text">
        Something went wrong
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        We couldn&apos;t load this page. Check your connection and try again.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <RotateCw className="size-4" aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}
