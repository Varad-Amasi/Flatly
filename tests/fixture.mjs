import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
const url = process.env.VITE_SUPABASE_URL;
if (url !== "http://127.0.0.1:54321") throw Error("Local Supabase only");
const accounts = {};
const password = "Flatly" + crypto.randomUUID();
async function get(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}
async function student(name) {
  const client = createClient(url, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = name.toLowerCase() + crypto.randomUUID() + "@example.com";
  const { user } = await get(
    client.auth.signUp({ email, password, options: { data: { name } } }),
  );
  accounts[name] = { email, id: user.id };
  return client;
}
const ved = await student("Ved");
const s = await get(ved.rpc("create_space", { label: "Flat 302" }));
for (const name of ["Varad", "Tanvi", "Dev"]) {
  const member = await student(name);
  const code = await get(ved.rpc("issue_invite", { s }));
  await get(member.rpc("join_space", { code }));
}
await student("Outsider");
const day = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
}).format();
if (process.argv.includes("--dashboard")) {
  for (const [payer, debtor, total, label] of [
    ["Ved", "Varad", 45000, "Internet"],
    ["Varad", "Tanvi", 120000, "Books"],
  ]) {
    await get(
      ved.rpc("post_expense", {
        s,
        req: crypto.randomUUID(),
        label,
        total,
        paid_by: accounts[payer].id,
        mode: "equal",
        day,
        parts: [{ person: accounts[debtor].id }],
      }),
    );
  }
  for (const [title, name] of [
    ["Refill water", "Tanvi"],
    ["Take out trash", "Varad"],
    ["Clean kitchen", "Ved"],
  ]) {
    await get(
      ved.from("chores").insert({
        space_id: s,
        title,
        assignee: accounts[name].id,
        due_date: day,
      }),
    );
  }
  for (const name of ["Bread", "Eggs", "Milk"])
    await get(ved.from("grocery_items").insert({ space_id: s, name }));
}
writeFileSync(
  ".local-fixture.json",
  JSON.stringify({ accounts, password, s }, null, 2),
);
console.log("Flat 302 ready. Local logins in .local-fixture.json");
