"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Destination } from "@/lib/destinations";
import { canShowGlobe } from "@/lib/globe";

const DestinationGlobe = dynamic(() => import("./destination-globe"), {
  ssr: false,
  loading: () => <GlobePlaceholder />,
});

/** A soft glowing disc while the globe loads, so the layout never shifts. */
function GlobePlaceholder() {
  return (
    <div aria-hidden className="grid h-full place-items-center">
      <div className="aspect-square w-[min(70vw,28rem)] animate-pulse rounded-full bg-[radial-gradient(circle_at_35%_30%,#243f68,#172b4d_45%,#101820_75%)] shadow-[0_0_120px_rgba(32,184,165,0.15)]" />
    </div>
  );
}

function hasWebGL() {
  try {
    const gl =
      document.createElement("canvas").getContext("webgl2") ??
      document.createElement("canvas").getContext("webgl");
    // Free the test context at once; browsers allow only a few live WebGL contexts.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/**
 * Globe section of the landing page (DECISIONS "Globe engine"). Mapbox and its CSS load only when
 * the section is about to scroll into view; the destination list below is the accessible equivalent
 * and the fallback.
 */
export function GlobeSection({
  token,
  destinations,
}: {
  token: string | undefined;
  destinations: Destination[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"waiting" | "load" | "fallback">(
    "waiting",
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const saveData =
          (navigator as { connection?: { saveData?: boolean } }).connection
            ?.saveData === true;
        setStatus(
          canShowGlobe({ token, webgl: hasWebGL(), saveData })
            ? "load"
            : "fallback",
        );
      },
      // Load only when on screen, so Mapbox never competes with the hero on first load.
      { rootMargin: "0px" },
    );
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, [token]);

  return (
    <section
      aria-labelledby="globe-title"
      className="relative border-t border-ivory/10"
    >
      <div className="mx-auto max-w-6xl px-6 pt-20">
        <h2
          id="globe-title"
          className="text-3xl font-bold tracking-tight sm:text-4xl"
        >
          Explore the world
        </h2>
        <p className="mt-3 max-w-xl text-ivory/75">
          Spin the globe and pick a place. Use the arrow keys to move between
          destinations.
        </p>
        <a
          href="#destinations"
          className="sr-only rounded focus:not-sr-only focus:mt-3 focus:inline-block focus:px-2 focus:py-1 focus:outline-2 focus:outline-glow"
        >
          Skip the globe and go to the destination list
        </a>
      </div>
      <div
        ref={box}
        className="relative mt-8 h-[70svh] max-h-[760px] min-h-[420px]"
      >
        {status === "waiting" && <GlobePlaceholder />}
        {status === "load" && !failed && (
          <DestinationGlobe
            token={token!}
            destinations={destinations}
            onFail={setFailed}
          />
        )}
        {(status === "fallback" || failed) && (
          <div className="relative h-full">
            <GlobePlaceholder />
            <p className="absolute inset-x-6 top-1/2 mx-auto max-w-sm -translate-y-1/2 rounded-lg bg-night/80 p-4 text-center text-sm text-ivory/85">
              The interactive globe isn&apos;t available on this device.{" "}
              <a
                href="#destinations"
                className="font-semibold text-ivory underline focus-visible:outline-2 focus-visible:outline-glow"
              >
                Browse the destinations
              </a>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
