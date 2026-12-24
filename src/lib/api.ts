import { QueryClient } from "@tanstack/react-query";
import { auth, listRoster, listSpaces } from "./localDb";
import type { RpcResponse, Tables } from "./types";

export { auth };

export const cache = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, refetchOnReconnect: true },
  },
});

export type Row<K extends keyof Tables> = Tables[K];

export async function result<T>(promise: PromiseLike<RpcResponse<T>>) {
  const { data, error } = await promise;
  if (error) throw Error(error.message);
  return data as T;
}

export const spaces = listSpaces;
export const roster = listRoster;
export type People = Awaited<ReturnType<typeof roster>>;
export const who = (members: People, id: string | null) =>
  members.find((m) => m.user_id === id)?.name || "Unassigned";
export const refresh = (uid: string, s: string) =>
  cache.invalidateQueries({ queryKey: [uid, s] });
