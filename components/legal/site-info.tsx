import { focusRing } from "@/components/ui/styles";

// shortcut: placeholders until the operator is chosen; replace before launch (the info layout shows a draft notice until then).
export const OPERATOR = "[OPERATOR NAME]";
export const CONTACT_EMAIL = "[CONTACT EMAIL]";
export const COURT_CITY = "[CITY]";
export const LAST_UPDATED = "7 December 2026";
export const IS_DRAFT =
  [OPERATOR, COURT_CITY].some((v) => v.startsWith("[")) ||
  !CONTACT_EMAIL.includes("@");

/** The contact address; a mailto link only once a real address is set. */
export function ContactEmail() {
  return CONTACT_EMAIL.includes("@") ? (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className={`rounded font-semibold ${focusRing}`}
    >
      {CONTACT_EMAIL}
    </a>
  ) : (
    <strong>{CONTACT_EMAIL}</strong>
  );
}
