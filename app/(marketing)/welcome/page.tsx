import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowRight, Compass, PlayCircle } from "lucide-react";
import { GlobeSection } from "@/components/experience/globe-section";
import { DefaultWorldScope } from "@/components/default-world-scope";
import { ThemeBackdrop } from "@/components/theme-backdrop";
import { DESTINATIONS, HERO } from "@/lib/destinations";

export const metadata: Metadata = {
  title: "Tripify · Plan the journey, share the cost",
  description:
    "Plan multi-stop group trips on a live map and split every expense fairly.",
};

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow";
const cta = `inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 font-semibold transition-colors ${focus}`;

/** Public landing page (DECISIONS "Landing route", "Cinematic surfaces"); shows the default theme. */
export default function WelcomePage() {
  return (
    <div className="flex-1 bg-night text-ivory">
      <section className="relative isolate flex min-h-[100svh] flex-col">
        <DefaultWorldScope />
        <ThemeBackdrop />
        {/* Scrim keeps ivory text above 4.5:1 on any part of the photo. */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-t from-night via-night/70 to-night/30"
        />

        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
          <p className="text-2xl font-bold tracking-tight">
            Trip<span className="text-glow">ify</span>
          </p>
          <Link
            href="/login"
            className={`rounded-md px-3 py-2 font-semibold text-ivory/90 hover:text-ivory ${focus}`}
          >
            Log in
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-6 pb-20 sm:pb-28">
          <p className="mb-4 text-sm font-semibold tracking-[0.2em] text-glow uppercase">
            Group travel, without the spreadsheet
          </p>
          <h1 className="max-w-3xl text-h1 font-extrabold">
            Plan the journey.
            <br />
            Share the cost.
          </h1>
          <p className="mt-6 max-w-xl text-lead text-ivory/85">
            Build multi-stop routes together on a live map, get AI ideas for
            where to go next, and split every expense fairly, down to the last
            cent.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/trips/new"
              className={`${cta} bg-ivory text-night hover:bg-white`}
            >
              Plan a trip <ArrowRight aria-hidden className="size-4" />
            </Link>
            {/* POST so link prefetchers and crawlers never create guest accounts. */}
            <form action="/auth/demo" method="post">
              <button
                type="submit"
                className={`${cta} border border-ivory/40 text-ivory hover:bg-ivory/10`}
              >
                <PlayCircle aria-hidden className="size-4" /> Try the demo
              </button>
            </form>
            <a
              href="#destinations"
              className={`${cta} border border-ivory/40 text-ivory hover:bg-ivory/10`}
            >
              <Compass aria-hidden className="size-4" /> Explore destinations
            </a>
          </div>
        </main>
      </section>

      <GlobeSection
        token={process.env.NEXT_PUBLIC_MAPBOX_TOKEN || process.env.MAPBOX_TOKEN}
        listHref="#destinations"
        className="border-t border-ivory/10 pt-20"
      />

      <section
        id="destinations"
        aria-labelledby="destinations-title"
        className="mx-auto max-w-6xl scroll-mt-6 px-6 py-20"
      >
        <h2
          id="destinations-title"
          className="text-3xl font-bold tracking-tight sm:text-4xl"
        >
          Where to next?
        </h2>
        <p className="mt-3 max-w-xl text-ivory/75">
          A few places our travellers love. Pick one and start planning with
          your group.
        </p>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {DESTINATIONS.map((d) => (
            <li key={d.slug}>
              <Link
                href={`/discover/${d.slug}`}
                className={`group block overflow-hidden rounded-xl border border-ivory/10 bg-white/[0.03] transition-colors hover:border-ivory/25 ${focus}`}
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <ViewTransition
                    name={`destination-${d.slug}`}
                    share="morph"
                    default="none"
                  >
                    <Image
                      src={d.image}
                      alt={d.imageAlt}
                      fill
                      placeholder="blur"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </ViewTransition>
                </div>
                <div className="space-y-1 p-5">
                  <h3 className="text-lg font-semibold">
                    {d.name}
                    <span className="font-normal text-ivory/70">
                      {" "}
                      · {d.country}
                    </span>
                  </h3>
                  <p className="text-sm text-ivory/80">{d.hook}</p>
                  <p className="pt-1 text-xs text-ivory/70">
                    Best time: {d.bestSeason}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-ivory/10">
        <nav
          aria-label="Site information"
          className="mx-auto max-w-6xl px-6 pt-6"
        >
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ivory/80">
            {[
              ["/about", "About us"],
              ["/contact", "Contact us"],
              ["/privacy", "Privacy policy"],
              ["/terms", "Terms and conditions"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  className={`rounded hover:text-ivory ${focus}`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <details className="mx-auto max-w-6xl px-6 py-6 text-xs text-ivory/70">
          <summary className={`cursor-pointer rounded ${focus}`}>
            Photo credits (Unsplash)
          </summary>
          <ul className="mt-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Hero", credit: HERO.credit },
              ...DESTINATIONS.map((d) => ({ label: d.name, credit: d.credit })),
            ].map(({ label, credit }) => (
              <li key={label}>
                {label}:{" "}
                <a
                  href={credit.url}
                  className={`underline hover:text-ivory ${focus}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {credit.photographer}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </footer>
    </div>
  );
}
