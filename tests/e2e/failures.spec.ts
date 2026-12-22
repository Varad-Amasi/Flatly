import { test, expect } from "@playwright/test";
test("slow and failed requests, double submit, retry and expired session", async ({
  page: p,
}) => {
  // All network overrides are confined to this test.
  const uid = crypto.randomUUID(),
    s = crypto.randomUUID();
  let attempts = 0,
    offline = true,
    choresOffline = false;
  await p.route("**/auth/v1/token*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      json: {
        access_token: "test-token",
        refresh_token: "test-refresh",
        token_type: "bearer",
        expires_in: 3600,
        user: { id: uid, email: "test@example.com" },
      },
    });
  });
  await p.route("**/rest/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const table = url.pathname.split("/").pop()!;
    if (table === "spaces" && offline)
      return route.fulfill({
        status: 403,
        json: { message: "Space lookup unavailable" },
      });
    if (table === "chores" && choresOffline)
      return route.fulfill({ status: 503, json: { message: "No connection" } });
    if (table === "post_expense") {
      attempts++;
      await new Promise((r) => setTimeout(r, 500));
      return route.fulfill({
        status: 400,
        json: { message: "Expense write unavailable" },
      });
    }
    const map: Record<string, unknown> = {
      household_ledger: [{ expenses: [], shares: [], payments: [] }],
      spaces: [{ id: s, name: "Study flat", timezone: "Asia/Kolkata" }],
      profiles: [{ id: uid, display_name: "Ellie" }],
      memberships: [{ id: uid, space_id: s, user_id: uid, role: "owner" }],
    };
    await route.fulfill({ json: map[table] || [] });
  });
  await p.goto("/login");
  await expect(p.getByLabel("Email")).toBeVisible();
  await p.keyboard.press("Tab");
  await p.keyboard.press("Tab");
  await p.keyboard.press("Tab");
  await expect(p.getByLabel("Email")).toBeFocused();
  await p.keyboard.type("test@example.com");
  await p.keyboard.press("Tab");
  await p.keyboard.type("examplepass");
  await p.keyboard.press("Enter");
  await expect(p.getByRole("alert")).toContainText("Space lookup unavailable");
  offline = false;
  await p.getByText("Retry").click();
  await p.getByText(/Study flat/).click();
  await p.getByText("Add expense").click();
  await p.getByLabel("Description").fill("Shared taxi");
  await p.getByLabel("Amount").fill("250.10");
  await p.locator("dialog form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(p.getByRole("alert")).toContainText("Expense write unavailable");
  expect(attempts).toBe(1);
  await expect(p.getByLabel("Description")).toHaveValue("Shared taxi");
  choresOffline = true;
  await p.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(p.getByText(/Showing the last saved data/)).toBeAttached({
    timeout: 24000,
  });
  await expect(p.getByLabel("Description")).toHaveValue("Shared taxi");
  await p.keyboard.press("Escape");
  choresOffline = false;
  await p.getByText("Retry").click();
  await expect(p.getByText(/Showing the last saved data/)).toHaveCount(0);
  // A broken ledger should not block unrelated household work.
  let ledgerRequests = 0;
  await p.route("**/rest/v1/rpc/household_ledger*", async (route) => {
    ledgerRequests++;
    await route.fulfill({ status: 400, json: { message: "Ledger offline" } });
  });
  await p.goto("/s/" + s + "/groceries");
  await expect(p.getByText("Nothing to buy")).toBeVisible();
  await p.getByRole("navigation").getByText("Chores").click();
  await expect(p.getByText("Upcoming")).toBeVisible();
  expect(ledgerRequests).toBe(0);
  await p.getByRole("navigation").getByText("Expenses").click();
  await expect(p.getByText("Ledger offline")).toBeVisible();
  await p.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.endsWith("-auth-token")) {
        const session = JSON.parse(localStorage.getItem(key)!);
        session.expires_at = 1;
        localStorage.setItem(key, JSON.stringify(session));
      }
  });
  await p.route("**/auth/v1/token*", (r) =>
    r.fulfill({
      status: 400,
      json: { error: "invalid_grant", message: "Refresh token expired" },
    }),
  );
  await p.reload();
  await expect(p.getByLabel("Email")).toBeVisible();
  await expect(p.getByText("Study flat")).toHaveCount(0);
});
