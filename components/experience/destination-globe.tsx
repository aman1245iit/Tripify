"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import type { LngLat, Map as MapboxMap, Marker } from "mapbox-gl/esm";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import {
  formatLatLng,
  placeFromGeocode,
  planHref,
  type Place,
} from "@/lib/globe";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow";
const iconButton = `grid size-9 place-items-center rounded-md text-ivory/85 hover:bg-ivory/10 hover:text-ivory ${focus}`;

type Picked = {
  lng: number;
  lat: number;
  status: "loading" | "found" | "none" | "error";
  place?: Place;
};

/**
 * Mapbox globe where any point can be picked (DECISIONS "Globe engine", "Pick any place").
 * A click, or Enter on the focused map, looks up the place there with Mapbox temporary
 * reverse geocoding; the answer is shown, never stored. Mapbox's own flyTo honours
 * prefers-reduced-motion; the idle spin is skipped there.
 */
export default function DestinationGlobe({
  token,
  onFail,
}: {
  token: string;
  onFail: (failed: true) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const pin = useRef<Marker | null>(null);
  const lookup = useRef<AbortController | null>(null);
  // Once the visitor touches the globe or picks a place, the idle spin stops for good.
  const interacted = useRef(false);
  const [picked, setPicked] = useState<Picked | null>(null);

  useEffect(() => {
    let cancelled = false;
    let map: MapboxMap | undefined;
    let io: IntersectionObserver | undefined;

    const pick = async (at: LngLat) => {
      const m = mapRef.current;
      if (!m || !pin.current) return;
      interacted.current = true;
      const { lng, lat } = at.wrap();
      pin.current.setLngLat([lng, lat]).addTo(m);
      const wide = m.getContainer().clientWidth >= 768;
      m.flyTo({
        center: [lng, lat],
        zoom: Math.max(m.getZoom(), 3),
        duration: 1800,
        // Leave room for the card: right on desktop, bottom on phones.
        padding: wide
          ? { top: 0, bottom: 0, left: 0, right: 360 }
          : { top: 0, bottom: 240, left: 0, right: 0 },
      });

      lookup.current?.abort();
      const ac = new AbortController();
      lookup.current = ac;
      setPicked({ lng, lat, status: "loading" });
      try {
        const r = await fetch(
          `https://api.mapbox.com/search/geocode/v6/reverse?longitude=${lng}&latitude=${lat}&types=place,region,country&language=en&access_token=${token}`,
          { signal: ac.signal },
        );
        if (!r.ok) throw new Error("geocode");
        const place = placeFromGeocode(await r.json());
        if (ac.signal.aborted) return;
        setPicked(
          place
            ? { lng, lat, status: "found", place }
            : { lng, lat, status: "none" },
        );
      } catch {
        if (!ac.signal.aborted) setPicked({ lng, lat, status: "error" });
      }
    };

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
          maxZoom: 8,
          // Page scroll keeps working; ctrl/two-finger gestures move the globe.
          cooperativeGestures: true,
        });
        map = m;
        mapRef.current = m;
        pin.current = new Marker({ color: "#20B8A5" });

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

        m.on("click", (e) => pick(e.lngLat));
        // Arrow keys pan (Mapbox's keyboard handler); Enter picks the place in the centre.
        const canvas = m.getCanvas();
        canvas.setAttribute(
          "aria-label",
          "Globe. Arrow keys move it, plus and minus zoom, Enter picks the place in the centre.",
        );
        canvas.addEventListener("keydown", (e) => {
          interacted.current = true;
          if (e.key !== "Enter") return;
          e.preventDefault();
          pick(m.getCenter());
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
      lookup.current?.abort();
      io?.disconnect();
      map?.remove();
      mapRef.current = null;
      pin.current = null;
    };
  }, [token, onFail]);

  const close = () => {
    if (!picked) return;
    lookup.current?.abort();
    setPicked(null);
    pin.current?.remove();
    const m = mapRef.current;
    // flyTo's padding stays on the camera; clear it so the globe re-centres.
    m?.easeTo({
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
      duration: 600,
    });
    m?.getCanvas().focus();
  };

  const title =
    picked?.status === "found" && picked.place
      ? picked.place.name
      : picked?.status === "loading"
        ? "Finding this place…"
        : "Somewhere new";
  const note =
    picked?.status === "none"
      ? "No town or country here. Try a spot on land."
      : picked?.status === "error"
        ? "Couldn't look up this place. Try again."
        : null;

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
        aria-label="Interactive globe: pick any place"
        role="region"
      />
      <p aria-live="polite" className="sr-only">
        {picked?.status === "found" && picked.place
          ? `${[picked.place.name, picked.place.country].filter(Boolean).join(", ")} selected.`
          : (note ?? "")}
      </p>

      {picked && (
        <div
          role="group"
          aria-label="Picked place"
          aria-busy={picked.status === "loading"}
          className="absolute inset-x-3 bottom-10 overflow-hidden rounded-xl border border-ivory/15 bg-night/85 p-4 shadow-2xl backdrop-blur-md md:inset-x-auto md:top-1/2 md:right-6 md:bottom-auto md:w-80 md:-translate-y-1/2"
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg leading-tight font-semibold">
              {title}
              {picked.status === "found" && picked.place?.country && (
                <span className="block text-sm font-normal text-ivory/70">
                  {picked.place.country}
                </span>
              )}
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
          {note && <p className="mt-2 text-sm text-ivory/80">{note}</p>}
          <p className="mt-1 text-xs text-ivory/70">
            {formatLatLng(picked.lat, picked.lng)}
          </p>
          {picked.status === "found" && picked.place && (
            <Link
              href={planHref(picked.place)}
              className={`mt-3 inline-flex items-center gap-1.5 rounded-md bg-ivory px-3 py-2 text-sm font-semibold whitespace-nowrap text-night hover:bg-white ${focus}`}
            >
              Plan a trip here <ArrowRight aria-hidden className="size-4" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
