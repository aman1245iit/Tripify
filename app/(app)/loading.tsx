export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-md bg-border" />
      <div className="h-32 animate-pulse rounded-xl bg-border" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
