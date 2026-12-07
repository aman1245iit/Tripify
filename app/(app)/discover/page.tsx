import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { focusRing } from "@/components/ui/styles";
import { DESTINATIONS } from "@/lib/destinations";

export const metadata: Metadata = { title: "Discover · Tripify" };

/** Curated destinations (proposal §4C). Each card opens its detail page; the photo morphs across. */
export default function DiscoverPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">Discover</h1>
        <p className="mt-1 text-text-secondary">
          Places to start your next group trip.
        </p>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {DESTINATIONS.map((d) => (
          <li key={d.slug}>
            <Link
              href={`/discover/${d.slug}`}
              prefetch={true}
              className={`group block overflow-hidden rounded-xl border border-border bg-surface transition-shadow hover:shadow-md ${focusRing}`}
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
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </ViewTransition>
              </div>
              <div className="space-y-1 p-4">
                <h2 className="font-semibold text-text">
                  {d.name}
                  <span className="font-normal text-text-secondary">
                    {" "}
                    · {d.country}
                  </span>
                </h2>
                <p className="text-sm text-text-secondary">{d.hook}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
