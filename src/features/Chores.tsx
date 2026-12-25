import { GuideAnchor, useFirstTaskGuide } from "./FirstTaskGuide";
import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { Context } from "../lib/house";
import { result, who, type Row } from "../lib/api";
import { insertChore, updateChore } from "../lib/localDb";
import { Dialog } from "../components/Shell";
import { Form, field } from "../components/Form";
import {
  useChecklist,
  CardTitle,
  Check,
  checkVersion,
  MemberSelect,
} from "../components/Checklist";

type Chore = Row<"chores">;

export function group(c: Pick<Chore, "done" | "due_date">, today: string) {
  return c.done
    ? "Completed"
    : c.due_date < today
      ? "Overdue"
      : c.due_date === today
        ? "Today"
        : "Upcoming";
}

export function Chores({
  ctx,
  items,
  home,
}: {
  ctx: Context;
  items: Chore[];
  home: boolean;
}) {
  const guide = useFirstTaskGuide("chores");
  const [mine, set] = useState(false);
  const reduced = useReducedMotion();
  const { editing, show, report, reload, notice } = useChecklist(items);
  const list = items
    .filter((c) => home || !mine || c.assignee === ctx.uid)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  async function update(c: Chore, patch: Partial<Chore>) {
    const row = await result(updateChore(ctx.s, c.id, c.version, patch));
    await checkVersion(ctx, row, c);
  }

  function render(c: Chore) {
    const late = group(c, ctx.today) === "Overdue";
    return (
      <Check
        key={c.id}
        report={report}
        ctx={ctx}
        done={c.done}
        title={c.title}
        assignee={c.assignee}
        edit={home ? undefined : () => show(c)}
        toggle={() => update(c, { done: !c.done })}
        details={
          c.done ? (
            "Due " +
            c.due_date +
            " · Completed by " +
            who(ctx.people, c.completed_by) +
            " · " +
            new Date(c.completed_at!).toLocaleString()
          ) : late ? (
            <span className="late">Overdue · {c.due_date}</span>
          ) : home ? null : (
            c.due_date
          )
        }
      />
    );
  }

  const pending = list.filter((c) => !c.done && c.due_date <= ctx.today);
  const overdueCount = pending.filter((c) => c.due_date < ctx.today).length;

  return (
    <>
      {home ? (
        <article>
          <CardTitle
            icon={<ClipboardCheck />}
            title="Today’s chores"
            to={"/s/" + ctx.s + "/chores"}
            label="Add chore"
            add={() => show(null)}
            badge={
              pending.length ? (
                <span
                  className={
                    "count-pill " + (overdueCount ? "error" : "amber")
                  }
                >
                  {pending.length} due
                </span>
              ) : (
                <span className="count-pill sage">Clear</span>
              )
            }
          />
          {notice}
          {pending.length ? (
            pending.map(render)
          ) : (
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
              <span>All caught up for today</span>
            </div>
          )}
        </article>
      ) : (
        <>
          <div className="page-head">
            <div>
              <h1>
                <span className="two-tone-muted">Flat</span> chores
              </h1>
              <p className="page-head-sub">
                Fair turns, calm reminders, zero nagging.
              </p>
            </div>
            <img className="page-illustration" src="/illustrations/chores.webp" alt="" width={120} height={80} />
            <GuideAnchor task="chores" phases={["start", "saved"]}>
              {(description) => (
                <button className="primary" aria-describedby={description} onClick={() => {
                  guide?.advance();
                  show(null);
                }}>
                  <Plus />
                  Add chore
                </button>
              )}
            </GuideAnchor>
          </div>
          <div className="stack">
            {notice}
            <div className="segmented" role="group" aria-label="Filter chores">
              {["Everyone", "Mine"].map((x, i) => {
                const active = mine === !!i;
                return (
                  <button
                    key={x}
                    aria-pressed={active}
                    onClick={() => set(!!i)}
                  >
                    {active &&
                      (reduced ? (
                        <span className="seg-pill" aria-hidden />
                      ) : (
                        <motion.span
                          layoutId="cove-chore-filter"
                          className="seg-pill"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          aria-hidden
                        />
                      ))}
                    {x}
                  </button>
                );
              })}
            </div>
            {["Overdue", "Today", "Upcoming", "Completed"].map((title) => {
              const matching = list.filter(
                (c) => group(c, ctx.today) === title,
              );
              const dotClass =
                title === "Overdue"
                  ? "overdue"
                  : title === "Today"
                    ? "today"
                    : title === "Completed"
                      ? "completed"
                      : "";
              const pillClass =
                title === "Overdue" && matching.length
                  ? "error"
                  : title === "Today" && matching.length
                    ? "amber"
                    : title === "Completed" && matching.length
                      ? "sage"
                      : "";
              return (
                <article key={title}>
                  <div className="section-heading">
                    <span className={"section-dot " + dotClass} aria-hidden />
                    <h2>{title}</h2>
                    <span className={"count-pill " + pillClass}>
                      {matching.length}
                    </span>
                  </div>
                  {matching.length ? (
                    matching.map(render)
                  ) : (
                    <p>No chores here</p>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
      {editing !== undefined && (
        <Dialog
          title={editing ? "Edit chore" : "Add chore"}
          close={() => {
            if (editing === null) guide?.restart();
            show(undefined);
          }}
        >
          {reload}
          <Form
            key={editing?.version}
            label="Save chore"
            submit={async (f) => {
              const patch = {
                title: field(f, "title"),
                due_date: field(f, "date"),
                assignee: field(f, "assignee"),
              };
              if (!patch.title) throw Error("Enter a title");
              if (editing) await update(editing, patch);
              else
                await checkVersion(
                  ctx,
                  await result(insertChore({ ...patch, space_id: ctx.s })),
                );
              if (editing === null) guide?.complete();
              show(undefined);
            }}
          >
            <GuideAnchor task="chores" phases={editing === null ? ["edit"] : []} inline inDialog>
              {(description) => (
                <label>
                  Title
                  <input name="title" defaultValue={editing?.title} required
                    aria-describedby={description} placeholder="Clean kitchen, refill water…" />
                </label>
              )}
            </GuideAnchor>
            <MemberSelect
              ctx={ctx}
              initial={editing?.assignee || ctx.uid}
              work={items}
            />
            <label>
              Due date
              <input
                type="date"
                name="date"
                required
                defaultValue={editing?.due_date || ctx.today}
              />
            </label>
          </Form>
        </Dialog>
      )}
    </>
  );
}
