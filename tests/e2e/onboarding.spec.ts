import { expect, test, type Page } from "@playwright/test";

const password = "FlatlyTest123";

async function register(page: Page, email: string, name: string, avatar?: string, task?: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Set up your profile" })).toBeFocused();
  await page.getByLabel("Display name").fill(name);
  if (avatar) await page.locator(".avatar-option").filter({ hasText: avatar }).click();
  if (task) await page.locator(".first-task-picker label").filter({ hasText: task }).click();
  await page.getByRole("button", { name: "Register" }).click();
}

test("mobile onboarding saves shared avatars and guides the chosen real task", async ({ browser, baseURL }) => {
  const options = {
    baseURL,
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    reducedMotion: "reduce" as const,
  };
  const ownerContext = await browser.newContext(options);
  const memberContext = await browser.newContext(options);
  const outsiderContext = await browser.newContext(options);
  let database: unknown;
  for (const context of [ownerContext, memberContext, outsiderContext]) {
    await context.route("**/__flatly_db", async (route) => {
      if (route.request().method() === "PUT") {
        database = route.request().postDataJSON();
        await route.fulfill({ json: { ok: true } });
      } else if (database) {
        await route.fulfill({ json: database });
      } else {
        await route.fulfill({ body: "" });
      }
    });
  }
  const owner = await ownerContext.newPage();
  const member = await memberContext.newPage();
  const outsider = await outsiderContext.newPage();
  try {
    await owner.goto("/register");
    await register(owner, "owner@example.com", "Owner", "Chai cup", "Bills");
    await owner.getByLabel("New space name").fill("Onboarding flat");
    await owner.getByRole("button", { name: "Create your space" }).click();
    await expect(owner).toHaveURL(/\/expenses$/);
    const flat = owner.url().replace(/\/expenses$/, "");
    const add = owner.getByRole("button", { name: "Add expense", exact: true });
    await expect(add).toBeFocused();
    await expect(owner.getByRole("heading", { name: "Add a shared bill" })).toBeVisible();
    await add.click();
    await expect(owner.getByText(/review the split, then click Save expense/)).toBeVisible();
    await owner.getByLabel("Description").fill("Wi-Fi");
    await owner.getByLabel("Amount").fill("500");
    await owner.setViewportSize({ width: 360, height: 400 });
    await owner.getByRole("button", { name: "Save expense" }).click();
    await expect(owner.getByRole("heading", { name: "You’re all set" })).toBeVisible();
    await owner.getByRole("button", { name: "Done", exact: true }).click();
    await owner.setViewportSize({ width: 360, height: 640 });

    await owner.getByRole("link", { name: "Invite", exact: true }).click();
    await owner.getByRole("button", { name: "Create invite link" }).click();
    const invite = owner.getByLabel("Invite link");
    await expect(invite).toHaveValue(/#invite=/);
    const inviteUrl = await invite.inputValue();

    await member.goto(inviteUrl);
    await member.getByRole("link", { name: "Create account" }).click();
    await register(member, "member@example.com", "Member", "Houseplant", "Groceries");
    await expect(member).toHaveURL(/\/join$/);
    const code = member.getByLabel("Invite link or code");
    const original = await code.inputValue();
    await code.fill("0".repeat(64));
    await member.getByRole("button", { name: "Join space" }).click();
    await expect(member.getByRole("alert")).toContainText("Invalid or expired");
    await code.fill(original);
    await member.getByRole("button", { name: "Join space" }).click();
    await expect(member).toHaveURL(flat + "/groceries");
    await expect(member.getByRole("heading", { name: "Add something to the list" })).toBeVisible();
    await member.getByLabel("Item name").fill("Oats");
    await expect(member.getByText(/Add a quantity if it helps/)).toBeVisible();
    await member.getByRole("button", { name: "Add item", exact: true }).click();
    await expect(member.getByRole("heading", { name: "You’re all set" })).toBeVisible();
    expect(await member.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    for (const page of [owner, member]) {
      await page.goto(flat + "/members");
      await expect(page.getByText("Owner", { exact: true }).locator("..").locator('[data-avatar="chai"]')).toBeVisible();
      await expect(page.getByText("Member", { exact: true }).locator("..").locator('[data-avatar="plant"]')).toBeVisible();
    }

    await member.getByRole("link", { name: "Home", exact: true }).click();
    await member.getByText("Replay guide", { exact: true }).click();
    await member.locator(".replay-guide").getByRole("link", { name: "Chores" }).click();
    const chore = member.getByRole("button", { name: "Add chore" });
    await expect(chore).toBeFocused();
    await member.keyboard.press("Escape");
    await expect(member.getByRole("button", { name: "Skip guide" })).toHaveCount(0);
    await expect(chore).toBeFocused();
    await member.reload();
    await expect(member.getByRole("button", { name: "Skip guide" })).toHaveCount(0);

    await outsider.goto("/register");
    await register(outsider, "owner@example.com", "Outsider");
    await expect(outsider.getByRole("alert")).toContainText("already exists");
    await outsider.getByRole("button", { name: "Back to account details" }).click();
    await outsider.getByLabel("Email").fill("outsider@example.com");
    await outsider.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(outsider.getByLabel("Display name")).toHaveValue("Outsider");
    await outsider.getByRole("button", { name: "Register" }).click();
    await outsider.getByRole("heading", { name: "Your spaces" }).waitFor();
    await outsider.goto(flat + "/members");
    await expect(outsider.getByRole("alert")).toContainText("Space unavailable");
    await expect(outsider.locator("[data-avatar]")).toHaveCount(0);

    await member.goto("/spaces");
    await member.getByRole("button", { name: "Sign out" }).click();
    await member.getByLabel("Email").fill("member@example.com");
    await member.getByLabel("Password").fill(password);
    await member.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(member).toHaveURL(flat);
    await expect(member.getByRole("button", { name: "Skip guide" })).toHaveCount(0);
    await expect(member.getByText("Replay guide", { exact: true })).toBeVisible();

    // Replay guide -> Quick tour launches the dimmed 4-step Home spotlight tour.
    await member.getByText("Replay guide", { exact: true }).click();
    await member.locator(".replay-guide").getByRole("link", { name: "Quick tour" }).click();
    await expect(member.locator(".tour-scrim")).toBeVisible();
    await expect(member.getByText("Step 1 of 4")).toBeVisible();
    await expect(member.getByRole("heading", { name: "Log your first bill" })).toBeVisible();
    await member.getByRole("button", { name: "Next" }).click();
    await expect(member.getByText("Step 2 of 4")).toBeVisible();
    await expect(member.getByRole("heading", { name: "Track flat chores" })).toBeVisible();
    await member.getByRole("button", { name: "Back" }).click();
    await expect(member.getByText("Step 1 of 4")).toBeVisible();
    await member.getByRole("button", { name: "Skip guide" }).click();
    await expect(member.locator(".tour-overlay")).toHaveCount(0);
  } finally {
    await Promise.all([ownerContext.close(), memberContext.close(), outsiderContext.close()]);
  }
});

test("first login auto-starts the dimmed 4-step home spotlight tour once per user", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  let database: unknown;
  await context.route("**/__flatly_db", async (route) => {
    if (route.request().method() === "PUT") {
      database = route.request().postDataJSON();
      await route.fulfill({ json: { ok: true } });
    } else if (database) {
      await route.fulfill({ json: database });
    } else {
      await route.fulfill({ body: "" });
    }
  });
  const page = await context.newPage();
  try {
    await page.goto("/login");
    await page.getByRole("button", { name: "Fill demo login" }).click();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("link", { name: /Flat 302/ }).click();
    await expect(page).toHaveURL(/\/s\/[^/]+$/);
    await expect(page.locator(".tour-scrim")).toBeVisible();
    await expect(page.getByText("Step 1 of 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Log your first bill" })).toBeVisible();
    await expect(page.getByText("Replay guide", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("Step 2 of 4")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("Step 3 of 4")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("Step 4 of 4")).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.locator(".tour-overlay")).toHaveCount(0);
    await expect(page.getByText("Replay guide", { exact: true })).toBeVisible();

    // Signing out and back in should NOT auto-start the tour again for the same user.
    await page.goto("/spaces");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("button", { name: "Fill demo login" }).click();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/s\/[^/]+$/);
    await expect(page.locator(".tour-overlay")).toHaveCount(0);
    await expect(page.getByText("Replay guide", { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("clicking highlighted features during the home tour advances seamlessly across modals and pages", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  let database: unknown;
  await context.route("**/__flatly_db", async (route) => {
    if (route.request().method() === "PUT") {
      database = route.request().postDataJSON();
      await route.fulfill({ json: { ok: true } });
    } else if (database) {
      await route.fulfill({ json: database });
    } else {
      await route.fulfill({ body: "" });
    }
  });
  const page = await context.newPage();
  try {
    await page.goto("/login");
    await page.getByRole("button", { name: "Fill demo login" }).click();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("link", { name: /Flat 302/ }).click();
    await expect(page.getByText("Step 1 of 4")).toBeVisible();

    // 1. Click Add expense -> opens real modal with inline continuation note; closing resumes at Step 2.
    await page.getByRole("button", { name: "Add expense" }).click();
    const dialog = page.getByRole("dialog", { name: "Add expense" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Try adding a bill")).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("Step 2 of 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Track flat chores" })).toBeVisible();

    // 2. Click Chores nav link -> opens Chores page and advances to Step 3 (Groceries).
    await page.locator('.dock-rail nav a[href$="/chores"]').click();
    await expect(page).toHaveURL(/\/chores$/);
    await expect(page.getByText("Step 3 of 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Share one grocery list" })).toBeVisible();

    // 3. Click Groceries nav link -> opens Groceries page and advances to Step 4 (Invite).
    await page.locator('.dock-rail nav a[href$="/groceries"]').click();
    await expect(page).toHaveURL(/\/groceries$/);
    await expect(page.getByText("Step 4 of 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Invite your flatmates" })).toBeVisible();

    // 4. Click Invite -> opens Members page and displays final summary card with Done.
    await page.locator("header .invite").click();
    await expect(page).toHaveURL(/\/members#invite$/);
    await expect(page.getByRole("heading", { name: "You’re all set!" })).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.locator(".tour-overlay")).toHaveCount(0);
  } finally {
    await context.close();
  }
});
