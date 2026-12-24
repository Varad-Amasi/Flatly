import { useEffect } from "react";
import { refresh } from "./api";
import { onSync } from "./localDb";

export function useHouseholdSync(uid: string, s: string, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const reload = () => void refresh(uid, s);
    const stopSync = onSync(reload);
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    return () => {
      stopSync();
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
    };
  }, [uid, s, enabled]);
}
