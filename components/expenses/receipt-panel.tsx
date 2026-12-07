"use client";

import { Paperclip, Receipt, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { buttonSecondary, errorText } from "@/components/ui/styles";
import { apiUpload } from "@/lib/api-client";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,.heic";

/** View, attach, replace or remove the receipt photo of one expense. */
export function ReceiptPanel({
  expenseId,
  hasReceipt,
  canEdit,
}: {
  expenseId: string;
  hasReceipt: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/v1/expenses/${expenseId}/receipt`;

  async function upload(file: File | undefined) {
    if (!file) return;
    setPending(true);
    setError(null);
    const r = await apiUpload(url, file);
    setPending(false);
    if (!r.ok) return setError(r.message);
    router.refresh();
  }

  if (!hasReceipt && !canEdit) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {hasReceipt && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonSecondary}
          >
            <Receipt className="size-4" aria-hidden="true" /> View receipt
          </a>
        )}
        {canEdit && (
          <>
            <input
              id={id}
              type="file"
              accept={ACCEPT}
              className="peer sr-only"
              disabled={pending}
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <label
              htmlFor={id}
              aria-busy={pending}
              className={`${buttonSecondary} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${pending ? "opacity-60" : ""}`}
            >
              <Paperclip className="size-4" aria-hidden="true" />
              {pending
                ? "Uploading…"
                : hasReceipt
                  ? "Replace receipt"
                  : "Attach receipt"}
            </label>
          </>
        )}
        {canEdit && hasReceipt && (
          <ConfirmDialog
            trigger={
              <>
                <Trash2 className="size-4" aria-hidden="true" /> Remove receipt
              </>
            }
            title="Remove the receipt photo?"
            confirmLabel="Remove receipt"
            destructive
            onConfirm={async () => {
              const res = await fetch(url, { method: "DELETE" }).catch(
                () => null,
              );
              if (!res?.ok) return "Couldn't remove the receipt. Try again.";
              router.refresh();
              return null;
            }}
          >
            The photo is deleted. The expense itself doesn&apos;t change.
          </ConfirmDialog>
        )}
      </div>
      <p className="text-xs text-text-secondary">
        JPEG, PNG, WebP or HEIC, up to 5 MB. Only trip members can view it.
      </p>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}
