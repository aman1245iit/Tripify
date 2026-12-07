import { io } from "next/cache";
import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { card } from "@/components/ui/styles";
import { currencyOptions } from "@/lib/currencies";
import { getExpense, memberDirectory } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

export default async function EditExpensePage({
  params,
  searchParams,
}: PageProps<"/trips/[tripId]/expenses/[expenseId]/edit">) {
  const { tripId, expenseId } = await params;
  const markActual = (await searchParams).actual === "1";
  const [access, expense] = await Promise.all([
    getTripAccess(tripId),
    getExpense(expenseId),
  ]);
  if (!access || !expense || expense.trip_id !== access.trip.id) notFound();
  const { trip, userId, isAdmin, canChange } = access;

  const canEdit = canChange && (isAdmin || expense.payer_id === userId);
  if (!canEdit || expense.cancelled_at) {
    return (
      <p className={`${card} text-sm text-text-secondary`}>
        {expense.cancelled_at
          ? "This expense is cancelled. Restore it before editing."
          : trip.status === "closed"
            ? "This trip is closed, so expenses can't be edited."
            : "Only the person who paid or a trip Admin can edit this expense."}
      </p>
    );
  }

  const { members, finance } = memberDirectory(
    await listMemberPeriods(trip.id),
  );
  await io();
  return (
    <section className={card} aria-labelledby="edit-expense">
      <h2 id="edit-expense" className="mb-5 text-lg font-semibold text-text">
        {markActual ? "Mark as paid" : "Edit expense"}
      </h2>
      {markActual && (
        <p className="-mt-3 mb-5 text-sm text-text-secondary">
          Check the final amount and who shares it. After saving it counts in
          balances.
        </p>
      )}
      <ExpenseForm
        tripId={trip.id}
        baseCurrency={trip.base_currency}
        currencies={currencyOptions()}
        members={members}
        periods={finance}
        isAdmin={isAdmin}
        userId={userId}
        nowIso={new Date().toISOString()}
        expense={expense}
        markActual={markActual && expense.status === "planned"}
      />
    </section>
  );
}
