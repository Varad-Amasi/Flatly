import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Copy, Home as HomeIcon, Users } from "lucide-react";
import { celebrate } from "../components/effects/DitherExplosion";
import { Theme } from "../components/Theme";
import { Logo } from "../components/Shell";
import { MemberAvatar } from "../components/MemberAvatar";
import {
  avatarPresets,
  firstTasks,
  hasCompletedTour,
  presetAvatar,
  rememberFirstTask,
  takeFirstTask,
} from "../lib/profile";
import { Status } from "../components/Routes";
import { Form, field } from "../components/Form";
import { auth, cache, result, spaces, type People } from "../lib/api";
import {
  createSpace,
  issueInvite,
  joinSpace,
  revokeInvites,
} from "../lib/localDb";
import {
  clearInvite,
  pendingInvite,
  waitForConfirmation,
} from "../lib/invites";

export function Account({ uid }: { uid?: string }) {
  const page = useLocation().pathname;
  const register = page === "/register";
  const join = page === "/join";
  const scene = register ? "register" : join ? "join" : uid ? "spaces" : "login";
  const illustration = `/illustrations/${scene}.webp`;
  const go = useNavigate();
  const [confirm, set] = useState(false);
  const [profileStep, setProfileStep] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [guideChoice, setGuideChoice] = useState("");
  const accountHeading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (moveFocus.current) {
      accountHeading.current?.focus();
      moveFocus.current = false;
    }
  }, [profileStep]);
  const [invalid, report] = useState<Record<string, string>>({});
  const [demoEmail, setDemoEmail] = useState("");
  const [demoPass, setDemoPass] = useState("");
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
    const task = uid ? takeFirstTask(uid) : undefined;
    if (task) {
      go(`/s/${s}/${task}`, { replace: true, state: { tutorial: task } });
    } else {
      go("/s/" + s, { replace: true });
    }
    if (first && !task) celebrate("onboard");
  };
  if (!uid && page !== "/login" && !register && !join)
    return <Navigate replace to="/login" />;
  if (uid && (register || page === "/login")) {
    if (token) return <Navigate replace to="/join" />;
    if (!register && list.isLoading) return <Status />;
    const lastSpace = list.data?.find((space) => space.id === localStorage.getItem("space:" + uid));
    if (!register && lastSpace) {
      return (
        <Navigate
          replace
          to={"/s/" + lastSpace.id}
          state={hasCompletedTour(uid) ? undefined : { tutorial: "home" }}
        />
      );
    }
    return <Navigate replace to="/spaces" />;
  }
  if (uid && list.error && !join)
    return <Status error={list.error.message} retry={list.refetch} />;
  if (uid && list.isLoading && !join) return <Status />;
  return (
    <main className="auth">
      <article className="account stack">
        <div className="row account-brand-row">
          <Logo />
          <img className="page-illustration account-illustration-small" src={illustration} alt="" width={90} height={60} />
          <Theme />
        </div>
        {register && (
          <small className="step-pill">Step {profileStep ? 2 : 1} of 2</small>
        )}
        {join ? (
          <>
            <h2>Join a space</h2>
            <p className="page-head-sub" style={{ marginTop: -8 }}>
              {token
                ? uid
                  ? "Accept the invitation to open your flat."
                  : "Sign in or create an account to use your invitation."
                : "Paste the invite link or code your flatmate shared with you."}
            </p>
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
                const s = await result(joinSpace(code));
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
            {!uid && token && <Link to="/register">Create account</Link>}
            <Link to={uid ? "/spaces" : "/"} onClick={() => clearInvite(uid)}>
              Cancel
            </Link>
          </>
        ) : !uid ? (
          <>
            <h2 ref={accountHeading} tabIndex={-1}>
              {register ? (profileStep ? "Set up your profile" : "Create account") : "Sign in to Flatly"}
            </h2>
            {token && <p className="page-head-sub">Your invitation is ready. You’ll return to it after signing in.</p>}
            {confirm ? (
              <p role="status">Check your email to confirm your account, then sign in.</p>
            ) : register && profileStep ? (
              <Form
                key="profile"
                label="Register"
                submit={async (f) => {
                  const name = field(f, "name");
                  if (!name) throw Error("Enter your display name");
                  const { session, user } = await result(auth.signUp({
                    email: demoEmail.trim(),
                    password: demoPass,
                    options: { data: { name, avatar: presetAvatar(field(f, "avatar")) } },
                  }));
                  if (user) rememberFirstTask(user.id, f.get("firstTask"));
                  setDemoPass("");
                  if (!session) {
                    if (user && token) waitForConfirmation(user.id, token);
                    set(true);
                  }
                }}
              >
                <label>
                  Display name
                  <input name="name" autoComplete="nickname" required maxLength={100}
                    value={profileName} onChange={(event) => setProfileName(event.target.value)} />
                  <small>This name is visible to everyone in your flat.</small>
                </label>
                <fieldset className="profile-options">
                  <legend>Avatar</legend>
                  <small>Everyone in your flat can see your choice.</small>
                  <div className="avatar-picker">
                    {[{ id: "", label: "Initials" }, ...avatarPresets].map(({ id, label }, index) => (
                      <label key={label} className="avatar-option">
                        <input type="radio" name="avatar" value={id} checked={avatar === id}
                          onChange={() => setAvatar(id)} />
                        <MemberAvatar name={profileName} avatar={id} tone={index} />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="profile-options">
                  <legend>What would you like to try first?</legend>
                  <div className="first-task-picker">
                    {[...firstTasks, { id: "", label: "Explore on my own" }].map(({ id, label }) => (
                      <label key={label}>
                        <input type="radio" name="firstTask" value={id} checked={guideChoice === id}
                          onChange={() => setGuideChoice(id)} />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </Form>
            ) : (
              <Form
                key={page}
                label={register ? "Continue" : "Sign in"}
                submit={async (f) => {
                  if (register) {
                    moveFocus.current = true;
                    setProfileStep(true);
                    return;
                  }
                  const { error } = await auth.signInWithPassword({
                    email: field(f, "email"), password: String(f.get("password")),
                  });
                  if (error) throw error;
                }}
              >
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    {...validation("email")}
                    autoComplete="email"
                    value={demoEmail}
                    onChange={(e) => setDemoEmail(e.target.value)}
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
                    value={demoPass}
                    onChange={(e) => setDemoPass(e.target.value)}
                    required
                  />
                  {invalid.password && (
                    <small role="alert">{invalid.password}</small>
                  )}
                </label>
                <small id="passwordHelp">Use at least six characters.</small>
              </Form>
            )}
            {register && profileStep && !confirm ? (
              <button type="button" className="secondary" onClick={() => {
                moveFocus.current = true;
                setProfileStep(false);
              }}>Back to account details</button>
            ) : (
              <Link
                to={register ? "/login" : "/register"}
                onClick={() => {
                  set(false);
                  setProfileStep(false);
                  report({});
                  setDemoEmail("");
                  setDemoPass("");
                }}
              >
                {register ? "Back to sign in" : "Create account"}
              </Link>
            )}
            {!register && !token && (
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 18,
                  background: "var(--bg)",
                  fontSize: 13,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <span className="count-pill sky" style={{ marginBottom: 4 }}>
                    Demo account
                  </span>
                  <small style={{ color: "var(--text)" }}>
                    ved@flatly.local / flatly123
                  </small>
                </div>
                <button
                  type="button"
                  style={{ minHeight: 36, padding: "6px 14px", fontSize: 13 }}
                  onClick={() => {
                    setDemoEmail("ved@flatly.local");
                    setDemoPass("flatly123");
                    report({});
                  }}
                >
                  Fill demo login
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <h2>Your spaces</h2>
            {list.data?.map((s) => (
              <Link className="space-card" key={s.id} to={"/s/" + s.id}>
                <span className="flex items-center gap-3">
                  <span className="switch-icon" aria-hidden>
                    <HomeIcon />
                  </span>
                  {s.name}
                </span>
                <span className="count-pill">
                  Open <ArrowRight size={14} />
                </span>
              </Link>
            ))}
            <Form
              label="Create your space"
              submit={async (f) => {
                const label = field(f, "name");
                if (!label) throw Error("Enter a name");
                await enter(await result(createSpace(label)));
              }}
            >
              <label>
                New space name
                <input
                  name="name"
                  placeholder="Flat 302, Hostel B-14…"
                  required
                  maxLength={100}
                />
              </label>
            </Form>
            <Link to="/join">Join with an invitation</Link>
            <Form
              label="Sign out"
              variant="secondary"
              submit={async () => {
                const { error } = await auth.signOut();
                if (error) throw error;
                clearInvite(uid);
              }}
            />
          </>
        )}
      </article>
      <figure className="auth-illustration">
        <img src={illustration} alt="" width={900} height={600} />
      </figure>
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
  const [copied, setCopied] = useState(false);
  const { hash } = useLocation();
  const inviteHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (hash === "#invite") inviteHeading.current?.focus();
  }, [hash, owner]);
  return (
    <article className="stack" style={{ maxWidth: 680, marginInline: "auto" }}>
      <div className="section-heading">
        <span className="icon-badge sky" aria-hidden>
          <Users />
        </span>
        <h2>Members</h2>
        <span className="count-pill sky">{people.length}</span>
        <img className="page-illustration" src="/illustrations/members.webp" alt="" width={120} height={80} />
      </div>
      <div>
        {people.map((m, i) => (
          <div className="row" key={m.id}>
            <span className="flex items-center gap-3">
              <MemberAvatar name={m.name} avatar={m.avatar} tone={i} />
              <span style={{ fontWeight: 560 }}>{m.name}</span>
            </span>
            <span
              className={"count-pill " + (m.role === "owner" ? "amber" : "")}
            >
              {m.role}
            </span>
          </div>
        ))}
      </div>
      {owner && (
        <>
          <h3 id="invite" ref={inviteHeading} tabIndex={-1}>Invite flatmates</h3>
          <p>
            Each link works once for 48 hours. Create a separate link for each
            flatmate.
          </p>
          <Form
            label="Create invite link"
            submit={async () => {
              show("");
              show(
                location.origin +
                  "/join#invite=" +
                  (await result(issueInvite(s))),
              );
              set("");
            }}
          />
          {url && (
            <label>
              Invite link
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  readOnly
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  type="button"
                  style={{ flex: "none" }}
                  onClick={async () => {
                    await navigator.clipboard?.writeText(url).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </label>
          )}
          <Form
            label="Revoke all invites"
            variant="danger"
            submit={async () => {
              await result(revokeInvites(s));
              show("");
              set("Invitations revoked.");
            }}
          />
          {notice && <p role="status">{notice}</p>}
        </>
      )}
    </article>
  );
}
