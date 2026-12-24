import type { People, Row } from "./api";
import { getLedger, listItems } from "./localDb";

export type Context = { uid: string; s: string; people: People; today: string };

export async function rows<K extends "chores" | "grocery_items">(
  table: K,
  s: string,
): Promise<Row<K>[]> {
  return listItems(table, s);
}

export function localDay(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(date);
}

export async function ledger(s: string) {
  return getLedger(s);
}

export type Ledger = Awaited<ReturnType<typeof ledger>>;
