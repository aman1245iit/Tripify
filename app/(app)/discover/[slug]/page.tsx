import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { buttonPrimary, focusRing } from "@/components/ui/styles";
import { DESTINATIONS } from "@/lib/destinations";
import { formatLatLng, planHref } from "@/lib/globe";

export function generateStaticParams() {
  return DESTINATIONS.map((d) => ({ slug: d.slug }));
}

const find = (slug: string) => DESTINATIONS.find((d) => d.slug === slug);

export async function generateMetadata({
  params,
}: PageProps<"/discover/[slug]">): Promise<Metadata> {
  const d = find((await params).slug);
  return { title: d ? `${d.name} · Discover · Tripify` : "Discover · Tripify" };
}

// The slug is URL data: reading it inside <Suspense> keeps the shell instant on navigation, and
// Discover's prefetch={true} links load the content before the click.
export default function DestinationPage({
  params,
}: PageProps<"/discover/[slug]">) {
  return (
    <div className="space-y-6">
      <Link
        href="/discover"
        className={`inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-text-secondary hover:text-text ${focusRing}`}
      >
        <ArrowLeft aria-hidden className="size-4" /> All destinations
      </Link>
      <Suspense
        fallback={
          <div role="status" aria-label="Loading" className="space-y-6">
            <div className="aspect-[16/9] animate-pulse rounded-xl bg-border sm:aspect-[21/9]" />
            <div className="h-8 w-48 animate-pulse rounded-md bg-border" />
            <span className="sr-only">Loading…</span>
          </div>
        }
      >
        <Destination params={params} />
      </Suspense>
    </div>
  );
}

async function Destination({
  params,
}: Pick<PageProps<"/discover/[slug]">, "params">) {
  const d = find((await params).slug);
  if (!d) notFound();
  const token =
    process.env.NEXT_PUBLIC_MAPBOX_TOKEN || process.env.MAPBOX_TOKEN;

  return (
    <>
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl sm:aspect-[21/9]">
        <ViewTransition
          name={`destination-${d.slug}`}
          share="morph"
          default="none"
        >
          <Image
            src={d.image}
            alt={d.imageAlt}
            fill
            preload
            placeholder="blur"
            sizes="(max-width: 1280px) 100vw, 1200px"
            className="object-cover"
          />
        </ViewTransition>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold text-text sm:text-4xl">
            {d.name}
            <span className="block text-lg font-normal text-text-secondary">
              {d.country}
            </span>
          </h1>
          <p className="text-lg text-text">{d.hook}</p>
          <dl className="space-y-2 text-sm text-text">
            <div className="flex items-center gap-2">
              <dt className="flex items-center gap-2 text-text-secondary">
                <CalendarDays aria-hidden className="size-4" /> Best time:
              </dt>
              <dd>{d.bestSeason}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="flex items-center gap-2 text-text-secondary">
                <MapPin aria-hidden className="size-4" /> Location:
              </dt>
              <dd className="tabular-nums">{formatLatLng(d.lat, d.lng)}</dd>
            </div>
          </dl>
          <Link href={planHref(d)} className={`${buttonPrimary} mt-2`}>
            Plan a trip here <ArrowRight aria-hidden className="size-4" />
          </Link>
          <p className="text-xs text-text-secondary">
            Photo by{" "}
            <a
              href={d.credit.url}
              className={`underline ${focusRing}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              {d.credit.photographer}
            </a>{" "}
            on Unsplash
          </p>
        </div>

        {token && (
          <div className="self-start overflow-hidden rounded-xl border border-border bg-surface">
            {/* Mapbox Static Images API: one image, no map script. Approved provider; public token. */}
            <Image
              src={`https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-l+16a394(${d.lng},${d.lat})/${d.lng},${d.lat},3.5,0/704x480@2x?access_token=${token}`}
              alt={`Map showing ${d.name}, ${d.country}`}
              width={704}
              height={480}
              unoptimized
              loading="lazy"
              className="h-auto w-full"
            />
          </div>
        )}
      </div>
    </>
  );
}
