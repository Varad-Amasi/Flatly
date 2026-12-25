import { test, expect } from "@playwright/test";
test("confirm a new account via local Mailpit", async ({ page, request }) => {
  test.skip(
    !process.env.FLATLY_CONFIRMATION,
    "Requires local email confirmation",
  );
  const email = crypto.randomUUID() + "@example.com";
  const invite = "b".repeat(64);
  await page.goto("/join#invite=" + invite);
  await page.getByText("Create account").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Display name").fill("New student");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  const api = "http://127.0.0.1:54324/api/v1";
  const find = async () =>
    (await (await request.get(api + "/messages")).json()).messages.find(
      (m: { To: { Address: string }[] }) =>
        m.To.some((t) => t.Address === email),
    );
  await expect.poll(find).toBeTruthy();
  const mail = await (
    await request.get(api + "/message/" + (await find()).ID)
  ).json();
  const link = mail.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
  expect(new URL(link).hostname).toBe("127.0.0.1");
  const newTab = await page.context().newPage();
  await page.close();
  await newTab.goto(link);
  await expect(newTab.getByText("Join a space")).toBeVisible();
  await expect(newTab.getByLabel("Invite link or code")).toHaveValue(invite);
  await newTab.getByText("Cancel").click();
  await expect(newTab.getByText("Your spaces")).toBeVisible();
  expect(
    await newTab.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("flatly:pending:")),
    ),
  ).toBe(false);
});
