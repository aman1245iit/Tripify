"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import type { Map as MapboxMap } from "mapbox-gl/esm";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Destination } from "@/lib/destinations";
import { cycle, planHref } from "@/lib/globe";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow";
const iconButton = `grid size-9 place-items-center rounded-md text-ivory/85 hover:bg-ivory/10 hover:text-ivory ${focus}`;

/**
 * Mapbox globe with the curated destinations (DECISIONS "Globe engine"). Loaded lazily by
 * GlobeSection. Mapbox's own flyTo honours prefers-reduced-motion; the idle spin is skipped there.
 */
export default function DestinationGlobe({
  token,
  destinations,
  onFail,
}: {
  token: string;
  destinations: Destination[];
  onFail: (failed: true) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markers = useRef<HTMLButtonElement[]>([]);
  // Once the visitor touches the globe or picks a place, the idle spin stops for good.
  const interacted = useRef(false);
  // An object, so picking the already-selected place again still flies back to it.
  const [selected, setSelected] = useState<{ i: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let map: MapboxMap | undefined;
    let io: IntersectionObserver | undefined;

    (async () => {
      try {
        const { Map, Marker } = await import("mapbox-gl/esm");
        if (cancelled || !box.current) return;
        interacted.current = matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        const m = new Map({
          accessToken: token,
          container: box.current,
          style: "mapbox://styles/mapbox/dark-v11",
          projection: "globe",
          center: [40, 20],
          zoom: box.current.clientWidth < 640 ? 0.4 : 1.3,
          minZoom: 0.3,
          maxZoom: 6,
          // Page scroll keeps working; ctrl/two-finger gestures move the globe.
          cooperativeGestures: true,
          // Arrow keys belong to the destination markers instead.
          keyboard: false,
        });
        map = m;
        mapRef.current = m;

        // Not m.loaded(): that is false whenever any tile is still loading, long after start-up.
        let ready = false;
        // A failed tile (flaky mobile network) carries a sourceId and is retried; only a style or
        // setup error before the first load means the globe can't show.
        m.on("error", (e) => {
          if (!ready && !cancelled && !("sourceId" in e)) onFail(true);
        });
        m.on("style.load", () =>
          m.setFog({
            color: "#101820",
            "high-color": "#243f68",
            "horizon-blend": 0.04,
            "space-color": "#101820",
            "star-intensity": 0.35,
          }),
        );

        destinations.forEach((d, i) => {
          // 24px target (WCAG 2.2 target size); the visible dot is the inner span, because Mapbox
          // positions the button itself with a transform.
          const el = document.createElement("button");
          el.type = "button";
          el.setAttribute("aria-label", `${d.name}, ${d.country}`);
          el.setAttribute("aria-pressed", "false");
          el.className = `group grid size-6 cursor-pointer place-items-center rounded-full ${focus}`;
          const dot = document.createElement("span");
          dot.className =
            "size-3 rounded-full border-2 border-ivory bg-glow shadow-[0_0_0_5px_rgba(32,184,165,0.3)] transition-transform group-hover:scale-125 group-aria-pressed:scale-150";
          el.append(dot);
          el.addEventListener("click", () => setSelected({ i }));
          el.addEventListener("keydown", (e) => {
            const delta =
              e.key === "ArrowRight" || e.key === "ArrowDown"
                ? 1
                : e.key === "ArrowLeft" || e.key === "ArrowUp"
                  ? -1
                  : 0;
            if (!delta) return;
            e.preventDefault();
            const next = cycle(i, delta, destinations.length);
            setSelected({ i: next });
            markers.current[next]?.focus();
          });
          markers.current[i] = el;
          new Marker({ element: el }).setLngLat([d.lng, d.lat]).addTo(m);
          // Mapbox stamps role="img" on marker elements, which would hide that this is a button.
          el.removeAttribute("role");
        });

        // Slow idle spin while on screen; paused when scrolled away.
        let visible = true;
        const spin = () => {
          if (interacted.current || !visible) return;
          const c = m.getCenter();
          c.lng -= 5;
          m.easeTo({ center: c, duration: 1000, easing: (t) => t });
        };
        const stop = () => {
          interacted.current = true;
          m.stop();
        };
        m.on("mousedown", stop);
        m.on("touchstart", stop);
        m.on("wheel", stop);
        m.on("moveend", spin);
        m.on("load", () => {
          ready = true;
          spin();
        });
        io = new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
          if (visible && ready) spin();
        });
        io.observe(box.current);
      } catch {
        if (!cancelled) onFail(true);
      }
    })();

    return () => {
      cancelled = true;
      io?.disconnect();
      map?.remove();
      mapRef.current = null;
      markers.current = [];
    };
  }, [token, destinations, onFail]);

  // Fly to the chosen place, leaving room for the card (right on desktop, bottom on phones).
  useEffect(() => {
    markers.current.forEach((el, i) =>
      el.setAttribute("aria-pressed", String(i === selected?.i)),
    );
    const m = mapRef.current;
    if (selected === null || !m) return;
    interacted.current = true;
    const d = destinations[selected.i];
    const wide = m.getContainer().clientWidth >= 768;
    m.flyTo({
      center: [d.lng, d.lat],
      zoom: 3,
      duration: 2200,
      padding: wide
        ? { top: 0, bottom: 0, left: 0, right: 360 }
        : { top: 0, bottom: 240, left: 0, right: 0 },
    });
  }, [selected, destinations]);

  const d = selected && destinations[selected.i];
  const step = (delta: number) =>
    setSelected((s) => ({ i: cycle(s?.i ?? 0, delta, destinations.length) }));
  const close = () => {
    if (!selected) return;
    setSelected(null);
    // flyTo's padding stays on the camera; clear it so the globe re-centres.
    mapRef.current?.easeTo({
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
      duration: 600,
    });
    markers.current[selected.i]?.focus();
  };

  return (
    <div
      className="relative h-full"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div
        ref={box}
        className="h-full w-full"
        aria-label="Interactive globe of destinations"
        role="region"
      />
      <p aria-live="polite" className="sr-only">
        {d ? `${d.name}, ${d.country} selected.` : ""}
      </p>

      {d && (
        <div
          role="group"
          aria-label={`${d.name} details`}
          className="absolute inset-x-3 bottom-10 flex overflow-hidden rounded-xl border border-ivory/15 bg-night/85 shadow-2xl backdrop-blur-md md:inset-x-auto md:top-1/2 md:right-6 md:bottom-auto md:block md:w-80 md:-translate-y-1/2"
        >
          <div className="relative min-h-28 w-24 shrink-0 md:aspect-[16/10] md:w-full">
            <Image
              src={d.image}
              alt={d.imageAlt}
              fill
              placeholder="blur"
              sizes="(max-width: 768px) 96px, 320px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-lg leading-tight font-semibold">
                {d.name}
                <span className="block text-sm font-normal text-ivory/70">
                  {d.country}
                </span>
              </h3>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className={`-mt-1 -mr-2 ${iconButton}`}
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
            <p className="mt-2 hidden text-sm text-ivory/80 sm:block">
              {d.hook}
            </p>
            <p className="mt-1 text-xs text-ivory/70">
              Best time: {d.bestSeason}
            </p>
            <div className="mt-3 flex items-center gap-1">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous destination"
                className={iconButton}
              >
                <ChevronLeft aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next destination"
                className={iconButton}
              >
                <ChevronRight aria-hidden className="size-4" />
              </button>
              <Link
                href={planHref(d)}
                className={`ml-auto inline-flex items-center gap-1.5 rounded-md whitespace-nowrap bg-ivory px-3 py-2 text-sm font-semibold text-night hover:bg-white ${focus}`}
              >
                Plan a trip here <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
