import { useState } from "react";
import { ShoppingCart } from "lucide-react";
import { Dialog } from "../components/Shell";
import { Form, field } from "../components/Form";
import {
  useChecklist,
  CardTitle,
  Check,
  checkVersion,
  MemberSelect,
} from "../components/Checklist";
import { db, result, who, type Row } from "../lib/api";
import type { Context } from "../lib/house";
type Item = Row<"grocery_items">;
export function matching(
  items: Pick<Item, "id" | "name" | "done">[],
  name: string,
  id?: string,
) {
  return items.find(
    (x) =>
      !x.done &&
      x.id !== id &&
      x.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
}
export function Groceries({
  ctx,
  items,
  home,
}: {
  ctx: Context;
  items: Item[];
  home: boolean;
}) {
  const { editing, show, report, reload, notice } = useChecklist(items);
  const [key, reset] = useState(0);
  const open = items.filter((i) => !i.done);
  const history = items
    .filter((i) => i.done)
    .sort((a, b) => b.purchased_at!.localeCompare(a.purchased_at!));
  async function update(i: Item, patch: Partial<Item>) {
    const saved = await result(
      db
        .from("grocery_items")
        .update(patch)
        .eq("space_id", ctx.s)
        .eq("id", i.id)
        .eq("version", i.version)
        .select()
        .maybeSingle(),
    );
    await checkVersion(ctx, saved, i);
  }
  function render(i: Item) {
    return (
      <Check
        key={i.id}
        report={report}
        ctx={ctx}
        title={i.name}
        assignee={i.assignee}
        done={i.done}
        details={
          <>
            {i.quantity}
            {i.done && (
              <span className="block">
                Bought by {who(ctx.people, i.purchased_by)} ·{" "}
                {new Date(i.purchased_at!).toLocaleString()} · Uncheck to undo
              </span>
            )}
          </>
        }
        toggle={() => update(i, { done: !i.done })}
        edit={i.done || home ? undefined : () => show(i)}
      />
    );
  }
  function entry(item?: Item | null) {
    return (
      <Form
        key={item?.version ?? key}
        label={item ? "Save changes" : "Add item"}
        submit={async (f) => {
          const name = field(f, "name");
          if (!name) throw Error("Enter an item name");
          if (matching(items, name, item?.id))
            throw Error(
              name + " is already on the list. Edit its quantity in Groceries.",
            );
          const patch = {
            name,
            quantity: field(f, "quantity") || null,
            assignee: field(f, "assignee") || null,
          };
          if (item) await update(item, patch);
          else
            await checkVersion(
              ctx,
              await result(
                db
                  .from("grocery_items")
                  .insert({ ...patch, space_id: ctx.s })
                  .select()
                  .single(),
              ),
            );
          if (item === undefined) reset(key + 1);
          else show(undefined);
        }}
      >
        <label>
          Item name
          <input name="name" required defaultValue={item?.name} />
        </label>
        <label>
          Quantity (optional)
          <input name="quantity" defaultValue={item?.quantity || ""} />
        </label>
        <MemberSelect ctx={ctx} initial={item?.assignee || null} />
      </Form>
    );
  }
  return (
    <>
      {!home && <h1>Groceries</h1>}
      <article>
        {home ? (
          <CardTitle
            icon={<ShoppingCart />}
            title="Groceries"
            to={"/s/" + ctx.s + "/groceries"}
            label="Add grocery"
            add={() => show(null)}
          />
        ) : (
          <>
            <div className="quick">{entry()}</div>
            <h2>To buy</h2>
          </>
        )}
        {notice}
        {open.length ? open.map(render) : <p>Nothing to buy</p>}
      </article>
      {!home && (
        <article className="mt-6">
          <h2>Purchase history</h2>
          {history.length ? history.map(render) : <p>No purchases yet</p>}
        </article>
      )}
      {editing !== undefined && (
        <Dialog
          title={editing ? "Edit item" : "Add grocery"}
          close={() => show(undefined)}
        >
          {reload}
          {entry(editing)}
        </Dialog>
      )}
    </>
  );
}
