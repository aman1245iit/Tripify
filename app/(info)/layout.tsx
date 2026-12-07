import Link from "next/link";
import { IS_DRAFT } from "@/components/legal/site-info";
import { focusRing } from "@/components/ui/styles";

const LINKS = [
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact us" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms and conditions" },
];

// Public pages for everyone (lib/public-paths.ts). Uses the app's theme tokens, so light/dark apply.
export default function InfoLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col bg-background text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className={`rounded-md text-2xl font-bold tracking-tight ${focusRing}`}
          >
            Trip<span className="text-accent">ify</span>
          </Link>
        </div>
      </header>
      {IS_DRAFT && (
        <p role="note" className="bg-warning/15 px-6 py-2 text-center text-sm">
          Draft: operator details are still placeholders.
        </p>
      )}
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 leading-relaxed [&_a]:underline [&_a]:underline-offset-2 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </main>
      <footer className="border-t border-border">
        <nav
          aria-label="Site information"
          className="mx-auto max-w-3xl px-6 py-6"
        >
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-secondary">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={`rounded hover:text-text ${focusRing}`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </footer>
    </div>
  );
}
