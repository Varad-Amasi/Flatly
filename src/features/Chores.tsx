import { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import type { Context } from "../lib/house";
import { db, result, who, type Row } from "../lib/api";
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
  const [mine, set] = useState(false);
  const { editing, show, report, reload, notice } = useChecklist(items);
  const list = items
    .filter((c) => home || !mine || c.assignee === ctx.uid)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  async function update(c: Chore, patch: Partial<Chore>) {
    const row = await result(
      db
        .from("chores")
        .update(patch)
        .eq("space_id", ctx.s)
        .eq("id", c.id)
        .eq("version", c.version)
        .select()
        .maybeSingle(),
    );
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
          />
          {notice}
          {pending.length ? (
            pending.map(render)
          ) : (
            <p>All caught up for today</p>
          )}
        </article>
      ) : (
        <>
          <div className="row">
            <h1>Chores</h1>
            <button className="primary" onClick={() => show(null)}>
              Add chore
            </button>
          </div>
          <div className="stack">
            {notice}
            <div className="flex gap-2">
              {["Everyone", "Mine"].map((x, i) => (
                <button
                  key={x}
                  className={mine === !!i ? "primary" : ""}
                  aria-pressed={mine === !!i}
                  onClick={() => set(!!i)}
                >
                  {x}
                </button>
              ))}
            </div>
            {["Overdue", "Today", "Upcoming", "Completed"].map((title) => {
              const matching = list.filter(
                (c) => group(c, ctx.today) === title,
              );
              return (
                <article key={title}>
                  <h2>{title}</h2>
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
          close={() => show(undefined)}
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
                  await result(
                    db
                      .from("chores")
                      .insert({ ...patch, space_id: ctx.s })
                      .select()
                      .single(),
                  ),
                );
              show(undefined);
            }}
          >
            <label>
              Title
              <input name="title" defaultValue={editing?.title} required />
            </label>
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
