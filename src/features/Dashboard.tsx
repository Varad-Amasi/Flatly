import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Groceries } from "./Groceries";
import { Chores } from "./Chores";
import { rows, ledger, localDay } from "../lib/house";
import { who, type People } from "../lib/api";
import { balances, rupees } from "../lib/money";
import { Expense, Expenses } from "./Expenses";
import { Link } from "react-router-dom";
import { Status } from "../components/Routes";
import { Home } from "../components/Shell";
export function Dashboard({
  uid,
  s,
  people,
  zone,
  view,
}: {
  uid: string;
  s: string;
  people: People;
  zone: string;
  view: string;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);
  const [modal, open] = useState("");
  const money = useQuery({
    enabled: !view || view === "expenses",
    queryKey: [uid, s, "ledger"],
    queryFn: () => ledger(s),
  });
  const chores = useQuery({
    enabled: !view || view === "chores",
    queryKey: [uid, s, "chores"],
    queryFn: () => rows("chores", s),
  });
  const groceries = useQuery({
    enabled: !view || view === "groceries",
    queryKey: [uid, s, "groceries"],
    queryFn: () => rows("grocery_items", s),
  });
  const active = [money, chores, groceries].filter((q) => q.isEnabled);
  const failed =
    active.find((q) => q.error && !q.data) ?? active.find((q) => q.error);
  if (failed?.error && !failed.data)
    return <Status error={failed.error.message} retry={failed.refetch} />;
  if (active.some((q) => !q.data)) return <Status />;
  const data = money.data ?? { expenses: [], shares: [], payments: [] };
  const ctx = { uid, s, people, today: localDay(zone) };
  const { owe, owed } = balances(
    uid,
    data.expenses,
    data.shares,
    data.payments,
  );
  const add = () => open("expense"),
    close = () => open("");
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      timeZone: zone,
    }).format(),
  );
  const tasks = <Chores ctx={ctx} items={chores.data ?? []} home={!view} />;
  const shopping = (
    <Groceries ctx={ctx} items={groceries.data ?? []} home={!view} />
  );
  return (
    <>
      {failed && (
        <div className="row" role="alert">
          Couldn’t refresh the list. Showing the last saved data.
          <button onClick={() => failed.refetch()}>Retry</button>
        </div>
      )}
      {view === "groceries" ? (
        shopping
      ) : view === "chores" ? (
        tasks
      ) : view === "expenses" ? (
        <Expenses ctx={ctx} data={data} add={add} />
      ) : (
        <>
          <Home
            name={who(people, uid)}
            greeting={
              "Good " +
              (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening")
            }
            owe={rupees(owe)}
            owed={rupees(owed)}
            add={add}
          >
            {tasks}
            {shopping}
          </Home>
          <article className="recent">
            <div className="row">
              <h2>Recent expenses</h2>
              <Link to={"/s/" + s + "/expenses"}>View all</Link>
            </div>
            {!data.expenses.length && <p>No expenses yet</p>}
            {data.expenses.slice(0, 5).map((e) => (
              <div className="row" key={e.id}>
                <span>
                  {e.description}
                  <small>Paid by {who(people, e.payer)}</small>
                </span>
                <small>
                  {new Date(e.incurred + "T00:00:00").toLocaleDateString(
                    "en-IN",
                    { month: "short", day: "numeric" },
                  )}
                </small>
                <strong>{rupees(e.amount_paise)}</strong>
              </div>
            ))}
          </article>
        </>
      )}
      {modal === "expense" && <Expense {...ctx} close={close} />}
    </>
  );
}
