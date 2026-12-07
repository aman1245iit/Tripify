"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { buttonPrimary } from "@/components/ui/styles";

// Root boundary for routes outside (app). Generic message only; never render error details.
export default function RootError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main
      role="alert"
      className="flex flex-1 flex-col items-center justify-center bg-background px-6 py-16 text-center"
    >
      <TriangleAlert className="size-12 text-danger" aria-hidden="true" />
      <p className="mt-4 text-sm font-semibold text-text-secondary">500</p>
      <h1 className="mt-1 text-2xl font-semibold text-text">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-sm text-text-secondary">
        An unexpected error occurred. Please try again.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className={`mt-6 ${buttonPrimary}`}
      >
        <RotateCw className="size-4" aria-hidden="true" />
        Try again
      </button>
    </main>
  );
}
