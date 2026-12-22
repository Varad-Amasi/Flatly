import { test, expect } from "@playwright/test";
test("public demo, hero and keyboard navigation", async ({ page: p }) => {
  const writes: string[] = [];
  p.on("request", (r) => {
    if (r.url().includes("54321") && r.method() !== "GET")
      writes.push(r.method());
  });
  await p.goto("/");
  const cta = p.getByRole("button", { name: "Get started" }).first();
  const r = (await cta.boundingBox())!;
  await p.mouse.move(r.x + 1, r.y + 8);
  await p.mouse.move(r.x + r.width - 2, r.y + 18, { steps: 6 });
  await p.waitForTimeout(150);
  expect(await cta.boundingBox()).toEqual(r);
  expect(
    await cta.locator("span").evaluate((el) => getComputedStyle(el).transform),
  ).not.toBe("none");
  await p.mouse.move(0, 0);
  const canvas = p.locator(".photo canvas");
  await canvas.hover();
  await p.mouse.move(780, 310, { steps: 6 });
  await expect(canvas).toHaveAttribute("data-state", "rippling");
  await p.mouse.move(0, 0, { steps: 3 });
  await expect(canvas).toHaveAttribute("data-state", "still");
  await p.getByLabel("Next photo").click();
  await expect(p.locator(".photo img")).toHaveAttribute("src", "/5331214.jpg");
  await p.getByLabel("Previous photo").click();
  await p.getByText("Try the demo").click();
  await p.getByText("Split between 4").click();
  await expect(p.getByText("₹300")).toHaveCount(4);
  for (const box of await p.getByRole("checkbox").all()) await box.check();
  await expect(p.getByText("Purchased")).toBeVisible();
  await p.getByText("Reset demo").click();
  await expect(p.locator("input:checked")).toHaveCount(0);
  await expect(p.getByText("Split between 4")).toBeVisible();
  expect(writes).toEqual([]);
  await p.locator('header a[href="#steps"]').click();
  await expect(p.locator("#steps")).toBeInViewport();
  await p.locator(".final").scrollIntoViewIfNeeded();
  await expect(p.locator(".burst")).toHaveAttribute("data-state", "formed");
  await cta.focus();
  await p.keyboard.press("Enter");
  await expect(p).toHaveURL("/register");
});
for (const scenario of ["standard", "reduced", "no WebGL", "touch"]) {
  test("gallery " + scenario, async ({ browser }) => {
    const mobile = scenario === "touch";
    const p = await browser.newPage({
      hasTouch: mobile,
      viewport: { width: mobile ? 360 : 1200, height: 760 },
      reducedMotion: scenario === "reduced" ? "reduce" : "no-preference",
    });
    if (scenario === "no WebGL")
      await p.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
          value: function (type: string, ...args: unknown[]) {
            return type === "webgl2"
              ? null
              : Reflect.apply(get, this, [type, ...args]);
          },
        });
      });
    await p.goto("/");
    if (mobile) {
      const cdp = await p.context().newCDPSession(p);
      await p.locator(".photo").waitFor();
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 150, y: 566 }],
      });
      for (let y = 540; y >= 410; y -= 20)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: 150, y }],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThan(0);
    }
    await p.locator(".gallery").scrollIntoViewIfNeeded();
    await p.waitForTimeout(800);
    if (scenario !== "standard")
      await expect(p.locator(".helix canvas")).toHaveCount(0);
    if (scenario === "reduced")
      await expect(p.locator(".photo canvas")).toHaveCount(0);
    const next = p.getByLabel("Next panel"),
      prev = p.getByLabel("Previous panel");
    for (const i of [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]) {
      const button =
        i === 0 ||
        (await p
          .locator("li[aria-current=true]")
          .evaluate((el) =>
            Array.from(el.parentElement!.children).indexOf(el),
          )) > i
          ? prev
          : next;
      if (mobile) await button.tap();
      else await button.click();
      await expect(p.locator(".gallery li").nth(i)).toHaveAttribute(
        "aria-current",
        "true",
      );
      await p.waitForTimeout(450);
    }
    await next.focus();
    await p.keyboard.press("Tab");
    await expect(p.locator(".final button")).toBeFocused();
    if (mobile) {
      await p.locator(".final button").tap();
      await expect(p).toHaveURL("/register");
    }
    await p.close();
  });
}
