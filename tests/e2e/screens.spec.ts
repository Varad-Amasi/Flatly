import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("dashboard screenshots and mobile keyboard", async ({ page: p }) => {
  test.skip(!process.env.FLATLY_SCREENSHOTS, "Needs dashboard fixture");
  const { accounts, password, s } = JSON.parse(
    readFileSync(".local-fixture.json", "utf8"),
  );
  await p.goto("/login");
  await p.getByLabel("Email").fill(accounts.Varad.email);
  await p.getByLabel("Password").fill(password);
  await p.keyboard.press("Enter");
  await p.getByText(/Flat 302/).click();
  await expect(p).toHaveURL("/s/" + s);
  await expect(p.locator(".totals").getByText("₹1,200")).toBeVisible();
  await expect(p.locator(".totals").getByText("₹450")).toBeVisible();
  await p.evaluate(() => document.fonts.ready);
  for (const width of [1440, 768, 360]) {
    await p.setViewportSize({ width, height: width === 360 ? 980 : 960 });
    await p.screenshot({
      path: "test-results/home-" + width + ".png",
      fullPage: true,
    });
    expect(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBeTruthy();
  }
  await p.getByText("Add expense").click();
  await p.setViewportSize({ width: 360, height: 400 });
  await p.getByLabel("Description").fill("Tea");
  await p.getByLabel("Amount").fill("100");
  await p.getByLabel("Split").selectOption("custom");
  await p.getByLabel("Ved share").fill("50");
  await p.getByLabel("Varad share").fill("10");
  await p.getByLabel("Tanvi share").fill("10");
  await p.getByLabel("Dev share").fill("10");
  await p.getByText("Save expense").click();
  await expect(p.getByRole("alert")).toHaveText("₹20 still unallocated");
  await expect(p.getByLabel("Description")).toHaveValue("Tea");
  await p.keyboard.press("Escape");
});
