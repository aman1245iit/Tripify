import { io } from "next/cache";
import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { card } from "@/components/ui/styles";
import { currencyOptions } from "@/lib/currencies";
import { memberDirectory } from "@/server/expenses";
import { aiEnabled } from "@/server/gemini";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

export default async function NewExpensePage({
  params,
}: PageProps<"/trips/[tripId]/expenses/new">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, userId, isAdmin, isActiveMember, canChange } = access;

  if (!canChange) {
    return (
      <p className={`${card} text-sm text-text-secondary`}>
        {isActiveMember
          ? "This trip is closed, so expenses can't be added."
          : "You left this trip, so you can't add expenses. Rejoin with an invite link to add more."}
      </p>
    );
  }

  const { members, finance } = memberDirectory(
    await listMemberPeriods(trip.id),
  );
  await io();
  return (
    <section className={card} aria-labelledby="new-expense">
      <h2 id="new-expense" className="mb-5 text-lg font-semibold text-text">
        Add expense
      </h2>
      <ExpenseForm
        tripId={trip.id}
        baseCurrency={trip.base_currency}
        currencies={currencyOptions()}
        members={members}
        periods={finance}
        isAdmin={isAdmin}
        userId={userId}
        nowIso={new Date().toISOString()}
        canScan={aiEnabled()}
      />
    </section>
  );
}
