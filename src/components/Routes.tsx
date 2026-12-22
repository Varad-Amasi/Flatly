import { Routes, Route, Navigate } from "react-router-dom";
import type { ReactNode } from "react";
export function AppRoutes({
  landing,
  account,
  household,
}: {
  landing: ReactNode;
  account: ReactNode;
  household: ReactNode;
}) {
  return (
    <Routes>
      <Route path="/" element={landing} />
      {["login", "register", "spaces", "join"].map((path) => (
        <Route key={path} path={"/" + path} element={account} />
      ))}
      {["", "expenses", "chores", "groceries", "members"].map((path) => (
        <Route key={path} path={"/s/:spaceId/" + path} element={household} />
      ))}
      <Route path="*" element={<Navigate replace to="/spaces" />} />
    </Routes>
  );
}
export function Status({
  error,
  retry,
}: {
  error?: string;
  retry?: () => void;
}) {
  return (
    <article className="account stack" role={error ? "alert" : "status"}>
      {error || "Loading your space…"}
      {retry && <button onClick={retry}>Retry</button>}
      <a href="/spaces">Choose a space</a>
    </article>
  );
}
