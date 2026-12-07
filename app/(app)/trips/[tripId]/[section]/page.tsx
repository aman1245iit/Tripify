import { ChartPie, Receipt, Route, Scale } from "lucide-react";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";

// shortcut: placeholders until each feature's phase (itinerary 7, expenses 5, balances 6, analytics 8).
const SECTIONS = {
  itinerary: {
    icon: Route,
    title: "Itinerary is coming soon",
    text: "Plan stops, routes and travel modes here.",
  },
  expenses: {
    icon: Receipt,
    title: "Expenses are coming soon",
    text: "Record who paid and how costs are split.",
  },
  balances: {
    icon: Scale,
    title: "Balances are coming soon",
    text: "See who owes whom and settle up.",
  },
  analytics: {
    icon: ChartPie,
    title: "Analytics are coming soon",
    text: "Totals, categories and spending trends.",
  },
} as const;

export default async function TripSectionPage({
  params,
}: PageProps<"/trips/[tripId]/[section]">) {
  const { section } = await params;
  const s = SECTIONS[section as keyof typeof SECTIONS];
  if (!s) notFound();
  return (
    <EmptyState icon={s.icon} title={s.title}>
      {s.text}
    </EmptyState>
  );
}
