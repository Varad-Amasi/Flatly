import { preview } from "vite";
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const server = await preview({
  preview: { port: 4173, host: "127.0.0.1", strictPort: true },
});
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const baseURL = "http://127.0.0.1:4173";
const viewport = { width: 1280, height: 800 },
  errors = [];
const { accounts, password, s } = JSON.parse(
  readFileSync(".local-fixture.json"),
);
async function open(record) {
  const p = await browser.newPage({
    baseURL,
    viewport,
    recordVideo: record
      ? { dir: "test-results/videos", size: viewport }
      : undefined,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 90));
  });
  p.setDefaultTimeout(10000);
  return p;
}
async function gallery(p) {
  await p.locator(".gallery").scrollIntoViewIfNeeded();
  await p.waitForSelector(".helix canvas");
  await p.evaluate(() => document.querySelector(".gallery").scrollIntoView());
  await p.waitForTimeout(500);
}
function sample(p, kind, period) {
  return p.evaluate(
    ({ kind, period }) =>
      new Promise((resolve) => {
        const area = document.querySelector(".gallery"),
          photo = document.querySelector(".photo canvas");
        const rect = photo.getBoundingClientRect();
        const start = performance.now(),
          frames = [];
        function tick(t) {
          const x = Math.max(0, (t - start) / period);
          frames.push(t);
          if (kind === "scroll")
            scrollTo(
              0,
              area.offsetTop +
                (area.offsetHeight - innerHeight) * Math.min(1, x),
            );
          else
            photo.dispatchEvent(
              new PointerEvent("pointermove", {
                pointerType: "mouse",
                clientX:
                  rect.left + rect.width * (0.5 + 0.45 * Math.sin(x * 19)),
                clientY:
                  rect.top + rect.height * (0.5 + 0.41 * Math.sin(x * 13)),
              }),
            );
          if (x < 1) return requestAnimationFrame(tick);
          const times = frames
            .slice(1)
            .map((t, i) => t - frames[i])
            .sort((a, b) => a - b);
          resolve({
            fps: +((times.length * 1000) / (t - frames[0])).toFixed(1),
            p95ms: +times[Math.floor(times.length * 0.95)].toFixed(1),
            frames: frames.length,
          });
        }
        requestAnimationFrame(tick);
      }),
    { kind, period },
  );
}
try {
  const p = await open();
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window),
      cancel = window.cancelAnimationFrame.bind(window);
    const active = new Set();
    window.pendingFrames = () => active.size;
    window.requestAnimationFrame = (callback) => {
      const id = raf((t) => {
        active.delete(id);
        callback(t);
      });
      active.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      active.delete(id);
      cancel(id);
    };
  });
  const scripts = new Set();
  p.on("request", (r) => {
    if (r.resourceType() === "script")
      scripts.add(new URL(r.url()).pathname.split("/").pop());
  });
  await p.goto("/login");
  await p.getByLabel("Email").fill(accounts.Varad.email);
  await p.getByLabel("Password").fill(password);
  await p.keyboard.press("Enter");
  await p.getByText(/Flat 302/).waitFor();
  scripts.clear();
  await p.goto("/s/" + s);
  await p.getByText("Clean kitchen").waitFor();
  await p.waitForTimeout(500);
  assert(![...scripts].some((n) => /helix|Landing|three/i.test(n)));
  const report = {
    browser: browser.version(),
    viewport,
    dashboardScripts: [...scripts],
  };
  await p.locator("aside .logo").click();
  await p.waitForSelector(".photo canvas[data-state=still]");
  report.pointer = await sample(p, "pointer", 2600);
  await gallery(p);
  report.scroll = await sample(p, "scroll", 3200);
  await p.waitForTimeout(300);
  assert.equal(
    await p.locator(".gallery li[aria-current=true]").textContent(),
    "Flat life",
  );
  report.idleFrames = [];
  for (let i = 0; i < 3; i++) {
    await p.getByText("Open app").click();
    await p.getByText("Clean kitchen").waitFor();
    assert.equal(await p.locator("canvas").count(), 0);
    await p.waitForTimeout(850);
    report.idleFrames.push(await p.evaluate(() => window.pendingFrames()));
    assert.equal(report.idleFrames.at(-1), 0);
    await p.locator("aside .logo").click();
    await gallery(p);
    assert.equal(await p.locator("canvas").count(), 3);
  }
  await p.getByText("Open app").click();
  await p.getByText("Clean kitchen").waitFor();
  await p.waitForTimeout(900);
  assert.equal(await p.locator("canvas").count(), 0);
  await p.close();
  console.log(report);
  writeFileSync("docs/profile.json", JSON.stringify(report, null, 2));
  for (const name of ["venom", "liquid", "spiral", "dither"]) {
    const page = await open(true);
    await page.goto("/");
    await page.waitForSelector(".photo canvas[data-state=still]");
    await page.evaluate(() => document.fonts.ready);
    if (name === "venom" || name === "liquid") {
      await page.evaluate(() => {
        const dot = document.createElement("div");
        dot.style.cssText =
          "width:13px;height:13px;border:2px solid white;box-shadow:0 0 2px black;background:#465fff;border-radius:50%;position:fixed;pointer-events:none;z-index:99;left:-30px";
        document.body.append(dot);
        addEventListener("pointermove", (e) => {
          dot.style.left = e.clientX - 6 + "px";
          dot.style.top = e.clientY - 6 + "px";
        });
      });
      const r = await page
        .locator(name === "venom" ? ".hero .venom" : ".photo")
        .boundingBox();
      await page.mouse.move(r.x - 15, r.y + r.height / 2);
      await page.mouse.move(r.x + r.width - 2, r.y + 7, { steps: 42 });
      await page.mouse.move(r.x + 3, r.y + r.height - 6, { steps: 28 });
      await page.mouse.move(r.x + r.width + 46, r.y + r.height / 2, {
        steps: 10,
      });
      if (name === "liquid") await page.getByLabel("Next photo").click();
    } else if (name === "spiral") {
      await gallery(page);
      await sample(page, "scroll", 5400);
    } else {
      await gallery(page);
      await page.locator("#steps").evaluate((el) => el.scrollIntoView());
      await page.waitForTimeout(350);
      await page.locator(".final").evaluate((el) => el.scrollIntoView());
      await page.waitForSelector(".burst[data-state=formed]");
      await page.locator("header").evaluate((el) => el.scrollIntoView());
      await page.waitForTimeout(150);
      await page.locator(".final").evaluate((el) => el.scrollIntoView());
      await page.waitForTimeout(150);
      assert.equal(
        await page.locator(".burst").getAttribute("data-state"),
        "formed",
      );
    }
    await page.waitForTimeout(950);
    const video = page.video();
    await page.close();
    await video.saveAs("docs/" + name + ".webm");
    console.log(name, "recorded");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
