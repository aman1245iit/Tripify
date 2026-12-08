// Shared Tailwind class strings for the design system's basic controls (DESIGN_SYSTEM §7).
export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const btn = `inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;

export const buttonPrimary = `${btn} bg-primary text-white hover:bg-primary-hover`;
export const buttonSecondary = `${btn} border border-border bg-surface text-text hover:bg-background`;
export const buttonDanger = `${btn} bg-danger text-white hover:opacity-90`;

export const inputClass = `w-full rounded-md border border-border bg-surface px-3 py-2 text-text aria-invalid:border-danger ${focusRing}`;
export const labelClass = "block text-sm font-medium text-text";
export const errorText = "text-sm font-medium text-danger";
export const card = "rounded-xl border border-border bg-surface p-5 sm:p-6";
/** An inline text link; navy in light mode, plain text colour in dark mode (DECISIONS "Colour use"). */
export const textLink =
  "font-semibold text-primary underline underline-offset-2 dark:text-text";
