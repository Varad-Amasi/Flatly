import { useState } from "react";
import { Form, field } from "../components/Form";
import { Dialog } from "../components/Shell";
import { db, refresh, result, who } from "../lib/api";
import { paise, divide, balances, rupees, decimal } from "../lib/money";
import { celebrate } from "../components/effects/DitherExplosion";
import { ledger, type Context, type Ledger } from "../lib/house";
type Props = Context & { close: () => void };
export function Expense({ uid, s, people, today, close }: Props) {
  const [amount, set] = useState("");
  const [mode, split] = useState("equal");
  const [ids, select] = useState(() => people.map((m) => m.user_id));
  const [custom, edit] = useState<Record<string, string>>({});
  const [req] = useState(() => crypto.randomUUID());
  function preview() {
    return divide(paise(amount), ids, mode === "custom" ? custom : undefined);
  }
  let parts: ReturnType<typeof preview> = [],
    warning = "";
  try {
    parts = preview();
  } catch (e) {
    warning = (e as Error).message;
  }
  return (
    <Dialog title="Add expense" close={close}>
      <Form
        label="Save expense"
        submit={async (f) => {
          const label = field(f, "description");
          if (!label) throw Error("Enter a description");
          await result(
            db.rpc("post_expense", {
              s,
              req,
              label,
              total: paise(amount),
              mode,
              day: field(f, "day"),
              paid_by: field(f, "payer"),
              parts: preview(),
            }),
          );
          await refresh(uid, s);
          close();
        }}
      >
        <label>
          Description
          <input required name="description" />
        </label>
        <label>
          Amount (₹)
          <input
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Date
          <input type="date" defaultValue={today} name="day" required />
        </label>
        <label>
          Paid by
          <select name="payer" defaultValue={uid}>
            {people.map((m) => (
              <option key={m.id} value={m.user_id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Split
          <select value={mode} onChange={(e) => split(e.target.value)}>
            <option value="equal">Equal</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <fieldset>
          <legend>Participants</legend>
          {people.map(({ user_id: id, name }) => (
            <div key={id} className="row">
              <label>
                <input
                  type="checkbox"
                  checked={ids.includes(id)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...ids, id]
                        : ids.filter((x) => x !== id),
                    )
                  }
                />
                {name}
              </label>
              {ids.includes(id) &&
                (mode === "custom" ? (
                  <input
                    className="max-w-32"
                    aria-label={name + " share"}
                    inputMode="decimal"
                    required
                    value={custom[id] || ""}
                    onChange={(e) => edit({ ...custom, [id]: e.target.value })}
                  />
                ) : (
                  <span>
                    {parts.length
                      ? rupees(parts.find((p) => p.person === id)!.paise)
                      : "—"}
                  </span>
                ))}
            </div>
          ))}
        </fieldset>
        {amount && warning && <p role="status">{warning}</p>}
      </Form>
    </Dialog>
  );
}
function Repay({
  uid,
  s,
  people,
  close,
  payee,
  max,
}: Props & { payee: string; max: number }) {
  const [amount, set] = useState(decimal(max));
  const [req] = useState(() => crypto.randomUUID());
  const name = who(people, payee);
  return (
    <Dialog title="Record repayment" close={close}>
      <Form
        label={"Confirm ₹" + amount + " paid to " + name}
        submit={async () => {
          const total = paise(amount);
          if (total > max) throw Error("Payment exceeds outstanding debt");
          const before = await ledger(s);
          const prior = balances(
            uid,
            before.expenses,
            before.shares,
            before.payments,
          );
          const payment = await result(
            db.rpc("record_payment", { s, req, payee, total }),
          );
          await refresh(uid, s);
          close();
          if (
            prior.pairs[payee] !== total ||
            prior.owe !== total ||
            before.payments.some((p) => p.id === payment)
          )
            return;
          // A failed read after a committed payment should never prompt another payment.
          const after = await ledger(s).catch(() => null);
          if (
            !after ||
            !after.payments.some(
              (p) =>
                p.id === payment &&
                p.request_id === req &&
                p.sender === uid &&
                p.recipient === payee &&
                p.amount_paise === total,
            )
          )
            return;
          const confirmed = balances(
            uid,
            after.expenses,
            after.shares,
            after.payments,
          );
          if (
            confirmed.owe === 0 &&
            location.pathname === "/s/" + s + "/expenses"
          )
            celebrate("settled");
        }}
      >
        <p>
          Record only money already paid to {name}. This app won’t transfer
          funds.
        </p>
        <label>
          Amount (₹)
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      </Form>
    </Dialog>
  );
}
export function Expenses({
  ctx,
  data,
  add,
}: {
  ctx: Context;
  data: Ledger;
  add: () => void;
}) {
  const [target, pay] = useState("");
  const { people, uid } = ctx;
  const { expenses, shares, payments } = data;
  const { pairs, owe, owed } = balances(uid, expenses, shares, payments);
  return (
    <>
      <div className="row">
        <h1>Expenses</h1>
        <button className="primary" onClick={add}>
          Add expense
        </button>
      </div>
      <div className="stack">
        <article>
          <h2>{owe || owed ? "Balances" : "All settled"}</h2>
          {Object.entries(pairs)
            .filter(([, n]) => n)
            .map(([id, n]) => (
              <div className="row" key={id}>
                <span>
                  {n > 0
                    ? "You owe " + who(people, id)
                    : who(people, id) + " owes you"}{" "}
                  {rupees(Math.abs(n))}
                </span>
                {n > 0 && (
                  <button onClick={() => pay(id)}>Record payment</button>
                )}
              </div>
            ))}
        </article>
        <article>
          <h2>Expense history</h2>
          {!expenses.length && <p>No expenses yet</p>}
          {expenses.map((e) => (
            <details className="py-3" key={e.id}>
              <summary className="cursor-pointer min-h-11">
                {e.description} · {rupees(e.amount_paise)}
                <small>
                  {e.incurred} · Paid by {who(people, e.payer)} · {e.split_mode}
                </small>
              </summary>
              {shares
                .filter((x) => x.expense_id === e.id)
                .map((h) => (
                  <div key={h.id} className="row">
                    {who(people, h.member)}
                    <span>{rupees(h.share_paise)}</span>
                  </div>
                ))}
            </details>
          ))}
        </article>
        <article>
          <h2>Repayments</h2>
          {!payments.length && <p>No payments recorded</p>}
          {payments.map((p) => (
            <div className="row" key={p.id}>
              <span>
                {who(people, p.sender)} paid {who(people, p.recipient)}{" "}
                {rupees(p.amount_paise)}
                <small>{new Date(p.created_at).toLocaleString()}</small>
              </span>
            </div>
          ))}
        </article>
      </div>
      {target && (
        <Repay
          {...ctx}
          payee={target}
          max={pairs[target] || 0}
          close={() => pay("")}
        />
      )}
    </>
  );
}
