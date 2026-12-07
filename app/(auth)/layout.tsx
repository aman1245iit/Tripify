export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="text-2xl font-bold text-primary dark:text-text">
          Trip<span className="text-accent">ify</span>
        </p>
        {children}
      </div>
    </main>
  );
}
