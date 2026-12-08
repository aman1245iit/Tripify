import { UndoPaymentButton } from "@/components/balances/undo-payment-button";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { card } from "@/components/ui/styles";
import type { Balance } from "@/lib/finance/balances";
import type { RecordedTransfer } from "@/server/balances";

// Display sections of the Balances tab; the page loads the data and decides who may act.

/** Paid, share, payments and position for every member. */
export function BalanceTable({
  balances,
  userId,
  who,
  money,
}: {
  balances: Balance[];
  userId: string;
  who: (userId: string) => string;
  money: (minor: number) => string;
}) {
  return (
    <section className={card} aria-labelledby="balances">
      <h2 id="balances" className="text-lg font-semibold text-text">
        Balances
      </h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-text-secondary">
              <th scope="col" className="py-2 pr-3 font-medium">
                Person
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Paid
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Their share
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Payments
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Position
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {balances.map((b) => (
              <tr
                key={b.userId}
                className={b.userId === userId ? "bg-background" : ""}
              >
                <th
                  scope="row"
                  className="py-2.5 pr-3 text-left font-medium text-text"
                >
                  {who(b.userId)}
                </th>
                <td className="py-2.5 pr-3 text-right text-text">
                  {money(b.paid)}
                </td>
                <td className="py-2.5 pr-3 text-right text-text">
                  {money(b.consumed)}
                </td>
                <td className="py-2.5 pr-3 text-right text-text-secondary">
                  {b.sent || b.received
                    ? [
                        b.sent && `sent ${money(b.sent)}`,
                        b.received && `got ${money(b.received)}`,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : "—"}
                </td>
                <td className="py-2.5 text-right font-semibold">
                  {b.net > 0 ? (
                    <span className="text-success">
                      Gets back {money(b.net)}
                    </span>
                  ) : b.net < 0 ? (
                    <span className="text-danger">Owes {money(-b.net)}</span>
                  ) : (
                    <span className="text-text-secondary">Settled</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Payments people reported, newest first, with undo for whoever may undo them. */
export function RecordedPayments({
  transfers,
  userId,
  isAdmin,
  isActiveMember,
  who,
  nameOf,
  money,
}: {
  transfers: RecordedTransfer[];
  userId: string;
  isAdmin: boolean;
  isActiveMember: boolean;
  who: (userId: string) => string;
  nameOf: (userId: string) => string;
  money: (minor: number) => string;
}) {
  return (
    <section className={card} aria-labelledby="payments">
      <h2 id="payments" className="text-lg font-semibold text-text">
        Recorded payments
      </h2>
      <p className="mt-1 text-sm text-text-secondary">
        Reported by trip members; Tripify doesn&apos;t verify bank payments.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {transfers.map((t) => (
          <li
            key={t.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className={t.undone_at ? "text-text-secondary" : "text-text"}>
              <p className={t.undone_at ? "line-through" : ""}>
                <span className="font-medium">{who(t.from_user)}</span> paid{" "}
                <span className="font-medium">{who(t.to_user)}</span>{" "}
                <span className="font-semibold tabular-nums">
                  {money(t.amount)}
                </span>
              </p>
              <p className="text-sm text-text-secondary">
                Recorded by {nameOf(t.recorded_by)} ·{" "}
                <LocalDateTime iso={t.recorded_at} />
                {t.undone_at && t.undone_by && (
                  <> · Undone by {nameOf(t.undone_by)}</>
                )}
              </p>
            </div>
            {!t.undone_at &&
              isActiveMember &&
              (isAdmin || t.recorded_by === userId) && (
                <UndoPaymentButton transferId={t.id} />
              )}
          </li>
        ))}
      </ul>
    </section>
  );
}
