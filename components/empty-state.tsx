import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface backdrop-blur-none px-6 py-12 text-center">
      <Icon className="mx-auto size-10 text-accent" aria-hidden="true" />
      <h2 className="mt-3 text-base font-semibold text-text">{title}</h2>
      {children && (
        <div className="mt-1 text-sm text-text-secondary">{children}</div>
      )}
    </div>
  );
}
