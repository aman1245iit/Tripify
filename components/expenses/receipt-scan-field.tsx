"use client";

import { ScanLine } from "lucide-react";
import { useState } from "react";
import { buttonSecondary } from "@/components/ui/styles";
import { apiUpload } from "@/lib/api-client";
import type { ReceiptScan } from "@/lib/validation/receipt-scan";

/**
 * "Scan a receipt": the AI's reading is only a suggestion (UX_FLOWS §11). `onFile` gets the photo
 * first (it is attached on save even if reading fails); `onScanned` gets the fields to fill in.
 */
export function ReceiptScanField({
  tripId,
  onFile,
  onScanned,
}: {
  tripId: string;
  onFile: (file: File) => void;
  onScanned: (scan: ReceiptScan) => void;
}) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function scan(file: File | undefined) {
    if (!file) return;
    onFile(file);
    setBusy(true);
    setNote(null);
    const r = await apiUpload<ReceiptScan>(
      `/api/v1/trips/${tripId}/receipts/scan`,
      file,
    );
    setBusy(false);
    if (!r.ok) return setNote(r.message);
    onScanned(r.data);
    setNote(
      r.data.title || r.data.amount
        ? "Filled in from the receipt. Check every value before saving. The photo will be attached to the expense."
        : "Couldn't read the details. Fill them in yourself; the photo will still be attached.",
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-dashed border-border p-4">
      <input
        id="receipt-scan"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,.heic"
        capture="environment"
        className="peer sr-only"
        disabled={busy}
        onChange={(e) => {
          void scan(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <label
        htmlFor="receipt-scan"
        aria-busy={busy}
        className={`${buttonSecondary} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${busy ? "opacity-60" : ""}`}
      >
        <ScanLine className="size-4" aria-hidden="true" />
        {busy ? "Reading receipt…" : "Scan a receipt"}
      </label>
      <p className="text-xs text-text-secondary">
        Optional. The photo is sent to Google Gemini to read the total, date and
        shop. Avoid photos that show card numbers or personal details.
      </p>
      {note && (
        <p role="status" className="text-sm text-text">
          {note}
        </p>
      )}
    </div>
  );
}
