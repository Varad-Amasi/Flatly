import { createClient } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";
import type { Database } from "./database";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const configured = !!(url && key && !key.startsWith("replace"));
export const db = createClient<Database>(
  url || "http://127.0.0.1:54321",
  key || "unconfigured",
);
export const cache = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, refetchOnReconnect: true },
  },
});
export type Row<K extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][K]["Row"];
export async function result<T>(
  promise: PromiseLike<{ data: T | null; error: { message: string } | null }>,
) {
  const { data, error } = await promise;
  if (error) throw Error(error.message);
  return data as T;
}
export const spaces = () =>
  result(db.from("spaces").select("*").order("created_at"));
export async function roster(s: string) {
  const members = await result(
    db.from("memberships").select("*").eq("space_id", s).order("joined_at"),
  );
  const profiles = await result(
    db
      .from("profiles")
      .select("*")
      .in(
        "id",
        members.map((m) => m.user_id),
      ),
  );
  return members.map((m) => ({
    ...m,
    name: profiles.find((p) => p.id === m.user_id)?.display_name || "Flatmate",
  }));
}
export type People = Awaited<ReturnType<typeof roster>>;
export const who = (members: People, id: string | null) =>
  members.find((m) => m.user_id === id)?.name || "Unassigned";
export const refresh = (uid: string, s: string) =>
  cache.invalidateQueries({ queryKey: [uid, s] });
