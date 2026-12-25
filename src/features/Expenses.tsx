import { RosterAvatar } from "../components/MemberAvatar";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  ReceiptText,
} from "lucide-react";
import { GuideAnchor, useActiveTour } from "./FirstTaskGuide";
import { Form, field } from "../components/Form";
import { Dialog } from "../components/Shell";
import { refresh, result, who } from "../lib/api";
import { postExpense, recordPayment } from "../lib/localDb";
import { paise, divide, balances, rupees, decimal } from "../lib/money";
import { celebrate } from "../components/effects/DitherExplosion";
import { ledger, type Context, type Ledger } from "../lib/house";

type Props = Context & { close: () => void; onSaved?: () => void };

export function Expense({ uid, s, people, today, close, onSaved = close }: Props) {
  const activeTour = useActiveTour();
  const homePaused = activeTour?.tour === "home" && activeTour.paused;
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
            postExpense({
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
          onSaved();
        }}
      >
        <GuideAnchor task="expenses" phases={["edit"]} inline inDialog>
          {(description) => (
            <label>
              Description
              <input required name="description" placeholder="Groceries, Wi-Fi, dinner…"
                aria-describedby={description} />
            </label>
          )}
        </GuideAnchor>
        {homePaused && (
          <aside className="tour-card tour-card-inline" role="status">
            <div className="tour-card-head">
              <span className="tour-eyebrow">Step 1 of 4</span>
            </div>
            <h3>Try adding a bill</h3>
            <p>
              Enter a bill and click <strong>Save expense</strong>, or close
              this window to continue to <strong>Chores</strong>.
            </p>
          </aside>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label>
            Amount (₹)
            <input
              inputMode="decimal"
              required
              placeholder="0"
              value={amount}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <label>
            Date
            <input type="date" defaultValue={today} name="day" required />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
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
        </div>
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
                <RosterAvatar people={people} id={id} />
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
                  <span className="count-pill">
                    {parts.length
                      ? rupees(parts.find((p) => p.person === id)!.paise)
                      : "—"}
                  </span>
                ))}
            </div>
          ))}
        </fieldset>
        {amount && warning && (
          <p className="alert-banner" role="status">
            {warning}
          </p>
        )}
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
            recordPayment({ s, req, payee, total }),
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
  const activePairs = Object.entries(pairs).filter(([, n]) => n);
  const totalLogged = expenses.reduce((sum, e) => sum + e.amount_paise, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            <span className="two-tone-muted">Shared</span> expenses
          </h1>
          <p className="page-head-sub">
            Bills, exact splits, and calm repayments.
          </p>
        </div>
        <img className="page-illustration" src="/illustrations/expenses.webp" alt="" width={120} height={80} />
        <GuideAnchor task="expenses" phases={["start", "saved"]}>
          {(description) => (
            <button className="primary espresso" onClick={add} aria-describedby={description}>
              <Plus />
              Add expense
            </button>
          )}
        </GuideAnchor>
      </div>
      <div className="stat-trio" aria-label="Expense totals">
        <div className="stat-mini">
          <span className="stat-mini-dot mint" aria-hidden>
            <CheckCircle2 />
          </span>
          <small>You’re owed</small>
          <strong>{rupees(owed)}</strong>
        </div>
        <div className="stat-mini">
          <span className="stat-mini-dot sky" aria-hidden>
            <ReceiptText />
          </span>
          <small>Total logged</small>
          <strong>{rupees(totalLogged)}</strong>
        </div>
        <div className="stat-mini">
          <span className="stat-mini-dot lemon" aria-hidden>
            <ArrowUpRight />
          </span>
          <small>You owe</small>
          <strong>{rupees(owe)}</strong>
        </div>
      </div>
      <div className="stack">
        <article>
          <div className="section-heading">
            <span
              className={"section-dot " + (owe || owed ? "today" : "completed")}
              aria-hidden
            />
            <h2>{owe || owed ? "Balances" : "All settled"}</h2>
          </div>
          {!activePairs.length && (
            <div className="empty-state">
              <span
                className="empty-icon"
                style={{
                  background: "var(--mint-soft)",
                  color: "var(--mint-ink)",
                }}
                aria-hidden
              >
                <CheckCircle2 />
              </span>
              <span>No open debts in your flat right now. Nice work!</span>
            </div>
          )}
          <div className="stack" style={{ gap: 12 }}>
            {activePairs.map(([id, n]) => {
              const other = who(people, id);
              const iOwe = n > 0;
              return (
                <div
                  className={"split-card " + (iOwe ? "is-owe" : "is-owed")}
                  key={id}
                  style={{ boxShadow: "none", background: "var(--bg)" }}
                >
                  <div className="split-flow">
                    <RosterAvatar people={people} id={iOwe ? uid : id} />
                    <span className="split-bridge" aria-hidden>
                      <span className="bridge-line" />
                      <ArrowRight />
                    </span>
                    <RosterAvatar people={people} id={iOwe ? id : uid} />
                    <span className="split-copy">
                      <span>
                        {iOwe
                          ? "You owe " + other + " " + rupees(Math.abs(n))
                          : other + " owes you " + rupees(Math.abs(n))}
                      </span>
                    </span>
                  </div>
                  {iOwe && (
                    <button
                      className="primary"
                      style={{ padding: "8px 16px", minHeight: 38 }}
                      onClick={() => pay(id)}
                    >
                      Record payment
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </article>
        <article>
          <div className="section-heading">
            <h2>Expense history</h2>
            <span className="count-pill sky">{expenses.length}</span>
          </div>
          {!expenses.length && (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden>
                <ReceiptText />
              </span>
              <span>No expenses yet</span>
              <button
                type="button"
                className="ghost-pill"
                style={{ marginTop: 4 }}
                onClick={add}
              >
                Add first expense
              </button>
            </div>
          )}
          {expenses.map((e) => (
            <details className="expense-entry" key={e.id}>
              <summary>
                <div className="flex items-center gap-3 min-w-0">
                  <RosterAvatar people={people} id={e.payer} />
                  <div className="min-w-0">
                    <span style={{ fontWeight: 580 }}>
                      {e.description} · {rupees(e.amount_paise)}
                    </span>
                    <small>
                      {e.incurred} · Paid by {who(people, e.payer)} ·{" "}
                      {e.split_mode}
                    </small>
                  </div>
                </div>
              </summary>
              <div className="expense-shares">
                {shares
                  .filter((x) => x.expense_id === e.id)
                  .map((h) => (
                    <div key={h.id} className="row">
                      <span className="flex items-center gap-2">
                        <RosterAvatar people={people} id={h.member} compact />
                        {who(people, h.member)}
                      </span>
                      <strong>{rupees(h.share_paise)}</strong>
                    </div>
                  ))}
              </div>
            </details>
          ))}
        </article>
        <article style={{ marginTop: 10 }}>
          <div className="section-heading">
            <h2>Repayments</h2>
            <span className="count-pill sage">{payments.length}</span>
          </div>
          {!payments.length && (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden>
                <CheckCircle2 />
              </span>
              <span>No payments recorded</span>
            </div>
          )}
          {payments.map((p) => (
            <div className="row" key={p.id}>
              <span className="flex items-center gap-3">
                <span className="icon-badge sage" aria-hidden>
                  <CheckCircle2 />
                </span>
                <span>
                  {who(people, p.sender)} paid {who(people, p.recipient)}{" "}
                  {rupees(p.amount_paise)}
                  <small>{new Date(p.created_at).toLocaleString()}</small>
                </span>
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
