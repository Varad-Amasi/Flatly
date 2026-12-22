import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { celebrate } from "../components/effects/DitherExplosion";
import { Theme } from "../components/Theme";
import { Logo } from "../components/Shell";
import { Status } from "../components/Routes";
import { Form, field } from "../components/Form";
import { cache, db, result, spaces, type People } from "../lib/api";
import {
  clearInvite,
  pendingInvite,
  waitForConfirmation,
} from "../lib/invites";
export function Account({ uid }: { uid?: string }) {
  const page = useLocation().pathname;
  const register = page === "/register";
  const join = page === "/join";
  const go = useNavigate();
  const [confirm, set] = useState(false);
  const [invalid, report] = useState<Record<string, string>>({});
  const validate = (e: React.FocusEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    report((prev) => ({
      ...prev,
      [input.name]:
        input.validity.valid && (input.name !== "name" || input.value.trim())
          ? ""
          : input.name === "email"
            ? "Enter a valid email address"
            : input.name === "name"
              ? "Enter your name"
              : "Use at least six characters",
    }));
  };
  const validation = (name: string) => ({
    onBlur: validate,
    onInput: () => report((prev) => ({ ...prev, [name]: "" })),
    "aria-invalid": !!invalid[name],
  });
  const token = pendingInvite(uid);
  const list = useQuery({
    queryKey: [uid, "spaces"],
    queryFn: spaces,
    enabled: !!uid,
  });
  const enter = async (s: string) => {
    const first = list.data?.length === 0;
    await cache.invalidateQueries({ queryKey: [uid, "spaces"] });
    go("/s/" + s, { replace: true });
    if (first) celebrate("onboard");
  };
  if (!uid && page != "/login" && !register && !(join && !token))
    return <Navigate replace to="/login" />;
  if (uid && (register || page === "/login"))
    return <Navigate replace to={token ? "/join" : "/spaces"} />;
  if (uid && list.error)
    return <Status error={list.error.message} retry={list.refetch} />;
  if (uid && list.isLoading) return <Status />;
  return (
    <main className="auth">
      <article className="account stack">
        <div className="row">
          <Logo />
          <Theme />
        </div>
        {(register || (uid && !list.data?.length)) && (
          <small>
            {!uid ? "Step 1 of 2 · Your account" : "Step 2 of 2 · Your flat"}
          </small>
        )}
        {join ? (
          <>
            <h2>Join a space</h2>
            <Form
              label={uid ? "Join space" : "Continue to sign in"}
              submit={async (f) => {
                const code = field(f, "code").split("#invite=").pop()!;
                if (!/^[a-f0-9]{64}$/.test(code))
                  throw Error(
                    "Invalid invitation. Ask your flatmate for a new link.",
                  );
                sessionStorage.setItem("invite", code);
                if (!uid) {
                  go("/login");
                  return;
                }
                const s = await result(db.rpc("join_space", { code }));
                clearInvite(uid);
                await enter(s);
              }}
            >
              <label>
                Invite link or code
                <input
                  name="code"
                  type="password"
                  autoComplete="off"
                  defaultValue={token || ""}
                  required
                />
              </label>
            </Form>
            <Link to="/spaces" onClick={() => clearInvite(uid)}>
              Cancel
            </Link>
          </>
        ) : !uid ? (
          <>
            <h2>{register ? "Create account" : "Welcome back"}</h2>
            {confirm ? (
              <p role="status">
                Check your email to confirm your account, then sign in.
              </p>
            ) : (
              <Form
                key={page}
                label={register ? "Register" : "Sign in"}
                submit={async (f) => {
                  const email = field(f, "email"),
                    password = String(f.get("password"));
                  if (register) {
                    const name = field(f, "name");
                    if (!name) throw Error("Enter your name");
                    const { session, user } = await result(
                      db.auth.signUp({
                        email,
                        password,
                        options: {
                          data: { name },
                          emailRedirectTo: location.origin + "/login",
                        },
                      }),
                    );
                    if (!session) {
                      if (user && token) waitForConfirmation(user.id, token);
                      set(true);
                    }
                  } else {
                    const { error } = await db.auth.signInWithPassword({
                      email,
                      password,
                    });
                    if (error) throw error;
                  }
                }}
              >
                {register && (
                  <label>
                    Your name
                    <input
                      name="name"
                      required
                      maxLength={100}
                      {...validation("name")}
                    />
                    {invalid.name && <small role="alert">{invalid.name}</small>}
                  </label>
                )}
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    {...validation("email")}
                    autoComplete="email"
                    required
                  />
                  {invalid.email && <small role="alert">{invalid.email}</small>}
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    aria-describedby="passwordHelp"
                    type="password"
                    {...validation("password")}
                    minLength={6}
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    required
                  />
                  {invalid.password && (
                    <small role="alert">{invalid.password}</small>
                  )}
                </label>
                <small id="passwordHelp">Use at least six characters.</small>
              </Form>
            )}
            <Link
              to={register ? "/login" : "/register"}
              onClick={() => {
                set(false);
                report({});
              }}
            >
              {register ? "Back to sign in" : "Create account"}
            </Link>
          </>
        ) : (
          <>
            <h2>Your spaces</h2>
            {list.data?.map((s) => (
              <Link key={s.id} to={"/s/" + s.id}>
                {s.name} →
              </Link>
            ))}
            <Form
              label="Create your space"
              submit={async (f) => {
                const label = field(f, "name");
                if (!label) throw Error("Enter a name");
                await enter(await result(db.rpc("create_space", { label })));
              }}
            >
              <label>
                New space name
                <input name="name" required maxLength={100} />
              </label>
            </Form>
            <Link to="/join">Join with an invitation</Link>
            <Form
              label="Sign out"
              submit={async () => {
                const { error } = await db.auth.signOut({ scope: "local" });
                if (error) throw error;
                clearInvite(uid);
              }}
            />
          </>
        )}
      </article>
      <div className="authPhoto">
        <img src={register ? "/5331214.jpg" : "/7683817.jpg"} alt="" />
      </div>
    </main>
  );
}
export function Members({
  people,
  owner,
  s,
}: {
  people: People;
  owner: boolean;
  s: string;
}) {
  const [url, show] = useState("");
  const [notice, set] = useState("");
  return (
    <article className="stack">
      <h2>Members</h2>
      {people.map((m) => (
        <div className="row" key={m.id}>
          {m.name}
          <small>{m.role}</small>
        </div>
      ))}
      {owner && (
        <>
          <p>
            Each link works once for 48 hours. Create a separate link for each
            flatmate.
          </p>
          <span id="invite" />
          <Form
            label="Create invite link"
            submit={async () => {
              show("");
              show(
                location.origin +
                  "/join#invite=" +
                  (await result(db.rpc("issue_invite", { s }))),
              );
              set("");
            }}
          />
          {url && (
            <label>
              Invite link
              <input readOnly value={url} onFocus={(e) => e.target.select()} />
            </label>
          )}
          <Form
            label="Revoke all invites"
            submit={async () => {
              await result(db.rpc("revoke_invite", { s }));
              show("");
              set("Invitations revoked.");
            }}
          />
          <p role="status">{notice}</p>
        </>
      )}
    </article>
  );
}
