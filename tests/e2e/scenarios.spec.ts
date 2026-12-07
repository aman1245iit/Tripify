import { execSync } from "node:child_process";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Evaluation edge cases, through the real UI on the local Supabase stack.
// Asha (Admin), Bala (whole trip), Chitra (joins 2 days ago), Dev (left 4 days ago).

const s = JSON.parse(
  (() => {
    const out = execSync("npx supabase status -o json", { encoding: "utf8" });
    return out.slice(out.indexOf("{"));
  })(),
);
const TEST_PW = "e2e-password-123"; // throwaway accounts on the local Docker stack only
const run = Date.now();
const email = (n: string) => `${n}-${run}@test.local`;
const DAY = 86_400_000;

type Person = { name: string; id: string; db: SupabaseClient };
const people: Record<string, Person> = {};
let tripId = "";

async function signUp(name: string): Promise<Person> {
  const db = createClient(s.API_URL, s.PUBLISHABLE_KEY ?? s.ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await db.auth.signUp({
    email: email(name),
    password: TEST_PW,
  });
  if (error || !data.user) throw error ?? new Error("no user");
  await db.from("users").update({ display_name: name }).eq("id", data.user.id);
  return { name, id: data.user.id, db };
}

async function rpc<T>(p: Person, fn: string, args: object): Promise<T> {
  const { data, error } = await p.db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

async function login(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email(name));
  await page.getByLabel("Password", { exact: true }).fill(TEST_PW);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  return page;
}

const localInput = (ms: number) => {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

test.describe.configure({ mode: "serial", timeout: 180_000 });

test.beforeAll(async () => {
  for (const n of ["Asha", "Bala", "Chitra", "Dev"])
    people[n] = await signUp(n);
  const { Asha, Bala, Chitra, Dev } = people;
  tripId = await rpc<string>(Asha, "create_trip", {
    p_name: "Rajasthan",
    p_origin: "Delhi",
    p_destination: "Jaipur",
    p_start_date: "2026-11-20",
    p_end_date: "2026-12-31",
    p_base_currency: "INR",
  });
  const code = await rpc<string>(Asha, "get_or_create_invitation", {
    p_trip_id: tripId,
  });
  for (const p of [Bala, Chitra, Dev])
    await rpc(p, "join_trip", { p_code: code });
  const { data: ms } = await Asha.db
    .from("trip_memberships")
    .select("id, user_id")
    .eq("trip_id", tripId);
  const now = Date.now();
  for (const m of ms!) {
    const joined = m.user_id === Chitra.id ? now - 2 * DAY : now - 10 * DAY;
    const left = m.user_id === Dev.id ? new Date(now - 4 * DAY) : null;
    await rpc(Asha, "edit_membership_times", {
      p_membership_id: m.id,
      p_joined_at: new Date(joined).toISOString(),
      p_left_at: left?.toISOString() ?? null,
    });
  }
});

test("expense form: mid-trip joiner and early leaver, uneven split, balances", async ({
  browser,
}) => {
  const page = await login(browser, "Asha");
  await page.goto(`/trips/${tripId}/expenses/new`);
  const box = (n: string) =>
    page.getByRole("checkbox", { name: new RegExp(n) });

  // Now: Chitra is on the trip, Dev has left.
  await expect(box("Chitra")).toBeChecked();
  await expect(box("Dev")).not.toBeChecked();
  await expect(page.getByText("Not on the trip at this time")).toHaveCount(1);

  // Five days ago: Chitra had not joined yet, Dev was there.
  await page.locator("#occurred_at").fill(localInput(Date.now() - 5 * DAY));
  await expect(box("Chitra")).not.toBeChecked();
  await expect(box("Dev")).toBeChecked();

  // Back to now; ₹10.00 among three does not divide evenly.
  await page.locator("#occurred_at").fill(localInput(Date.now() - 60_000));
  await expect(box("Chitra")).toBeChecked();
  await page.locator("#title").fill("Dinner");
  await page.locator("#amount").fill("10");
  await expect(page.getByText("₹3.34")).toHaveCount(1);
  await expect(page.getByText("₹3.33")).toHaveCount(2);
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page).not.toHaveURL(/\/new/);

  const { data: rows } = await people.Asha.db
    .from("expenses")
    .select("base_amount, expense_allocations(user_id, base_amount)")
    .eq("trip_id", tripId)
    .eq("title", "Dinner")
    .single();
  const alloc = rows!.expense_allocations as {
    user_id: string;
    base_amount: number;
  }[];
  expect(alloc.reduce((t, a) => t + a.base_amount, 0)).toBe(1000);
  expect(alloc.map((a) => a.user_id)).not.toContain(people.Dev.id);

  // Payer in the split: Asha is owed 6.66 or 6.67 (never 10); two people pay her.
  await page.goto(`/trips/${tripId}/balances`);
  const pays = page.getByLabel("pays");
  await expect(pays).toHaveCount(2);
  await expect(
    page.getByRole("cell", { name: /^Gets back ₹6\.6[67]$/ }),
  ).toHaveCount(1);

  // Circular debt A->B->C->A of ₹50 each changes nothing in the settlement.
  const { Asha, Bala, Chitra } = people;
  const at = new Date(Date.now() - 3_600_000).toISOString();
  for (const [payer, ower] of [
    [Asha, Bala],
    [Bala, Chitra],
    [Chitra, Asha],
  ])
    await rpc(payer, "create_expense", {
      p_trip_id: tripId,
      p_request_id: crypto.randomUUID(),
      p_expense: {
        title: "Loop",
        category: "other",
        occurred_at: at,
        payer_id: payer.id,
        payer_override: false,
        amount: 5000,
        currency: "INR",
        base_amount: 5000,
        split_method: "exact",
        status: "actual",
        allocations: [
          {
            user_id: ower.id,
            amount: 5000,
            base_amount: 5000,
            override: false,
          },
        ],
      },
    });
  await page.reload();
  await expect(pays).toHaveCount(2);
  await expect(
    page.getByRole("cell", { name: /^Gets back ₹6\.6[67]$/ }),
  ).toHaveCount(1);
  await expect(page.getByRole("listitem").filter({ has: pays })).toHaveText([
    /₹3\.3[34]/,
    /₹3\.3[34]/,
  ]);
});

test("itinerary: insert between stops and change a leg's mode, seen by others", async ({
  browser,
}) => {
  const page = await login(browser, "Asha");
  await page.goto(`/trips/${tripId}/itinerary`);
  const addStop = async (trigger: string, name: string, nth = 0) => {
    await page.getByRole("button", { name: trigger }).nth(nth).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Place").fill(name);
    await dialog.getByRole("button", { name: "Add stop" }).click();
    const added = page.getByRole("heading", { name });
    // Right after another save the page may not have the new route yet: the dialog
    // refreshes it, and pressing Add again goes through.
    await expect(added.or(dialog.getByRole("alert"))).toBeVisible();
    if (!(await added.isVisible())) {
      await page.waitForTimeout(3000);
      await dialog.getByRole("button", { name: "Add stop" }).click();
    }
    await expect(added).toBeVisible();
  };
  await addStop("Add first stop", "Delhi");
  await addStop("Add stop", "Jaipur");
  await page.getByLabel("Transport from Delhi to Jaipur").selectOption("train");
  await expect(page.getByLabel("Transport from Delhi to Jaipur")).toHaveValue(
    "train",
  );
  await addStop("Insert stop here", "Agra");

  const order = page.locator("ol > li h3");
  await expect(order).toHaveText([/Delhi/, /Agra/, /Jaipur/]);
  await page.getByLabel("Transport from Agra to Jaipur").selectOption("bus");
  await page.reload();
  await expect(page.getByLabel("Transport from Agra to Jaipur")).toHaveValue(
    "bus",
  );

  const bala = await login(browser, "Bala");
  await bala.goto(`/trips/${tripId}/itinerary`);
  await expect(bala.locator("ol > li h3")).toHaveText([
    /Delhi/,
    /Agra/,
    /Jaipur/,
  ]);
  await expect(bala.getByLabel("Transport from Agra to Jaipur")).toHaveValue(
    "bus",
  );
});

test("two people edit the same expense at the same time: no lost update", async ({
  browser,
}) => {
  const { Bala } = people;
  const expenseId = await rpc<string>(Bala, "create_expense", {
    p_trip_id: tripId,
    p_request_id: crypto.randomUUID(),
    p_expense: {
      title: "Taxi",
      category: "transport",
      occurred_at: new Date(Date.now() - 3_600_000).toISOString(),
      payer_id: Bala.id,
      payer_override: false,
      amount: 40000,
      currency: "INR",
      base_amount: 40000,
      split_method: "equal",
      status: "actual",
      allocations: [
        {
          user_id: Bala.id,
          amount: 40000,
          base_amount: 40000,
          override: false,
        },
      ],
    },
  });
  const edit = `/trips/${tripId}/expenses/${expenseId}/edit`;
  const asha = await login(browser, "Asha");
  const bala = await login(browser, "Bala");
  await asha.goto(edit);
  await bala.goto(edit);
  await expect(asha.locator("#title")).toHaveValue("Taxi");
  await expect(bala.locator("#title")).toHaveValue("Taxi");

  await bala.locator("#title").fill("Taxi (Bala)");
  await bala.getByRole("button", { name: "Save changes" }).click();
  await expect(bala).not.toHaveURL(/\/edit/, { timeout: 90_000 }); // first dev compile
  await asha.waitForTimeout(3000); // let the live refresh reach Asha's open form

  await asha.locator("#title").fill("Taxi (Asha)");
  await asha.getByRole("button", { name: "Save changes" }).click();
  await expect(asha.locator("form").getByRole("alert")).toContainText(
    "Someone else changed this",
  );
  const { data } = await Bala.db
    .from("expenses")
    .select("title")
    .eq("id", expenseId)
    .single();
  expect(data!.title).toBe("Taxi (Bala)");
});

test("two people edit the same stop at the same time: no lost update", async ({
  browser,
}) => {
  const asha = await login(browser, "Asha");
  const bala = await login(browser, "Bala");
  for (const p of [asha, bala]) {
    await p.goto(`/trips/${tripId}/itinerary`);
    await p.getByRole("button", { name: "Edit" }).nth(1).click(); // Agra
    await expect(p.getByRole("dialog").getByLabel("Place")).toHaveValue("Agra");
  }
  await bala.getByRole("dialog").getByLabel("Place").fill("Agra (Bala)");
  await bala.getByRole("button", { name: "Save stop" }).click();
  await expect(
    bala.getByRole("heading", { name: "Agra (Bala)" }),
  ).toBeVisible();
  await asha.waitForTimeout(3000);

  await asha.getByRole("dialog").getByLabel("Place").fill("Agra (Asha)");
  await asha.getByRole("button", { name: "Save stop" }).click();
  await expect(asha.getByRole("dialog").getByRole("alert")).toContainText(
    "Someone else changed this",
  );
  await bala.reload();
  await expect(bala.locator("ol > li h3")).toHaveText([
    /Delhi/,
    /Agra \(Bala\)/,
    /Jaipur/,
  ]);
});
