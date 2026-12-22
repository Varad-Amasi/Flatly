import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { accounts, password } = JSON.parse(readFileSync(".local-fixture.json"));
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const port = process.env.PORT || 5173;
const baseURL = "http://127.0.0.1:" + port;
try {
  const p = await browser.newPage({ baseURL });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 100));
  });
  async function matrix(page) {
    for (const mode of ["light", "dark"]) {
      await p.getByLabel("Theme").selectOption(mode);
      for (const width of [360, 390, 768, 1024, 1440, 1920]) {
        await p.setViewportSize({ width, height: width < 760 ? 980 : 960 });
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(260);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          page + " " + width + " overflow",
        );
        if ([360, 768, 1440].includes(width))
          await p.screenshot({
            path:
              "docs/" +
              page +
              "-" +
              width +
              (mode === "dark" ? "-dark" : "") +
              ".png",
          });
      }
    }
  }
  await p.goto("/");
  await p.waitForSelector(".hero");
  await matrix("landing");
  await p.locator(".gallery").scrollIntoViewIfNeeded();
  await p.waitForTimeout(1200);
  console.log("WebGL panels", await p.locator(".helix canvas").count());
  await p.evaluate(() =>
    window.scrollTo(
      0,
      document.querySelector(".gallery").offsetTop + innerHeight * 0.8,
    ),
  );
  await p.waitForTimeout(500);
  await p.screenshot({ path: "docs/gallery.png" });
  await p.goto("/login");
  await p.getByLabel("Email").waitFor();
  await p.screenshot({ path: "docs/login.png" });
  await p.getByText("Create account").click();
  await p.getByLabel("Your name").waitFor();
  await p.setViewportSize({ width: 390, height: 850 });
  await p.screenshot({ path: "docs/register.png" });
  await p.getByLabel("Email").fill("invalid");
  await p.getByLabel("Password").click();
  await p.getByRole("alert").waitFor();
  await p.getByText("Back to sign in").click();
  await p.waitForURL("/login");
  await p.getByText("Welcome back").waitFor();
  await p.getByLabel("Email").fill(accounts.Varad.email);
  await p.getByLabel("Password").fill(password);
  await p.keyboard.press("Enter");
  await p.getByText(/Flat 302/).click();
  await p.getByText("Clean kitchen").waitFor();
  await matrix("home");
  await p.getByRole("button", { name: "Collapse sidebar" }).click();
  await p.getByRole("button", { name: "Expand sidebar" }).click();
  await p.getByText("View all").click();
  await p.locator("summary").first().click();
  await p.getByRole("navigation").getByText("Home").click();
  await p.getByText("Add expense").click();
  await p.keyboard.press("Escape");
  assert.equal(
    await p.evaluate(() => document.activeElement.textContent.trim()),
    "Add expense",
  );
  await p.goto("/");
  await p.getByText("Open app").click();
  await p.getByText("Clean kitchen").waitFor();
  console.log("12 landing and 12 dashboard combinations checked", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
