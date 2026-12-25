import { test, expect, type Page } from "@playwright/test";
const password = "LocalTest_" + crypto.randomUUID();
async function register(p: Page, name: string) {
  await p.goto("/register");
  await p.getByLabel("Email").fill(crypto.randomUUID() + "@example.com");
  await p.getByLabel("Password").fill(password);
  await p.getByRole("button", { name: "Continue", exact: true }).click();
  await p.getByLabel("Display name").fill(name);
  await p.getByRole("button", { name: "Register" }).click();
  await expect(p.getByText("Your spaces")).toBeVisible({ timeout: 10000 });
}
async function add(p: Page, name: string) {
  await p.getByRole("button", { name, exact: true }).click();
}
test("Flat 302 collaboration", async ({ browser }) => {
  test.setTimeout(120000);
  const a = await browser.newPage(),
    b = await browser.newPage({ viewport: { width: 360, height: 740 } }),
    out = await browser.newPage();
  for (const p of [a, b])
    await p.addInitScript(() => {
      window.addEventListener("flatly-success", (e) => {
        const key = (e as CustomEvent).detail;
        sessionStorage.setItem(
          key,
          String(Number(sessionStorage.getItem(key)) + 1),
        );
      });
    });
  await register(a, "Ved");
  await a.getByLabel("New space name").fill("Flat 302");
  await add(a, "Create your space");
  await expect(a.getByText("Good ", { exact: false })).toBeVisible();
  const home = a.url();
  await expect(a.locator(".confirmation")).toContainText("first space");
  await a.getByLabel("Invite", { exact: true }).click();
  await expect(a.getByText("Create invite link")).toBeVisible();
  await add(a, "Create invite link");
  await add(a, "Revoke all invites");
  await expect(a.getByText("Invitations revoked.")).toBeVisible();
  await a.getByText("1 member", { exact: true }).click();
  await add(a, "Create invite link");
  const link = await a.getByLabel("Invite link").inputValue();
  await b.goto(link);
  await b.getByText("Create account").click();
  const email = crypto.randomUUID() + "@example.com";
  await b.getByLabel("Email").fill(email);
  await b.getByLabel("Password").fill(password);
  await add(b, "Continue");
  await b.getByLabel("Display name").fill("Varad");
  await add(b, "Register");
  await add(b, "Join space");
  await expect(b.getByText("2 members")).toBeVisible();
  expect(await b.evaluate(() => sessionStorage.getItem("onboard"))).toBe("1");
  await expect(a.getByText("2 members")).toBeVisible({ timeout: 10000 });
  await a.reload();
  await expect(a.getByText("Varad", { exact: false })).toBeVisible();
  await b.reload();
  await b.getByText("2 members").click();
  await expect(b.getByText("Ved", { exact: false })).toBeVisible();
  for (const name of ["Tanvi", "Dev"]) {
    const p = await browser.newPage();
    await register(p, name);
    await add(a, "Create invite link");
    await expect(a.getByLabel("Invite link")).toBeVisible();
    await p.goto(await a.getByLabel("Invite link").inputValue());
    await add(p, "Join space");
    await expect(p.getByText("All settled")).toBeVisible();
    await p.close();
  }
  await expect(a.getByText("4 members")).toBeVisible();
  await register(out, "Outsider");
  await out.goto(home);
  await expect(out.getByText(/Space unavailable/)).toBeVisible();
  await expect(out.getByText("Flat 302")).toHaveCount(0);
  await a.goto(home);
  await b.goto(home);
  await add(a, "Add expense");
  await a.getByLabel("Description").fill("Groceries");
  await a.getByLabel("Amount").fill("1200");
  await add(a, "Save expense");
  await expect(a.getByText("₹900")).toBeVisible();
  await expect(b.getByText("₹300")).toBeVisible({ timeout: 10000 });
  await b.getByText("Expenses", { exact: true }).click();
  await add(b, "Record payment");
  await b.getByLabel("Amount").fill("100");
  await add(b, "Confirm ₹100 paid to Ved");
  await expect(b.getByText("You owe Ved ₹200")).toBeVisible();
  expect(await b.evaluate(() => sessionStorage.getItem("settled"))).toBeNull();
  await expect(a.getByText("₹800")).toBeVisible({ timeout: 10000 });
  await b.getByText("Home", { exact: true }).click();
  await add(a, "Add chore");
  await a.getByLabel("Title").fill("Clean kitchen");
  await a.getByLabel("Assigned to").selectOption({ label: "Varad · 0 open" });
  await add(a, "Save chore");
  const chore = b.getByRole("checkbox", { name: /Clean kitchen/ });
  await expect(chore).toBeVisible();
  await b.route("**/rest/v1/chores*", async (route) => {
    if (route.request().method() === "PATCH")
      return route.fulfill({
        status: 403,
        json: { message: "Chore update failed" },
      });
    await route.continue();
  });
  await chore.click();
  await expect(b.getByRole("alert")).toContainText("Chore update failed");
  await expect(chore).not.toBeChecked();
  await b.unroute("**/rest/v1/chores*");
  await chore.click();
  await expect(a.getByText("All caught up for today")).toBeVisible({
    timeout: 10000,
  });
  await add(a, "Add grocery");
  await a.getByLabel("Item name").fill(" Milk ");
  await a.getByLabel("Planned buyer").selectOption({ label: "Ved" });
  await add(a, "Add item");
  const milk = b.getByRole("checkbox", { name: /Milk/ });
  await expect(milk).toBeVisible();
  await b.route("**/rest/v1/grocery_items*", async (r) => {
    if (r.request().method() === "PATCH")
      return r.fulfill({
        status: 403,
        json: { message: "Purchase unavailable" },
      });
    await r.continue();
  });
  await milk.click();
  await expect(b.getByRole("alert")).toContainText("Purchase unavailable");
  await expect(milk).not.toBeChecked();
  await b.unroute("**/rest/v1/grocery_items*");
  await milk.click();
  await expect(a.getByText("Nothing to buy")).toBeVisible({ timeout: 10000 });
  for (const p of [a, b]) {
    await p.getByRole("navigation").getByText("Groceries").click();
    await p.reload();
    await expect(p.getByText(/Bought by Varad/)).toBeVisible();
    await p.getByRole("navigation").getByText("Home").click();
    await expect(p.getByText(p === a ? "₹800" : "₹200")).toBeVisible();
  }
  await b.getByRole("navigation").getByText("Groceries").click();
  await b.getByRole("checkbox", { name: /Milk/ }).click();
  await expect(a.getByText("Milk", { exact: true })).toBeVisible();
  await b.getByLabel("Item name").fill("  ");
  await add(b, "Add item");
  await expect(b.getByRole("alert")).toContainText("Enter an item name");
  await b.getByLabel("Item name").fill(" milk ");
  await add(b, "Add item");
  await expect(b.getByRole("alert")).toContainText("already on the list");
  await a.getByRole("navigation").getByText("Groceries").click();
  await add(a, "Edit Milk");
  await add(b, "Edit Milk");
  await b.getByRole("dialog").getByLabel("Quantity").fill("1 L");
  await add(b, "Save changes");
  await expect(a.getByText("1 L")).toBeVisible();
  await add(a, "Save changes");
  await expect(a.getByRole("alert")).toContainText("quantity 1 L");
  await add(a, "Load latest");
  await expect(a.getByRole("dialog").getByLabel("Quantity")).toHaveValue("1 L");
  await a.getByRole("dialog").getByLabel("Quantity").fill("2 L");
  await add(a, "Save changes");
  await expect(b.getByText("2 L")).toBeVisible();
  await a.getByRole("navigation").getByText("Home").click();
  await expect(a.getByText("₹800")).toBeVisible();
  await b.getByRole("navigation").getByText("Chores").click();
  await b.getByRole("checkbox", { name: /Clean kitchen/ }).click();
  await expect(a.getByText("Clean kitchen")).toBeVisible();
  await a.getByRole("navigation").getByText("Chores").click();
  await add(a, "Edit Clean kitchen");
  await a.getByLabel("Title").fill("Old proposal");
  await add(b, "Edit Clean kitchen");
  await b.getByLabel("Assigned to").selectOption({ label: "Ved · 0 open" });
  await b.getByLabel("Due date").fill("2020-01-01");
  await add(b, "Save chore");
  await expect(a.getByText(/Overdue · 2020/)).toBeVisible();
  await add(a, "Save chore");
  await expect(a.getByRole("alert")).toContainText("due 2020-01-01");
  await expect(a.getByLabel("Title")).toHaveValue("Old proposal");
  await add(a, "Load latest");
  await expect(a.getByLabel("Title")).toHaveValue("Clean kitchen");
  await expect(a.getByLabel("Due date")).toHaveValue("2020-01-01");
  await add(a, "Save chore");
  await a.getByRole("navigation").getByText("Home").click();
  await expect(a.getByText(/Overdue/)).toBeVisible();
  await add(b, "Mine");
  await expect(b.getByText("Clean kitchen")).toHaveCount(0);
  await b.getByText("Flat 302").click();
  await add(b, "Sign out");
  await b.getByLabel("Email").fill(email);
  await b.getByLabel("Password").fill(password);
  await add(b, "Sign in");
  await expect(b.getByText(/Flat 302/)).toBeVisible();
  await a.getByText("Flat 302").click();
  await a.getByLabel("New space name").fill("Other space");
  await add(a, "Create your space");
  await expect(a.getByText("Other space")).toBeVisible();
  const other = a.url();
  expect(await a.evaluate(() => sessionStorage.getItem("onboard"))).toBe("1");
  await a.goto(home);
  await expect(a.getByText("₹800")).toBeVisible();
  await a.route("**/rest/v1/rpc/household_ledger*", async (route) => {
    if (route.request().postDataJSON().s === home.split("/").pop()!)
      await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await a.evaluate(() => window.dispatchEvent(new Event("focus")));
  await a.getByText("Flat 302").click();
  await a.getByText(/Other space/).click();
  await expect(a).toHaveURL(other);
  await expect(a.getByText("₹0")).toHaveCount(2);
  await a.waitForTimeout(1500);
  await expect(a.getByText("₹800")).toHaveCount(0);
  await b.goto(home + "/expenses");
  await b.getByText("Groceries · ₹1,200").click();
  await expect(b.locator("details[open] .row")).toHaveCount(4);
  await add(b, "Record payment");
  await b.getByLabel("Amount").fill("201");
  await add(b, "Confirm ₹201 paid to Ved");
  await expect(b.getByRole("alert")).toContainText("exceeds");
  expect(await b.evaluate(() => sessionStorage.getItem("settled"))).toBeNull();
  await b.getByLabel("Amount").fill("200");
  await add(b, "Confirm ₹200 paid to Ved");
  await expect(b.locator(".confirmation")).toContainText("debts are paid");
  await expect(b.locator(".burst.small")).toHaveAttribute(
    "data-state",
    "formed",
  );
  await b.reload();
  await expect(b.getByText("All settled")).toBeVisible();
  expect(await b.evaluate(() => sessionStorage.getItem("settled"))).toBe("1");
  await expect(b.locator(".confirmation")).toHaveCount(0);
  await add(b, "Add expense");
  await b.getByLabel("Description").fill("Internet");
  await b.getByLabel("Amount").fill("500");
  await b.getByLabel("Split").selectOption("custom");
  for (const n of ["Varad", "Dev"])
    await b.getByRole("checkbox", { name: n }).uncheck();
  await b.getByLabel("Ved share").fill("200");
  await b.getByLabel("Tanvi share").fill("250");
  await add(b, "Save expense");
  await expect(b.getByRole("alert")).toContainText("₹50 still unallocated");
  await b.getByLabel("Tanvi share").fill("300");
  await add(b, "Save expense");
  await expect(b.getByText("Ved owes you ₹200")).toBeVisible();
  await expect(b.getByText("Tanvi owes you ₹300")).toBeVisible();
  await Promise.all([a.close(), b.close(), out.close()]);
});
