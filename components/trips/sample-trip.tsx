import { ArrowRight, ChevronDown, FlaskConical } from "lucide-react";
import {
  BarRow,
  CATEGORY_COLORS,
  DayColumns,
  PAID_COLOR,
  SHARE_COLOR,
} from "@/components/analytics/charts";
import { card, focusRing } from "@/components/ui/styles";
import { formatMinor } from "@/lib/finance/money";
import {
  SAMPLE_EXPENSES,
  SAMPLE_MEMBERS,
  SAMPLE_PEOPLE,
  SAMPLE_ROUTE_AFTER,
  SAMPLE_ROUTE_BEFORE,
  sampleAnalytics,
  sampleBalances,
  sampleByDay,
  sampleTransfers,
  type SamplePerson,
} from "@/lib/sample-trip";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expense";
import { TRAVEL_MODES } from "@/lib/validation/itinerary";

const money = (v: number) => formatMinor(v, "INR");
const name = (id: string) => SAMPLE_PEOPLE[id as SamplePerson];
const h3 = "font-semibold text-text";

function Route({ legs }: { legs: typeof SAMPLE_ROUTE_BEFORE }) {
  return (
    <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text">
      <li className="font-medium">{legs[0].from}</li>
      {legs.map((l) => (
        <li key={l.to} className="flex items-center gap-2">
          <ArrowRight aria-hidden className="size-3.5 text-accent" />
          <span className="text-text-secondary">({TRAVEL_MODES[l.mode]})</span>
          <span className="font-medium">{l.to}</span>
        </li>
      ))}
    </ol>
  );
}

