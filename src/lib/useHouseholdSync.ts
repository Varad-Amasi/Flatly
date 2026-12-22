import { useEffect } from "react";
import { cache, db, refresh } from "./api";
export function useHouseholdSync(uid: string, s: string, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const channel = db.channel("space:" + s + ":" + crypto.randomUUID());
    const reload = () => void refresh(uid, s);
    for (const [table, key] of Object.entries({
      chores: "chores",
      grocery_items: "groceries",
      memberships: "people",
      expenses: "ledger",
      expense_shares: "ledger",
      settlements: "ledger",
      profiles: "people",
    })) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          ...(table === "profiles" ? {} : { filter: "space_id=eq." + s }),
        },
        () => void cache.invalidateQueries({ queryKey: [uid, s, key] }),
      );
    }
    // The socket can join before PostgreSQL starts streaming on a cold server.
    let ready = false;
    const timer = window.setInterval(() => {
      if (!ready)
        void cache.invalidateQueries(
          { queryKey: [uid, s] },
          { cancelRefetch: false },
        );
    }, 4000);
    channel.on("system", {}, (message) => {
      if (message.extension === "postgres_changes") {
        ready = message.status === "ok";
        if (ready) reload();
      }
    });
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") reload();
      else ready = false;
    });
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
      void db.removeChannel(channel);
    };
  }, [uid, s, enabled]);
}
