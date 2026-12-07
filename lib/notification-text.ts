// Wording for in-app notifications (docs/DECISIONS.md "Notification events").
export type NotificationKind =
  | "expense_added"
  | "expense_updated"
  | "expense_cancelled"
  | "expense_restored"
  | "payment_recorded"
  | "payment_undone"
  | "member_joined"
  | "member_left"
  | "trip_closed"
  | "trip_reopened";

export type NotificationFacts = {
  kind: NotificationKind;
  actor: string; // display name of who did it
  expense?: string | null; // expense title
  payment?: { from: string; to: string; amount: string } | null; // names as seen by the reader ("you")
};

export function notificationText(n: NotificationFacts): string {
  const e = n.expense ? `“${n.expense}”` : "an expense";
  const p = n.payment;
  switch (n.kind) {
    case "expense_added":
      return `${n.actor} added ${e}, which includes you.`;
    case "expense_updated":
      return `${n.actor} changed ${e}.`;
    case "expense_cancelled":
      return `${n.actor} cancelled ${e}.`;
    case "expense_restored":
      return `${n.actor} restored ${e}.`;
    case "payment_recorded":
      return p
        ? `${n.actor} recorded that ${p.from} paid ${p.to} ${p.amount}.`
        : `${n.actor} recorded a payment.`;
    case "payment_undone":
      return p
        ? `${n.actor} undid the payment of ${p.amount} from ${p.from} to ${p.to}.`
        : `${n.actor} undid a payment.`;
    case "member_joined":
      return `${n.actor} joined the trip.`;
    case "member_left":
      return `${n.actor} left the trip.`;
    case "trip_closed":
      return `${n.actor} closed the trip.`;
    case "trip_reopened":
      return `${n.actor} reopened the trip.`;
  }
}
