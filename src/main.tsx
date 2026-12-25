import { useHouseholdSync } from "./lib/useHouseholdSync";
import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { AppRoutes, Status } from "./components/Routes";
import { Shell, brand } from "./components/Shell";
import { captureInvite, clearInvite } from "./lib/invites";
import { Account, Members } from "./features/Account";
import { FirstTaskGuide } from "./features/FirstTaskGuide";
import { auth, cache, spaces, roster } from "./lib/api";
import "./style.css";
const Dashboard = lazy(() =>
  import("./features/Dashboard").then((module) => ({
    default: module.Dashboard,
  })),
);
import { Confirmation } from "./components/effects/DitherExplosion";
const Landing = lazy(() => import("./features/Landing"));
captureInvite();
document.title = brand;
function Household({ uid }: { uid: string }) {
  const s = useParams().spaceId!;
  const view = useLocation().pathname.split("/")[3] || "";
  const list = useQuery({ queryKey: [uid, "spaces"], queryFn: spaces });
  const space = list.data?.find((x) => x.id === s);
  const members = useQuery({
    queryKey: [uid, s, "people"],
    queryFn: () => roster(s),
    enabled: !!space,
  });
  useHouseholdSync(uid, s, !!space);
  useEffect(() => {
    if (space) localStorage.setItem("space:" + uid, s);
  }, [uid, s, space]);
  if ((list.error && !list.data) || (members.error && !members.data))
    return (
      <Status
        error={(list.error || members.error)?.message}
        retry={() => {
          list.refetch();
          if (space) members.refetch();
        }}
      />
    );
  if (list.isPending || (space && members.isPending)) return <Status />;
  const people = members.data || [];
  const me = people.find((m) => m.user_id === uid);
  if (!space || !me)
    return (
      <Status
        error="Space unavailable. Check your invitation or switch accounts."
        retry={() => {
          list.refetch();
          if (space) members.refetch();
        }}
      />
    );
  return (
    <FirstTaskGuide key={s} uid={uid} view={view} base={"/s/" + s}>
      <Shell
        names={people.map((p) => p.name)}
        avatars={people.map((p) => p.avatar)}
        owner={me.role === "owner"}
        key={s}
        name={space.name}
        count={people.length}
        base={"/s/" + s}
      >
        {(list.error || members.error) && (
          <div role="alert" className="row">
            Couldn’t refresh your space.
            <button
              onClick={() => {
                list.refetch();
                members.refetch();
              }}
            >
              Retry
            </button>
          </div>
        )}
        {view === "members" ? (
          <Members s={s} people={people} owner={me.role === "owner"} />
        ) : (
          <Suspense fallback={<Status />}>
            <Dashboard
              key={s}
              uid={uid}
              s={s}
              people={people}
              zone={space.timezone}
              view={view}
            />
          </Suspense>
        )}
      </Shell>
    </FirstTaskGuide>
  );
}
function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);
  const [uid, set] = useState<string | null>();
  useEffect(() => {
    let previous: string | undefined;
    const { data } = auth.onAuthStateChange((_, session) => {
      const next = session?.user.id;
      if (previous !== next) {
        if (previous) clearInvite(previous);
        cache.clear();
        previous = next;
      }
      set(next ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (uid === undefined) return <Status />;
  return (
    <AppRoutes
      landing={
        <Suspense fallback={<Status />}>
          <Landing uid={uid || undefined} />
        </Suspense>
      }
      account={<Account uid={uid || undefined} />}
      household={
        uid ? (
          <Household key={uid} uid={uid} />
        ) : (
          <Navigate replace to="/login" />
        )
      }
    />
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <QueryClientProvider client={cache}>
      <App />
      <Confirmation />
    </QueryClientProvider>
  </BrowserRouter>,
);
