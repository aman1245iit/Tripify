import { useSyncExternalStore } from "react";
import { PREFS, type PrefName, type PrefValue } from "./html-prefs";

/** Current value of a preference attribute; the first option on the server and during hydration. */
export function usePref<N extends PrefName>(name: N): PrefValue<N> {
  const fallback = PREFS[name][0] as PrefValue<N>;
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, {
        attributeFilter: [`data-${name}`],
      });
      return () => observer.disconnect();
    },
    () =>
      (document.documentElement.getAttribute(`data-${name}`) as PrefValue<N>) ??
      fallback,
    () => fallback,
  );
}
