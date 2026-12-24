import { GuideAnchor, useFirstTaskGuide } from "./FirstTaskGuide";
import { useState } from "react";
import { ShoppingBag, ShoppingCart } from "lucide-react";
import { Dialog } from "../components/Shell";
import { Form, field } from "../components/Form";
import {
  useChecklist,
  CardTitle,
  Check,
  checkVersion,
  MemberSelect,
} from "../components/Checklist";
import { result, who, type Row } from "../lib/api";
import { insertGrocery, updateGrocery } from "../lib/localDb";
import type { Context } from "../lib/house";

type Item = Row<"grocery_items">;

function itemEmoji(name: string) {
  const n = name.toLowerCase();
  if (/milk|curd|yogurt|paneer|butter|cheese/.test(n)) return "🥛";
  if (/egg/.test(n)) return "🥚";
  if (/bread|bun|pav|roti|toast/.test(n)) return "🍞";
  if (/coffee|chai|tea/.test(n)) return "☕";
  if (/maggi|noodle|pasta|ramen/.test(n)) return "🍜";
  if (/apple|banana|fruit|mango|orange/.test(n)) return "🍎";
  if (/onion|potato|tomato|veg|spinach|coriander|garlic/.test(n)) return "🥬";
  if (/water|juice|soda|drink/.test(n)) return "💧";
  if (/soap|detergent|sponge|tissue|paper/.test(n)) return "🧴";
  if (/rice|dal|flour|atta|sugar|salt|oil/.test(n)) return "🌾";
  if (/chip|snack|biscuit|cookie|chocolate/.test(n)) return "🍪";
  return "";
}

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
  const guide = useFirstTaskGuide("groceries");
  const { editing, show, report, reload, notice } = useChecklist(items);
  const [key, reset] = useState(0);
  const [draftName, setDraftName] = useState("");
  const open = items.filter((i) => !i.done);
  const history = items
    .filter((i) => i.done)
    .sort((a, b) => b.purchased_at!.localeCompare(a.purchased_at!));

  async function update(i: Item, patch: Partial<Item>) {
    const saved = await result(updateGrocery(ctx.s, i.id, i.version, patch));
    await checkVersion(ctx, saved, i);
  }

  function render(i: Item) {
    return (
      <Check
        key={i.id}
        report={report}
        ctx={ctx}
        title={i.name}
        icon={itemEmoji(i.name) || undefined}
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
              await result(insertGrocery({ ...patch, space_id: ctx.s })),
            );
          if (item === undefined) {
            guide?.complete();
            setDraftName("");
            reset(key + 1);
          } else show(undefined);
        }}
      >
        <GuideAnchor task="groceries" phases={item === undefined ? ["start", "edit", "saved"] : []} inline>
          {(description) => (
            <label>
              Item name
              <input
                name="name"
                required
                placeholder="Milk, eggs, Maggi…"
                aria-describedby={description}
                defaultValue={item?.name}
                value={item ? undefined : draftName}
                onChange={item ? undefined : (event) => setDraftName(event.target.value)}
                onFocus={item === undefined && guide?.phase === "start" ? guide.advance : undefined}
              />
            </label>
          )}
        </GuideAnchor>
        <label>
          Quantity (optional)
          <input
            name="quantity"
            placeholder="1 L, 12 pcs…"
            defaultValue={item?.quantity || ""}
          />
        </label>
        <MemberSelect ctx={ctx} initial={item?.assignee || null} />
      </Form>
    );
  }

  return (
    <>
      {!home && (
        <div className="page-head">
          <div>
            <h1>Groceries</h1>
            <p className="page-head-sub">
              One shared list so nobody buys milk twice.
            </p>
          </div>
          <img className="page-illustration" src="/illustrations/groceries.webp" alt="" width={120} height={80} />
        </div>
      )}
      <article>
        {home ? (
          <CardTitle
            icon={<ShoppingCart />}
            title="Groceries"
            to={"/s/" + ctx.s + "/groceries"}
            label="Add grocery"
            add={() => show(null)}
            badge={
              open.length ? (
                <span className="count-pill">{open.length} left</span>
              ) : (
                <span className="count-pill sage">Stocked</span>
              )
            }
          />
        ) : (
          <>
            <div className="category-chips" aria-label="Quick picks">
              {[
                ["🥛", "Milk"],
                ["🥚", "Eggs"],
                ["🍞", "Bread"],
                ["🍜", "Maggi"],
                ["🥬", "Veggies"],
                ["☕", "Chai"],
                ["🍪", "Snacks"],
              ].map(([emoji, label]) => (
                <button
                  type="button"
                  key={label}
                  className="cat-chip"
                  onClick={() => {
                    setDraftName(label);
                    if (guide?.phase === "start") guide.advance();
                  }}
                >
                  <span className="cat-circle" aria-hidden>
                    {emoji}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="quick">{entry()}</div>
            <div className="section-heading">
              <span className="section-dot today" aria-hidden />
              <h2>To buy</h2>
              <span className="count-pill">{open.length}</span>
            </div>
          </>
        )}
        {notice}
        {open.length ? (
          open.map(render)
        ) : (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden>
              <ShoppingBag />
            </span>
            <span>Nothing to buy</span>
          </div>
        )}
      </article>
      {!home && (
        <article className="mt-6">
          <div className="section-heading">
            <span className="section-dot completed" aria-hidden />
            <h2>Purchase history</h2>
            <span className="count-pill sage">{history.length}</span>
          </div>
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
