import { RosterAvatar } from "../components/MemberAvatar";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronRight,
  ReceiptText,
  Users,
  Wallet,
} from "lucide-react";
import { Groceries } from "./Groceries";
import { Chores } from "./Chores";
import { rows, ledger, localDay } from "../lib/house";
import { who, type People } from "../lib/api";
import { balances, rupees } from "../lib/money";
import { Expense, Expenses } from "./Expenses";
import { Link } from "react-router-dom";
import { Status } from "../components/Routes";
import { Home } from "../components/Shell";
import {
  ReplayGuide,
  useActiveTour,
  useFirstTaskGuide,
} from "./FirstTaskGuide";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function Dashboard(props: DashboardProps) {
  return <DashboardView {...props} />;
}

type DashboardProps = {
  uid: string;
  s: string;
  people: People;
  zone: string;
  view: string;
};

function DashboardView({
  uid,
  s,
  people,
  zone,
  view,
}: DashboardProps) {
  const guide = useFirstTaskGuide("expenses");
  const activeTour = useActiveTour();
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
  const allChores = chores.data ?? [];
  const allGroceries = groceries.data ?? [];
  const ctx = { uid, s, people, today: localDay(zone) };
  const { pairs, owe, owed } = balances(
    uid,
    data.expenses,
    data.shares,
    data.payments,
  );
  const add = () => {
    if (activeTour?.tour === "home") activeTour.pauseForModal();
    guide?.advance();
    open("expense");
  };
  const close = () => {
    if (activeTour?.tour === "home" && activeTour.paused) {
      activeTour.resumeAfterModal();
    } else {
      guide?.restart();
    }
    open("");
  };
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      timeZone: zone,
    }).format(),
  );
  const tasks = <Chores ctx={ctx} items={allChores} home={!view} />;
  const shopping = <Groceries ctx={ctx} items={allGroceries} home={!view} />;
  const activePairs = Object.entries(pairs).filter(([, n]) => n);
  const myName = who(people, uid);
  const choresDone = allChores.filter((c) => c.done).length;
  const pendingTodayCount = allChores.filter(
    (c) => !c.done && c.due_date <= ctx.today,
  ).length;
  const openGroceries = allGroceries.filter((g) => !g.done).length;
  const debtors = activePairs.flatMap(([id, amount]) => {
    const member = people.find((person) => person.user_id === id);
    return amount < 0 && member ? [member] : [];
  });

  // Filter strictly to the current Mon–Sun week (logged bills + completed chores)
  const todayDate = new Date(ctx.today + "T00:00:00");
  const todayWeekday = (todayDate.getDay() + 6) % 7;
  const weekStart = new Date(todayDate);
  weekStart.setDate(todayDate.getDate() - todayWeekday);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const startStr = toISO(weekStart);
  const endStr = toISO(weekEnd);

  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const e of data.expenses) {
    if (e.incurred >= startStr && e.incurred <= endStr) {
      const day = (new Date(e.incurred + "T00:00:00").getDay() + 6) % 7;
      counts[day] += 1;
    }
  }
  for (const c of allChores) {
    if (c.done && c.completed_at) {
      const completedDay = localDay(zone, new Date(c.completed_at));
      if (completedDay >= startStr && completedDay <= endStr) {
        const day = (new Date(completedDay + "T00:00:00").getDay() + 6) % 7;
        counts[day] += 1;
      }
    }
  }
  const maxCount = Math.max(1, ...counts);
  const peakIdx = counts.indexOf(maxCount);
  const hasActivity = counts.some((c) => c > 0);
  const totalSpend = data.expenses.reduce((sum, e) => sum + e.amount_paise, 0);

  const spotlight = (
    <section
      className="spotlight-row"
      style={{ marginTop: 18, marginBottom: 0 }}
      aria-label="Space overview"
    >
      <Link to={"/s/" + s + "/members"} className="photo-card">
        <img src="/illustrations/overview.webp" alt="" width={720} height={480} />
        <span className="photo-pill">
          <Users size={13} />
          {people.length} {people.length === 1 ? "roommate" : "roommates"}
        </span>
        <div>
          <div className="photo-card-bottom">
            <div>
              <h2>Shared home</h2>
              <small>
                Total logged {rupees(totalSpend)} ({data.expenses.length}{" "}
                {data.expenses.length === 1 ? "bill" : "bills"})
              </small>
            </div>
            <span className="photo-arrow" aria-hidden>
              <ChevronRight size={20} />
            </span>
          </div>
          <div className="progress-track" style={{ marginTop: 12 }}>
            <div
              className="progress-fill sky"
              style={{
                transform: `scaleX(${allChores.length ? choresDone / allChores.length : 1})`,
              }}
            />
          </div>
        </div>
      </Link>

      <div className="chart-card">
        <div className="chart-head">
          <h2>This week</h2>
          <span className="count-pill">Logged bills &amp; done chores</span>
        </div>
        <div className="chart-bars" role="img" aria-label="Activity this week">
          {DAYS.map((day, idx) => {
            const val = counts[idx];
            const isPeak = hasActivity && idx === peakIdx && val > 0;
            const ratio = val ? Math.max(0.2, val / maxCount) : 0.14;
            return (
              <div className="chart-col" key={day}>
                <span className="chart-count">{val || ""}</span>
                <span className="chart-pill-slot">
                  <span
                    className={
                      "chart-pill" +
                      (isPeak ? " peak" : val === 0 ? " empty" : "")
                    }
                    style={{ transform: `scaleY(${ratio})` }}
                  />
                </span>
                <span className={"chart-day" + (isPeak ? " peak" : "")}>
                  {day}
                </span>
              </div>
            );
          })}
        </div>
        <p className="chart-note">
          {hasActivity
            ? `${DAYS[peakIdx]} has the most logged activity so far.`
            : "No bills logged or chores completed this week yet."}
        </p>
      </div>
    </section>
  );

  const splitStrip = activePairs.length > 0 && (
    <div className="split-strip" aria-label="Open balances">
      {activePairs.slice(0, 3).map(([id, n]) => {
        const other = who(people, id);
        const iOwe = n > 0;
        return (
          <Link
            key={id}
            to={"/s/" + s + "/expenses"}
            className={"split-card " + (iOwe ? "is-owe" : "is-owed")}
          >
            <div className="split-flow">
              <RosterAvatar people={people} id={iOwe ? uid : id} />
              <span className="split-bridge" aria-hidden>
                <span className="bridge-line" />
                <ArrowRight />
              </span>
              <RosterAvatar people={people} id={iOwe ? id : uid} />
              <span className="split-copy">
                <strong>
                  {iOwe ? "You owe " + other : other + " owes you"}
                </strong>
                <small>{iOwe ? "Tap to settle" : "Pending share"}</small>
              </span>
            </div>
            <strong>{rupees(Math.abs(n))}</strong>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="view-stage" key={view || "home"}>
      {failed && (
        <div className="row alert-banner" role="alert">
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
            base={"/s/" + s}
            name={myName}
            debtors={debtors}
            greeting={
              "Good " +
              (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening")
            }
            owe={rupees(owe)}
            owed={rupees(owed)}
            choresDone={choresDone}
            choresTotal={allChores.length}
            pendingTodayCount={pendingTodayCount}
            groceriesOpen={openGroceries}
            afterGreeting={
              activeTour?.tour === "home" ? null : <ReplayGuide base={"/s/" + s} />
            }
            abovePanels={splitStrip}
            belowPanels={spotlight}
            add={add}
          >
            {tasks}
            {shopping}
          </Home>
          <article className="recent">
            <div className="card-head">
              <h2>
                <Link to={"/s/" + s + "/expenses"}>
                  <span className="icon-badge lemon" aria-hidden>
                    <Wallet />
                  </span>
                  Recent expenses
                </Link>
              </h2>
              <Link className="view-link" to={"/s/" + s + "/expenses"}>
                View all
              </Link>
            </div>
            {!data.expenses.length && (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden>
                  <ReceiptText />
                </span>
                <span>No expenses yet. Log rent, Wi-Fi, or a chai run.</span>
                <button
                  style={{ marginLeft: "auto" }}
                  onClick={add}
                >
                  Add first expense
                </button>
              </div>
            )}
            {data.expenses.slice(0, 5).map((e) => (
              <div className="recent-item" key={e.id}>
                <RosterAvatar people={people} id={e.payer} />
                <span className="recent-meta">
                  <span className="recent-title">{e.description}</span>
                  <small>Paid by {who(people, e.payer)}</small>
                </span>
                <small className="date-chip">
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
      {modal === "expense" && <Expense {...ctx} close={close} onSaved={() => {
        if (activeTour?.tour === "home" && activeTour.paused) {
          activeTour.resumeAfterModal();
        } else {
          guide?.complete();
        }
        open("");
      }} />}
    </div>
  );
}
