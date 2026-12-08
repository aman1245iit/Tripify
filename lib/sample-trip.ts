import { tripAnalytics, type AnalyticsExpense } from "./finance/analytics";
import { computeBalances } from "./finance/balances";
import {
  defaultParticipants,
  type MembershipPeriod,
} from "./finance/eligibility";
import { suggestTransfers } from "./finance/settle";
import { splitEqual } from "./finance/split";
import type { ExpenseCategory } from "./validation/expense";
import type { TravelMode } from "./validation/itinerary";

// The PRD §12 sample scenario, run through the real finance engine (nothing is stored).
// IDs sort in the same order as names, so rounding and tie-breaks read naturally.

export const SAMPLE_START = Date.UTC(2026, 10, 1); // Day 1, 00:00 UTC (illustrative date)
const DAY = 86_400_000;
const at = (day: number, hour: number) =>
  SAMPLE_START + (day - 1) * DAY + hour * 3_600_000;

export const SAMPLE_PEOPLE = {
  aman: "Aman",
  karan: "Karan",
  neha: "Neha",
  riya: "Riya",
} as const;
export type SamplePerson = keyof typeof SAMPLE_PEOPLE;

/** Neha joins late, on Day 4 at 09:00 UTC (the PRD §12 regression case). */
export const NEHA_JOINED_AT = at(4, 9);

export const SAMPLE_MEMBERS: (MembershipPeriod & {
  userId: SamplePerson;
})[] = [
  {
    userId: "aman",
    joinedAt: at(1, 0),
    leftAt: null,
  },
  {
    userId: "riya",
    joinedAt: at(1, 0),
    leftAt: null,
  },
  {
    userId: "karan",
    joinedAt: at(1, 0),
    leftAt: null,
  },
  {
    userId: "neha",
    joinedAt: NEHA_JOINED_AT,
    leftAt: null,
  },
];

type Leg = { from: string; to: string; mode: TravelMode };
export const SAMPLE_ROUTE_BEFORE: Leg[] = [
  { from: "Delhi", to: "Jaipur", mode: "train" },
  { from: "Jaipur", to: "Pushkar", mode: "car" },
  { from: "Pushkar", to: "Udaipur", mode: "bus" },
];
// Day 3: Ajmer inserted between Jaipur and Pushkar. The two new legs start with no mode
// (DECISIONS "New legs"); in the sample the group picks cab for both.
export const SAMPLE_ROUTE_AFTER: Leg[] = [
  { from: "Delhi", to: "Jaipur", mode: "train" },
  { from: "Jaipur", to: "Ajmer", mode: "car" },
  { from: "Ajmer", to: "Pushkar", mode: "car" },
  { from: "Pushkar", to: "Udaipur", mode: "bus" },
];

const raw: {
  id: string;
  title: string;
  amount: number; // INR paise
  category: ExpenseCategory;
  day: number;
  hour: number;
  payerId: SamplePerson;
  fixed?: true;
}[] = [
  {
    id: "hotel",
    title: "Jaipur hotel booking",
    amount: 900_000,
    category: "stay",
    day: 1,
    hour: 6,
    payerId: "aman",
    fixed: true,
  },
  {
    id: "dinner",
    title: "Dinner in Jaipur",
    amount: 240_000,
    category: "food",
    day: 2,
    hour: 15,
    payerId: "riya",
  },
  {
    id: "scooter",
    title: "Scooter rental",
    amount: 120_000,
    category: "transport",
    day: 4,
    hour: 10,
    payerId: "karan",
  },
];

/** Participants come from membership times (the late-joiner rule), split equally. */
export const SAMPLE_EXPENSES = raw.map((e) => {
  const occurredAt = at(e.day, e.hour);
  return {
    ...e,
    status: "actual" as const,
    occurredAt: new Date(occurredAt).toISOString(),
    allocations: splitEqual(
      e.amount,
      defaultParticipants(SAMPLE_MEMBERS, occurredAt),
    ),
  } satisfies AnalyticsExpense & { day: number };
});

export const SAMPLE_TRIP_DAYS = 6;
export const sampleBalances = computeBalances(SAMPLE_EXPENSES);
export const sampleTransfers = suggestTransfers(sampleBalances);
export const sampleAnalytics = tripAnalytics(SAMPLE_EXPENSES);
/** Every trip day 1–6 (analytics stops at the last expense; the trip runs to Day 6). */
export const sampleByDay = Array.from({ length: SAMPLE_TRIP_DAYS }, (_, i) => {
  const day = new Date(SAMPLE_START + i * DAY).toISOString().slice(0, 10);
  return {
    day,
    amount: sampleAnalytics.byDay.find((d) => d.day === day)?.amount ?? 0,
    label: `Day ${i + 1}`,
  };
});
