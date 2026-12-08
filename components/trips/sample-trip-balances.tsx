import { BarRow, PAID_COLOR, SHARE_COLOR } from "@/components/analytics/charts";
import { card } from "@/components/ui/styles";
import {
  sampleAnalytics,
  sampleBalances,
  sampleTransfers,
} from "@/lib/sample-trip";
import { h3, money, name } from "./sample-trip-shared";

/** Paid versus share per person, and each person's net balance. */
export function SampleBalances() {
  const a = sampleAnalytics;
  const personMax = Math.max(...a.perPerson.flatMap((p) => [p.paid, p.share]));
  return (
    <div className={`${card} overflow-x-auto`}>
      <h3 className={h3}>Paid versus share, per person</h3>
      <ul
        className="mt-2 flex gap-4 text-xs text-text-secondary"
        aria-label="Legend"
      >
        <li className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-sm ${PAID_COLOR}`} aria-hidden />{" "}
          Paid
        </li>
        <li className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-sm ${SHARE_COLOR}`} aria-hidden />{" "}
          Share
        </li>
      </ul>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {a.perPerson.map((p) => (
          <div key={p.userId} className="space-y-1">
            <p className="text-sm font-medium text-text">{name(p.userId)}</p>
            <BarRow
              label="Paid"
              value={p.paid}
              display={money(p.paid)}
              max={personMax}
              color={PAID_COLOR}
            />
            <BarRow
              label="Share"
              value={p.share}
              display={money(p.share)}
              max={personMax}
              color={SHARE_COLOR}
            />
          </div>
        ))}
      </div>
      <table className="mt-5 w-full min-w-md text-left text-sm">
        <caption className="sr-only">Net balance per person</caption>
        <thead className="text-text-secondary">
          <tr>
            <th className="py-1 font-medium">Person</th>
            <th className="py-1 text-right font-medium">Paid</th>
            <th className="py-1 text-right font-medium">Share</th>
            <th className="py-1 text-right font-medium">Net</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-text">
          {sampleBalances.map((b) => (
            <tr key={b.userId}>
              <td className="py-1.5">{name(b.userId)}</td>
              <td className="py-1.5 text-right tabular-nums">
                {money(b.paid)}
              </td>
              <td className="py-1.5 text-right tabular-nums">
                {money(b.consumed)}
              </td>
              <td className="py-1.5 text-right tabular-nums">
                {b.net > 0
                  ? `Gets back ${money(b.net)}`
                  : b.net < 0
                    ? `Owes ${money(-b.net)}`
                    : "Settled"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The settlement payments that clear every balance. */
export function SampleSettlement() {
  return (
    <div className={card}>
      <h3 className={h3}>Settlement ({sampleTransfers.length} payments)</h3>
      <ul className="mt-3 space-y-1.5 text-sm text-text">
        {sampleTransfers.map((t) => (
          <li key={t.from} className="flex items-center gap-2">
            <span className="font-medium">{name(t.from)}</span> pays
            <span className="font-medium">{name(t.to)}</span>
            <span className="tabular-nums">{money(t.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-text-secondary">
        Aman is the only person owed money, so every payment goes to him; with
        three people owing, three payments is the fewest possible.
      </p>
    </div>
  );
}
