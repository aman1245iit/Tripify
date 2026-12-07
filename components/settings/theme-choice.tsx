"use client";

import { Moon, Sun, SunMoon } from "lucide-react";
import { useState } from "react";
import { setPref } from "@/lib/html-prefs";
import { usePref } from "@/lib/use-pref";
import { saveProfile } from "./profile-api";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "auto", label: "Match time of day", icon: SunMoon },
] as const;

export function ThemeChoice() {
  const theme = usePref("theme");
  const [error, setError] = useState<string | null>(null);

  async function choose(next: (typeof OPTIONS)[number]["value"]) {
    if (next === theme) return;
    const previous = theme;
    setPref("theme", next); // apply instantly, then persist to the profile
    setError(null);
    const err = await saveProfile({ theme: next });
    if (err) {
      setPref("theme", previous);
      setError(err);
    }
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-text">Light or dark</legend>
      <div className="mt-2 inline-flex flex-wrap rounded-md border border-border p-1">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-2 rounded px-3 py-1.5 text-sm text-text-secondary has-checked:bg-background has-checked:font-semibold has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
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
