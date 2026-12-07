"use client";

import { Printer } from "lucide-react";
import { buttonPrimary } from "./styles";

/** Opens the browser's print dialog, where "Save as PDF" produces the PDF report. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`${buttonPrimary} print:hidden`}
    >
      <Printer className="size-4" aria-hidden="true" /> Print or save as PDF
    </button>
  );
}
