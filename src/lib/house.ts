import { db, result, type People, type Row } from "./api";
export type Context = { uid: string; s: string; people: People; today: string };
export async function rows<K extends "chores" | "grocery_items">(
  table: K,
  s: string,
) {
  const all: Row<K>[] = [];
  for (;;) {
    const batch = (await result(
      db
        .from(table)
        .select("*")
        .filter("space_id", "eq", s)
        .order("created_at", { ascending: false })
        .order("id")
        .range(all.length, all.length + 499),
    )) as unknown as Row<K>[];
    all.push(...batch);
    if (batch.length < 500) return all;
  }
}
export function localDay(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(date);
}
export async function ledger(s: string) {
  const [snapshot] = await result(db.rpc("household_ledger", { s }));
  if (!snapshot) throw Error("Space unavailable");
  return snapshot;
}
export type Ledger = Awaited<ReturnType<typeof ledger>>;