/** PRD §12 sample scenario, computed by the real finance engine; illustration only, nothing saved. */
export function SampleTrip() {
  const a = sampleAnalytics;
  const catMax = Math.max(...a.byCategory.map((c) => c.amount));
  const personMax = Math.max(...a.perPerson.flatMap((p) => [p.paid, p.share]));
  const neha = SAMPLE_MEMBERS.find((m) => m.userId === "neha")!;

  return (
    <section aria-labelledby="sample-trip">
      <details className={`group/sample ${card}`}>
        <summary
          className={`flex cursor-pointer list-none items-center gap-3 rounded-md ${focusRing}`}
        >
          <FlaskConical aria-hidden className="size-5 shrink-0 text-accent" />
          <div className="flex-1">
            <h2 id="sample-trip" className="text-lg font-semibold text-text">
              Sample trip: Rajasthan (illustrative)
            </h2>
            <span className="text-sm text-text-secondary">
              How Tripify handles a 6-day trip with a late joiner. Example data
              only, not saved and not a real trip.
            </span>
          </div>
          <ChevronDown
            aria-hidden
            className="size-5 shrink-0 text-text-secondary transition-transform group-open/sample:rotate-180 motion-reduce:transition-none"
          />
        </summary>

        <div className="mt-6 space-y-6">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-text">
            <li>
              Aman (Admin) creates &ldquo;Rajasthan Trip&rdquo;, Day 1–6, base
              currency INR, and invites Riya and Karan with the trip link.
            </li>
            <li>
              He sets the legs: Delhi → Jaipur by train, Jaipur → Pushkar by
              cab, Pushkar → Udaipur by bus.
            </li>
            <li>
              Aman adds the Jaipur hotel booking ({money(900_000)}) as a fixed
              cost shared by the three.
            </li>
            <li>
              Riya pays {money(240_000)} for dinner in Jaipur on Day 2, split
              equally among all three.
            </li>
            <li>
              On Day 3 the group inserts Ajmer between Jaipur and Pushkar;
              everyone sees the new route.
            </li>
            <li>
              On Day 4 Neha joins with the link; Tripify records her join time
              (Day 4, {new Date(neha.joinedAt).toISOString().slice(11, 16)}{" "}
              UTC).
            </li>
            <li>
              Karan pays {money(120_000)} for a scooter rental on Day 4, split
              among all four. Neha is not charged for the dinner or the hotel.
            </li>
            <li>
              On a real trip, the Itinerary tab shows the route on a map and
              Travel ideas suggests places, food and travel times for each stop.
            </li>
            <li>
              On Day 6 the Admin closes the trip and sees the totals, charts and
              settlement below.
            </li>
          </ol>

          <div className={card}>
            <h3 className={h3}>Route</h3>
            <p className="mt-3 text-sm text-text-secondary">Planned on Day 1</p>
            <Route legs={SAMPLE_ROUTE_BEFORE} />
            <p className="mt-3 text-sm text-text-secondary">
              After adding Ajmer on Day 3 (the two new legs need a mode; the
              group picks cab)
            </p>
            <Route legs={SAMPLE_ROUTE_AFTER} />
          </div>

          <div className={`${card} overflow-x-auto`}>
            <h3 className={h3}>Expenses and who shares them</h3>
            <table className="mt-3 w-full min-w-xl text-left text-sm">
              <thead className="text-text-secondary">
                <tr>
                  <th className="py-1 font-medium">Expense</th>
                  <th className="py-1 font-medium">Day</th>
                  <th className="py-1 font-medium">Paid by</th>
                  <th className="py-1 text-right font-medium">Amount</th>
                  <th className="py-1 pl-4 font-medium">Split equally</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-text">
                {SAMPLE_EXPENSES.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2">
                      {e.title}
                      <span className="block text-xs text-text-secondary">
                        {EXPENSE_CATEGORIES[e.category]}
                        {e.fixed ? " · fixed cost entered up front" : ""}
                      </span>
                    </td>
                    <td className="py-2">Day {e.day}</td>
                    <td className="py-2">{name(e.payerId)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {money(e.amount)}
                    </td>
                    <td className="py-2 pl-4">
                      {e.allocations
                        .map((x) => `${name(x.userId)} ${money(x.amount)}`)
                        .join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="grid gap-4 sm:grid-cols-3">
            {[
              ["Total trip cost", money(a.total)],
              ["Expenses", String(a.count)],
              ["Travellers", String(SAMPLE_MEMBERS.length)],
            ].map(([k, v]) => (
              <div key={k} className={card}>
                <dt className="text-sm text-text-secondary">{k}</dt>
                <dd className="mt-1 text-2xl font-bold text-text tabular-nums">
                  {v}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={card}>
              <h3 className={h3}>Spending by category</h3>
              <div className="mt-4 space-y-2.5">
                {a.byCategory.map((c) => (
                  <BarRow
                    key={c.category}
                    label={
                      EXPENSE_CATEGORIES[
                        c.category as keyof typeof EXPENSE_CATEGORIES
                      ]
                    }
                    value={c.amount}
                    display={`${money(c.amount)} · ${Math.round((c.amount / a.total) * 100)}%`}
                    max={catMax}
                    color={
                      CATEGORY_COLORS[
                        c.category as keyof typeof CATEGORY_COLORS
                      ]
                    }
                  />
                ))}
              </div>
            </div>

            <div className={card}>
              <h3 className={h3}>Spending per day</h3>
              <div className="mt-4">
                <DayColumns
                  days={sampleByDay.map((d) => ({
                    ...d,
                    display: money(d.amount),
                  }))}
                  label="Spending per day"
                />
              </div>
              <p className="mt-2 text-sm text-text-secondary">
                {sampleByDay
                  .filter((d) => d.amount > 0)
                  .map((d) => `${d.label}: ${money(d.amount)}`)
                  .join(" · ")}
                ; other days {money(0)}.
              </p>
            </div>
          </div>

          <div className={`${card} overflow-x-auto`}>
            <h3 className={h3}>Paid versus share, per person</h3>
            <ul
              className="mt-2 flex gap-4 text-xs text-text-secondary"
              aria-label="Legend"
            >
              <li className="flex items-center gap-1.5">
                <span
                  className={`size-2.5 rounded-sm ${PAID_COLOR}`}
                  aria-hidden
                />{" "}
                Paid
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  className={`size-2.5 rounded-sm ${SHARE_COLOR}`}
                  aria-hidden
                />{" "}
                Share
              </li>
            </ul>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {a.perPerson.map((p) => (
                <div key={p.userId} className="space-y-1">
                  <p className="text-sm font-medium text-text">
                    {name(p.userId)}
                  </p>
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

          <div className={card}>
            <h3 className={h3}>
              Settlement ({sampleTransfers.length} payments)
            </h3>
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
              Aman is the only person owed money, so every payment goes to him;
              with three people owing, three payments is the fewest possible.
            </p>
          </div>
        </div>
      </details>
    </section>
  );
}
