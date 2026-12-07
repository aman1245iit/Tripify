"use client";

import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

/** Record that a suggested transfer (or part of it) was paid. User-reported, not bank-verified. */
export function RecordPaymentButton({
  tripId,
  from,
  to,
  fromName,
  toName,
  suggested,
  currency,
}: {
  tripId: string;
  from: string;
  to: string;
  fromName: string;
  toName: string;
  suggested: string; // decimal string, e.g. "500.00"
  currency: string;
}) {
  const router = useRouter();
  const id = useId();
  const [amount, setAmount] = useState(suggested);
  const requestId = useRef<string | null>(null);

  return (
    <ConfirmDialog
      trigger={
        <>
          <CheckCircle2 className="size-4" aria-hidden="true" /> Record payment
        </>
      }
      triggerClassName={`${buttonPrimary} px-3 py-1.5 text-sm`}
      title={`${fromName} paid ${toName}`}
      confirmLabel="Record payment"
      onConfirm={async () => {
        requestId.current ??= crypto.randomUUID(); // a retry can't record it twice
        const r = await apiCall(`/api/v1/trips/${tripId}/transfers`, "POST", {
          request_id: requestId.current,
          from_user: from,
          to_user: to,
          amount: amount.trim(),
        });
        if (!r.ok) return r.message;
        requestId.current = null;
        router.refresh();
        return null;
      }}
    >
      <p>
        Record a payment made outside Tripify (cash, UPI, bank). Change the
        amount if only part was paid.
      </p>
      <div className="mt-4 space-y-1.5">
        <label htmlFor={id} className={labelClass}>
          Amount ({currency})
        </label>
        <input
          id={id}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={`${inputClass} tabular-nums`}
        />
      </div>
      <p className="mt-3 text-xs">
        This is what people report; Tripify can&apos;t verify bank payments.
      </p>
    </ConfirmDialog>
  );
}
