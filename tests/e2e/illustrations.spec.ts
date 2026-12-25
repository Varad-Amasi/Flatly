import { expect, test } from "@playwright/test";

test("each account and household page loads its own illustration", async ({ page }) => {
  let database: unknown;
  await page.route("**/__flatly_db", async (route) => {
    if (route.request().method() === "PUT") {
      database = route.request().postDataJSON();
      await route.fulfill({ json: { ok: true } });
      return;
    }
    if (database) await route.fulfill({ json: database });
    else await route.fulfill({ status: 200, body: "" });
  });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });

  async function expectIllustration(scene: string) {
    const image = page.locator(`img[src="/illustrations/${scene}.webp"]:visible`);
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }

  for (const scene of ["login", "join", "register"]) {
    await page.goto("/" + scene);
    await expectIllustration(scene);
  }
  await page.getByLabel("Email").fill("flatmate@example.com");
  await page.getByLabel("Password").fill("FlatlyTest123");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Display name").fill("Flatmate");
  await page.getByRole("button", { name: "Register" }).click();
  await expectIllustration("spaces");
  await page.getByLabel("New space name").fill("Flat 302");
  await page.getByRole("button", { name: "Create your space" }).click();
  await expectIllustration("overview");
  const home = page.url();

  for (const scene of ["expenses", "chores", "groceries", "members"]) {
    await page.goto(home + "/" + scene);
    await expectIllustration(scene);
  }

  await page.goto(home + "/expenses");
  await page.setViewportSize({ width: 360, height: 400 });
  await page.getByRole("button", { name: "Add expense" }).click();
  const save = page.getByRole("button", { name: "Save expense" });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
});
