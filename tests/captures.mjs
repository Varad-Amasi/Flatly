import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const { accounts, password, s } = JSON.parse(
  readFileSync(".local-fixture.json"),
);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    baseURL: "http://127.0.0.1:5173",
    viewport: { width: 1120, height: 960 },
    deviceScaleFactor: 1.5,
  });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto("/login");
  await p.getByLabel("Email").fill(accounts.Varad.email);
  await p.getByLabel("Password").fill(password);
  await p.keyboard.press("Enter");
  await p.getByText(/Flat 302/).click();
  await p.waitForURL("/s/" + s);
  await p.getByRole("navigation").getByText("Expenses").click();
  await p.getByText("Books").first().waitFor();
  async function panel(locator, name) {
    await locator.evaluate((el) => {
      el.style.cssText +=
        ";width:600px;min-height:390px;max-width:600px;box-sizing:border-box;padding:36px;margin:auto;background:var(--surface)";
    });
    await p.waitForTimeout(300);
    await locator.screenshot({ path: "public/" + name + ".png" });
  }
  await p.locator("summary").first().click();
  await panel(
    p.locator("article").filter({ hasText: "Expense history" }),
    "expenses",
  );
  await p.getByText("Record payment").click();
  await panel(p.getByRole("dialog"), "payments");
  await p.keyboard.press("Escape");
  await p.getByRole("navigation").getByText("Chores").click();
  await panel(
    p.locator("article").filter({ hasText: "Clean kitchen" }),
    "chores",
  );
} finally {
  await browser.close();
}
