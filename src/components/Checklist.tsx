import { RosterAvatar } from "./MemberAvatar";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { cache, refresh, who, type Row } from "../lib/api";
import type { Context } from "../lib/house";

export function CardTitle({
  icon,
  title,
  to,
  label,
  add,
  tone,
  badge,
}: {
  icon: ReactNode;
  title: string;
  to: string;
  label: string;
  add: () => void;
  tone?: "sage" | "amber";
  badge?: ReactNode;
}) {
  return (
    <div className="card-head">
      <h2>
        <Link to={to}>
          <span className={"icon-badge" + (tone ? " " + tone : "")} aria-hidden>
            {icon}
          </span>
          {title}
        </Link>
      </h2>
      <div className="flex items-center gap-2">
        {badge}
        <button className="icon-add" aria-label={label} onClick={add}>
          <Plus />
        </button>
      </div>
    </div>
  );
}

export function MemberSelect({
  ctx,
  initial,
  work,
}: {
  ctx: Context;
  initial: string | null;
  work?: Row<"chores">[];
}) {
  return (
    <label>
      {work ? "Assigned to" : "Planned buyer"}
      <select name="assignee" defaultValue={initial || ""}>
        {!work && <option value="">Anyone</option>}
        {ctx.people.map((m) => (
          <option key={m.id} value={m.user_id}>
            {m.name}
            {work
              ? " · " +
                work.filter((c) => !c.done && c.assignee === m.user_id).length +
                " open"
              : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export async function checkVersion(
  ctx: Context,
  updated: unknown,
  before?: Row<"chores"> | Row<"grocery_items">,
) {
  await refresh(ctx.uid, ctx.s);
  if (updated) return;
  let message = "Another flatmate changed this item.";
  if (before) {
    const key = "title" in before ? "chores" : "groceries";
    const current = cache
      .getQueryData<(Row<"chores"> | Row<"grocery_items">)[]>([
        ctx.uid,
        ctx.s,
        key,
      ])
      ?.find((item) => item.id === before.id);
    if (current) {
      const changes: string[] = [];
      if (current.done !== before.done)
        changes.push(
          current.done
            ? "title" in current
              ? "completed"
              : "purchased"
            : "reopened",
        );
      if (current.assignee !== before.assignee)
        changes.push("assigned to " + who(ctx.people, current.assignee));
      if ("title" in current && "title" in before) {
        if (current.due_date !== before.due_date)
          changes.push("due " + current.due_date);
        if (current.title !== before.title)
          changes.push("renamed to " + current.title);
      }
      if ("name" in current && "name" in before) {
        if (current.name !== before.name)
          changes.push("renamed to " + current.name);
        if (current.quantity !== before.quantity)
          changes.push("quantity " + (current.quantity || "cleared"));
      }
      if (changes.length)
        message = "This item was updated (" + changes.join(", ") + ").";
    }
  }
  throw Error(
    message + " The list has refreshed. Review it before trying again.",
  );
}

// Keep conflict feedback alive when a refresh removes the affected row.
export function useChecklist<T extends { id: string; version: number }>(
  items: T[],
) {
  const [editing, show] = useState<T | null>();
  const [message, report] = useState("");
  const current = editing && items.find((item) => item.id === editing.id);
  const reload = current && current.version !== editing?.version && (
    <div className="row alert-banner">
      <small>
        This item changed. Loading the latest version will replace your draft.
      </small>
      <button onClick={() => show(current)}>Load latest</button>
    </div>
  );
  const notice = message && (
    <div role="alert" className="row alert-banner">
      {message}
      <button onClick={() => report("")}>Dismiss</button>
    </div>
  );
  return { editing, show, report, reload, notice };
}

export function Check({
  ctx,
  title,
  assignee,
  done,
  details,
  icon,
  toggle,
  report,
  edit,
}: {
  ctx?: Context;
  title: string;
  assignee: string | null;
  done: boolean;
  details?: ReactNode;
  icon?: string;
  toggle: () => Promise<void>;
  report?: (message: string) => void;
  edit?: () => void;
}) {
  const [pending, set] = useState<boolean>();

  const name = who(ctx?.people || [], assignee);

  return (
    <div className="row flex-wrap check-row">
      <label className="flex-1">
        <input
          type="checkbox"
          checked={pending ?? done}
          disabled={pending !== undefined}
          onChange={async () => {
            set(!done);
            report?.("");
            try {
              await toggle();
            } catch (e) {
              report?.(title + " · " + (e as Error).message);
            } finally {
              set(undefined);
            }
          }}
        />
        <span>
          <span
            className={done ? "line-through opacity-60" : ""}
            style={{ fontWeight: done ? 450 : 520 }}
          >
            {icon && (
              <span className="item-emoji" aria-hidden>
                {icon}
              </span>
            )}
            {title}
          </span>
          {details && <small>{details}</small>}
        </span>
      </label>
      {assignee && (
        <span className="person">
          <RosterAvatar people={ctx?.people ?? []} id={assignee} />
          {name}
        </span>
      )}
      {edit && (
        <button
          className="ghost-pill"
          onClick={edit}
          aria-label={"Edit " + title}
        >
          Edit
        </button>
      )}
    </div>
  );
}
