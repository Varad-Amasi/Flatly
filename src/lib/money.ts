import type { Row } from "./api";
export function paise(raw: string, allowZero = false) {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(raw))
    throw Error("Use rupees with up to two decimal places");
  const [r, p = ""] = raw.split(".");
  const value = Number(r + p.padEnd(2, "0"));
  if (!value && !allowZero) throw Error("Enter an amount above zero");
  return value;
}
export function decimal(n: number) {
  return Math.floor(n / 100) + "." + String(n % 100).padStart(2, "0");
}
export function rupees(n: number) {
  return (
    "₹" +
    Math.floor(n / 100).toLocaleString("en-IN") +
    (n % 100 ? "." + String(n % 100).padStart(2, "0") : "")
  );
}
export function divide(
  total: number,
  ids: string[],
  custom?: Record<string, string>,
) {
  if (!Number.isSafeInteger(total) || total <= 0)
    throw Error("Enter a positive amount");
  if (!ids.length || new Set(ids).size !== ids.length || ids.some((id) => !id))
    throw Error("Select distinct participants");
  const parts = [...ids].sort().map((person, i) => ({
    person,
    paise: custom
      ? paise(custom[person] || "", true)
      : Math.floor(total / ids.length) + Number(i < total % ids.length),
  }));
  const left = total - parts.reduce((n, p) => n + p.paise, 0);
  if (left)
    throw Error(
      rupees(Math.abs(left)) +
        (left > 0 ? " still unallocated" : " over the total"),
    );
  return parts;
}
export function balances(
  uid: string,
  expenses: Pick<Row<"expenses">, "id" | "payer">[],
  shares: Pick<
    Row<"expense_shares">,
    "member" | "expense_id" | "share_paise"
  >[],
  payments: Pick<Row<"settlements">, "recipient" | "sender" | "amount_paise">[],
) {
  const payers = new Map(expenses.map((e) => [e.id, e.payer]));
  const pairs: Record<string, number> = {};
  function post(from: string, to: string, amount: number) {
    if (from === to) return;
    if (from === uid) pairs[to] = (pairs[to] || 0) + amount;
    if (to === uid) pairs[from] = (pairs[from] || 0) - amount;
  }
  for (const h of shares)
    post(h.member, payers.get(h.expense_id)!, h.share_paise);
  for (const p of payments) post(p.sender, p.recipient, -p.amount_paise);
  const sum = (sign: number) =>
    Object.values(pairs).reduce((n, x) => n + Math.max(0, x * sign), 0);
  return { pairs, owe: sum(1), owed: sum(-1) };
}
