"use client";

import { Check, Star } from "lucide-react";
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
import { focusRing } from "@/components/ui/styles";
import { usePref } from "@/lib/use-pref";
import { saveProfile } from "./profile-api";

/**
 * The five master themes. Two independent choices (DECISIONS "Active and default theme"):
 * - the radio picks the ACTIVE theme, shown across the app at once; it never changes the default;
 * - "Set as default" picks the theme the login, signup and welcome pages show; it never changes the
 *   active one. Both apply instantly, save to the profile and roll back on error.
 */
export function WorldChoice() {
  const world = usePref("world");
  const defaultWorld = usePref("default-world");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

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

  async function makeDefault(next: World) {
    const previous = defaultWorld;
    setPref("default-world", next);
    setError(null);
    setNotice("");
    const err = await saveProfile({ default_world: next });
    if (err) {
      setPref("default-world", previous);
      setError(err);
    } else {
      setNotice(`${THEMES[next].name} is now your default theme.`);
    }
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-text">Travel theme</legend>
      <p className="mt-1 text-sm text-text-secondary">
        Your active theme colours the whole app. Your default theme greets you
        on the login page after you sign out. Both follow the time of day.
      </p>
      {/* Live preview: the same backdrop the app shows right now. */}
      <div className="relative isolate mt-4 overflow-hidden rounded-xl px-5 py-6 text-ivory">
        <ThemeBackdrop sizes="(min-width: 1024px) 60rem, 100vw" />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-r from-night/85 via-night/60 to-night/20"
        />
        <p className="text-xs font-semibold tracking-[0.2em] text-glow uppercase">
          Active theme
        </p>
        <p aria-live="polite" className="mt-1 text-h4 font-bold">
          {THEMES[world].name}
        </p>
        <p className="mt-1 text-sm text-ivory/85">
          Default on the login page: {THEMES[defaultWorld].name}
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WORLDS.map((id) => {
          const t = THEMES[id];
          return (
            <div
              key={id}
              className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-text-secondary has-checked:border-accent has-checked:ring-2 has-checked:ring-accent"
            >
              <label className="relative cursor-pointer has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent">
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
                    <Check aria-hidden className="size-3.5" /> Active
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
              <div className="mt-auto border-t border-border px-3 py-2">
                {defaultWorld === id ? (
                  <p className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-text">
                    <Star
                      aria-hidden
                      className="size-4 fill-current text-accent"
                    />
                    Default theme
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeDefault(id)}
                    className={`rounded-md px-2 py-1 text-sm font-semibold text-primary hover:bg-background dark:text-text ${focusRing}`}
                  >
                    {/* Visible words first (WCAG 2.5.3 Label in Name), then which theme for screen readers. */}
                    Set as default<span className="sr-only"> for {t.name}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p role="status" className="mt-2 text-sm text-text-secondary">
        {notice}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
