import { test, expect } from "@playwright/test";
for (const width of [360, 768, 1440])
  test("layout " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 800 });
    await p.goto("/tests/shell.html");
    await expect(p.locator("b")).toHaveCount(2);
    await p.evaluate(() => document.fonts.ready);
    expect(
      await p.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          Array.from(document.querySelectorAll("b")).every(
            (b) =>
              b.offsetHeight < parseFloat(getComputedStyle(b).lineHeight) + 2,
          ),
      ),
    ).toBe(true);
    await p.screenshot({ path: "test-results/layout-" + width + ".png" });
    await p.keyboard.press("Tab");
    await expect(p.getByRole("link", { name: "Skip to main content" })).toBeFocused();
    await p.keyboard.press("Tab");
    await expect(
      p.locator(width >= 1024 ? "aside .logo" : "nav a").first(),
    ).toBeFocused();
    await p.getByText("Add expense").click();
    await expect(p.locator("dialog")).toBeVisible();
    await p.keyboard.press("Escape");
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.getByRole("checkbox").last().check({ timeout: 3000 });
  });
