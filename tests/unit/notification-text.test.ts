import { describe, expect, it } from "vitest";
import { notificationText } from "../../lib/notification-text";

describe("notificationText", () => {
  it("words each event", () => {
    expect(
      notificationText({
        kind: "expense_added",
        actor: "Neha",
        expense: "Dinner",
      }),
    ).toBe("Neha added “Dinner”, which includes you.");
    expect(
      notificationText({
        kind: "expense_cancelled",
        actor: "Aman",
        expense: null,
      }),
    ).toBe("Aman cancelled an expense.");
    expect(
      notificationText({
        kind: "payment_recorded",
        actor: "Aman",
        payment: { from: "you", to: "Aman", amount: "₹100.00" },
      }),
    ).toBe("Aman recorded that you paid Aman ₹100.00.");
    expect(
      notificationText({
        kind: "payment_undone",
        actor: "Aman",
        payment: { from: "you", to: "Aman", amount: "₹100.00" },
      }),
    ).toBe("Aman undid the payment of ₹100.00 from you to Aman.");
    expect(notificationText({ kind: "member_joined", actor: "Kiran" })).toBe(
      "Kiran joined the trip.",
    );
    expect(notificationText({ kind: "trip_reopened", actor: "Aman" })).toBe(
      "Aman reopened the trip.",
    );
  });
});
