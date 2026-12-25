import { test, expect } from "@playwright/test";

test("public demo and gallery work with keyboard and pointer", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("__flatly_db") && request.method() !== "GET") writes.push(request.method());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: "Try the demo" }).click();
  await page.getByRole("button", { name: "Split between 4" }).click();
  await expect(page.getByText("₹300")).toHaveCount(4);
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await expect(page.getByText("Purchased")).toBeVisible();
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.locator("input:checked")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Split between 4" })).toBeVisible();
  expect(writes).toEqual([]);
  const next = page.getByRole("button", { name: "Next panel" });
  const previous = page.getByRole("button", { name: "Previous panel" });
  await expect(page.getByAltText("Shared expenses screen in Flatly")).toBeVisible();
  for (const description of [
    "Illustration of a grocery basket and shopping list",
    "Chores screen in Flatly",
    "Illustration of three pairs of slippers in a shared hallway",
    "Settlements screen in Flatly",
    "Illustration of a table set for cards after dinner",
  ]) {
    await next.click();
    const image = page.getByAltText(description);
    await expect(image).toBeInViewport();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
  }
  await expect(next).toBeDisabled();
  await previous.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByAltText("Settlements screen in Flatly")).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).first().click();
  await expect(page).toHaveURL("/register");
});

for (const viewport of [{ width: 360, height: 640 }, { width: 768, height: 600 }, { width: 1440, height: 800 }]) {
  test(`landing remains usable at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".landing h1")).toBeVisible();
    await expect(page.locator(".home-illustration img")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator(".landing-footer").scrollIntoViewIfNeeded();
    await expect(page.locator(".landing-footer")).toBeInViewport();
    await expect(page.locator(".footer-links").getByRole("link", { name: "Sign in" })).toBeVisible();
    await page.getByRole("button", { name: "Next panel" }).click();
    await expect(page.getByAltText("Illustration of a grocery basket and shopping list")).toBeVisible();
  });
}

test("landing artwork reveals once and settles after pointer movement", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const figure = page.locator(".home-illustration");
  const artwork = figure.locator("img");
  await expect(figure).toHaveAttribute("data-revealed", "false");
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveAttribute("data-revealed", "true");
  const ripple = figure.locator("canvas");
  await expect(artwork).toBeVisible();
  await figure.hover({ position: { x: 20, y: 20 } });
  await figure.hover({ position: { x: 140, y: 70 } });
  await expect(ripple).toHaveAttribute("data-rippling", "true");
  await page.mouse.move(0, 0);
  await expect(ripple).not.toHaveAttribute("data-rippling", "true");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await figure.scrollIntoViewIfNeeded();
  await figure.hover({ position: { x: 20, y: 20 } });
  await expect(ripple).toHaveCSS("opacity", "0");
  await expect(figure.locator(".home-illustration-reveal")).toHaveCSS("opacity", "1");
});

test("shared home artwork keeps its natural ratio across the old clipping breakpoint", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const artwork = page.locator(".home-illustration img");
  for (const width of [360, 640, 641, 768, 821, 1024]) {
    await page.setViewportSize({ width, height: 600 });
    await artwork.scrollIntoViewIfNeeded();
    const frame = await artwork.boundingBox();
    expect(frame!.width / frame!.height).toBeCloseTo(1.5, 2);
    await expect(artwork).toHaveCSS("object-fit", "contain");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("desktop gallery scrolls through six scenes and releases the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const track = page.locator(".gallery-track");
  const stage = page.locator(".gallery-stage");
  const controls = page.locator(".galleryControls");
  await track.scrollIntoViewIfNeeded();
  await expect(track).toHaveClass(/is-spatial/);

  async function scrollToPanel(progress: number) {
    await track.evaluate((element, fraction) => {
      const sticky = element.firstElementChild as HTMLElement;
      const inset = parseFloat(getComputedStyle(sticky).top);
      const start = element.getBoundingClientRect().top + window.scrollY - inset;
      window.scrollTo({
        top: start + fraction * (element.clientHeight - sticky.offsetHeight),
        behavior: "instant",
      });
    }, progress);
  }

  for (const [index, title] of ["Shopping", "Chores", "Flatmates", "Settlements", "Flat life"].entries()) {
    await scrollToPanel((index + 1) / 5);
    await expect(controls).toContainText(title);
    await expect(controls).toBeInViewport({ ratio: 0.99 });
    await expect(stage).toBeInViewport({ ratio: 0.99 });
  }
  await scrollToPanel(0);
  await expect(controls).toContainText("Shared expenses");
  await page.locator(".landing-footer").scrollIntoViewIfNeeded();
  await expect(page.locator(".landing-footer")).toBeInViewport();

  await page.setViewportSize({ width: 1000, height: 550 });
  await expect(track).not.toHaveClass(/is-spatial/);
  await stage.scrollIntoViewIfNeeded();
  await expect(controls).toBeInViewport({ ratio: 0.99 });
  const image = stage.locator("img");
  await expect(image).toBeInViewport({ ratio: 0.99 });
});

for (const viewport of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
  test(`bottom steps, CTA, and footer fit cleanly at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const final = page.locator(".final");
    const footer = page.locator(".landing-footer");
    await footer.scrollIntoViewIfNeeded();
    await expect(final).toBeVisible();
    await expect(footer).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    const finalBox = await final.boundingBox();
    expect(finalBox!.height).toBeLessThanOrEqual(340);
    const burst = page.locator(".final .burst");
    const burstBox = await burst.boundingBox();
    expect(burstBox!.width).toBeLessThanOrEqual(260);
  });
}
