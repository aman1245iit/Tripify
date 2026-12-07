"use client";

import {
  Clock,
  Moon,
  Sun,
  SunMoon,
  Sunrise,
  Sunset,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { setPref, type PrefValue } from "@/lib/html-prefs";
import { usePref } from "@/lib/use-pref";
import type { ProfilePatch } from "@/lib/validation/profile";
import { saveProfile } from "./profile-api";

type Option<V> = { value: V; label: string; icon: LucideIcon };

const THEME_OPTIONS: Option<PrefValue<"theme">>[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "auto", label: "Match time of day", icon: SunMoon },
];

const CYCLE_OPTIONS: Option<PrefValue<"daycycle">>[] = [
  { value: "auto", label: "Automatic", icon: Clock },
  { value: "sunrise", label: "Sunrise", icon: Sunrise },
  { value: "daylight", label: "Daylight", icon: Sun },
  { value: "sunset", label: "Sunset", icon: Sunset },
  { value: "night", label: "Night", icon: Moon },
];

export function ThemeChoice() {
  return (
    <Segmented
      pref="theme"
      field="theme"
      legend="Light or dark"
      options={THEME_OPTIONS}
    />
  );
}

/** Automatic day cycle (default) follows local time; picking a period keeps it. Never changes the theme. */
export function DayCycleChoice() {
  return (
    <Segmented
      pref="daycycle"
      field="day_cycle"
      legend="Time of day"
      hint="Automatic follows your local time: sunrise 05–07, daylight 08–15, sunset 16–18, night 19–04. Pick one to keep it."
      options={CYCLE_OPTIONS}
    />
  );
}

/** A radio group for one display preference: applies instantly, saves to the profile, rolls back on error. */
function Segmented<N extends "theme" | "daycycle">({
  pref,
  field,
  legend,
  hint,
  options,
}: {
  pref: N;
  field: "theme" | "day_cycle";
  legend: string;
  hint?: string;
  options: Option<PrefValue<N>>[];
}) {
  const current = usePref(pref);
  const [error, setError] = useState<string | null>(null);

  async function choose(next: PrefValue<N>) {
    if (next === current) return;
    const previous = current;
    setPref(pref, next);
    setError(null);
    const err = await saveProfile({ [field]: next } as ProfilePatch);
    if (err) {
      setPref(pref, previous);
      setError(err);
    }
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-text">{legend}</legend>
      {hint && <p className="mt-1 text-sm text-text-secondary">{hint}</p>}
      <div className="mt-2 inline-flex flex-wrap rounded-md border border-border p-1">
        {options.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-2 rounded px-3 py-1.5 text-sm text-text-secondary has-checked:bg-background has-checked:font-semibold has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={pref}
              value={value}
              checked={current === value}
              onChange={() => choose(value)}
              className="sr-only"
            />
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
