"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { setPref } from "@/lib/html-prefs";
import {
  PERIOD_LABELS,
  PERIODS,
  THEMES,
  WORLDS,
  type World,
} from "@/lib/themes";
import { ThemeBackdrop } from "@/components/theme-backdrop";
import { ThemeScene } from "@/components/theme-scene";
import { usePref } from "@/lib/use-pref";
import { saveProfile } from "./profile-api";

/**
 * The five master themes as a radio group of preview cards. Choosing one applies it everywhere at
 * once and saves it to the profile; the cookie keeps it through sign-out (DECISIONS "Theme ecosystem" T5).
 */
export function WorldChoice() {
  const world = usePref("world");
  const [error, setError] = useState<string | null>(null);

  async function choose(next: World) {
    if (next === world) return;
    const previous = world;
    setPref("world", next);
    setError(null);
    const err = await saveProfile({ world: next });
    if (err) {
      setPref("world", previous);
      setError(err);
    }
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-text">Travel theme</legend>
      <p className="mt-1 text-sm text-text-secondary">
        Your theme follows your local time: sunrise, daylight, sunset and night.
        It also greets you on the login page.
      </p>
      {/* Live preview: the same backdrop the login page and dashboard show right now. */}
      <div className="relative isolate mt-4 overflow-hidden rounded-xl px-5 py-6 text-ivory">
        <ThemeBackdrop sizes="(min-width: 1024px) 60rem, 100vw" />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-r from-night/85 via-night/60 to-night/20"
        />
        <p className="text-xs font-semibold tracking-[0.2em] text-glow uppercase">
          Showing now
        </p>
        <p aria-live="polite" className="mt-1 text-h4 font-bold">
          {THEMES[world].name}
        </p>
        <p className="mt-1 text-sm text-ivory/85">
          Changes with your local time of day.
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WORLDS.map((id) => {
          const t = THEMES[id];
          return (
            <label
              key={id}
              className="group relative cursor-pointer overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-text-secondary has-checked:border-accent has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="world"
                value={id}
                checked={world === id}
                onChange={() => choose(id)}
                aria-label={t.name}
                aria-describedby={`world-${id}-desc`}
                className="sr-only"
              />
              <div className="relative aspect-[16/9]">
                <ThemeScene
                  world={id}
                  period="daylight"
                  sizes="(min-width: 1024px) 20rem, (min-width: 640px) 50vw, 100vw"
                />
                <span className="absolute top-2 right-2 hidden items-center gap-1 rounded-full bg-night/80 px-2 py-0.5 text-xs font-semibold text-ivory group-has-checked:inline-flex">
                  <Check aria-hidden className="size-3.5" /> Current
                </span>
              </div>
              <div className="p-3">
                <p className="font-semibold text-text">{t.name}</p>
                <p
                  id={`world-${id}-desc`}
                  className="mt-0.5 text-sm text-text-secondary"
                >
                  {t.description}
                </p>
                <ul aria-hidden className="mt-3 grid grid-cols-4 gap-1.5">
                  {PERIODS.map((p) => (
                    <li key={p} className="text-center">
                      <div className="relative aspect-square overflow-hidden rounded-md">
                        <ThemeScene world={id} period={p} sizes="4rem" />
                      </div>
                      <span className="mt-1 block text-[0.6875rem] text-text-secondary">
                        {PERIOD_LABELS[p]}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </label>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
