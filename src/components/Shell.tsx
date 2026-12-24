import { MemberAvatar } from "./MemberAvatar";
import {
  House,
  ChevronDown,
  ShoppingBasket,
  ListChecks,
  Wallet,
  Plus,
  X,
  UserPlus,
  Grip,
  ArrowRight,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useRef, useLayoutEffect, type ReactNode } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { Theme } from "./Theme";
import { rupees } from "../lib/money";

export const brand = import.meta.env.VITE_APP_NAME || "Flatly";

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label={brand}>
      <img src="/mark.svg" alt="" width="34" height="34" />
      {brand}
    </Link>
  );
}

const navItems = [
  ["Home", House],
  ["Expenses", Wallet],
  ["Chores", ListChecks],
  ["Groceries", ShoppingBasket],
] as const;

export function Shell({
  base,
  name,
  count,
  children,
  names = [],
  avatars = [],
  owner,
  dateLabel,
}: {
  base: string;
  name: string;
  count: number;
  children: ReactNode;
  names?: string[];
  avatars?: (string | null)[];
  owner?: boolean;
  dateLabel?: string;
}) {
  const reduced = useReducedMotion();
  const formattedDate =
    dateLabel ||
    new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });

  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className="dock-rail">
        <Logo />
        <nav aria-label="Primary">
          {navItems.map(([title, Icon]) => (
            <NavLink
              key={title}
              aria-label={title}
              title={title}
              end
              to={base + (title === "Home" ? "" : "/" + title.toLowerCase())}
            >
              {({ isActive }) => (
                <>
                  {isActive &&
                    (reduced ? (
                      <span className="dock-pill" aria-hidden />
                    ) : (
                      <motion.span
                        layoutId="flatly-dock-pill"
                        className="dock-pill"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 32,
                        }}
                        aria-hidden
                      />
                    ))}
                  <Icon />
                  <span className="nav-label">{title}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main id="main-content">
        <header>
          <div className="space-date">
            <Link className="switch" to="/spaces">
              <span className="switch-icon" aria-hidden>
                <Grip />
              </span>
              <span className="switch-name">{name}</span>
              <ChevronDown size={16} />
            </Link>
            <span className="header-date">{formattedDate}</span>
          </div>
          <Link
            className="roster"
            to={base + "/members"}
            aria-label={`${count} ${count === 1 ? "member" : "members"}`}
          >
            <span aria-hidden>
              {names.slice(0, 4).map((n, i) => (
                <MemberAvatar key={i} name={n} avatar={avatars[i]} tone={i} />
              ))}
            </span>
            <span className="roster-count-num">{count}</span>
            <span className="roster-text">
              {count} {count === 1 ? "member" : "members"}
            </span>
          </Link>
          {owner && (
            <Link
              className="invite"
              aria-label="Invite"
              to={base + "/members#invite"}
            >
              <UserPlus size={16} />
              <span>Invite</span>
            </Link>
          )}
          <Theme />
        </header>
        {children}
      </main>
    </div>
  );
}

function Amount({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null),
    previous = useRef(value);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = value;
    if (old === value || reduced) return;
    const read = (v: string) =>
      Math.round(Number(v.replace(/[₹,]/g, "")) * 100);
    const control = animate(read(old), read(value), {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (n) => {
        if (ref.current) ref.current.textContent = rupees(Math.round(n));
      },
    });
    return () => control.stop();
  }, [value, reduced]);
  return (
    <b role="img" aria-label={value}>
      <span ref={ref} aria-hidden>
        {value}
      </span>
    </b>
  );
}

export function Home({
  name,
  greeting,
  owe,
  owed,
  add,
  base = "",
  debtors = [],
  choresDone = 0,
  choresTotal = 0,
  pendingTodayCount,
  groceriesOpen = 0,
  belowPanels,
  abovePanels,
  afterGreeting,
  children,
}: {
  name: string;
  greeting: string;
  owe: string;
  owed: string;
  add: () => void;
  base?: string;
  debtors?: { user_id: string; name: string; avatar?: string | null }[];
  choresDone?: number;
  choresTotal?: number;
  pendingTodayCount?: number;
  groceriesOpen?: number;
  afterGreeting?: ReactNode;
  belowPanels?: ReactNode;
  abovePanels?: ReactNode;
  children: ReactNode;
}) {
  const settled = owe === "₹0" && owed === "₹0";
  const pct = choresTotal ? Math.round((choresDone / choresTotal) * 100) : 100;
  const dueToday = pendingTodayCount ?? Math.max(0, choresTotal - choresDone);
  const choreWord = dueToday === 1 ? "chore" : "chores";
  const groceryWord = groceriesOpen === 1 ? "grocery" : "groceries";
  const r = 25;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <>
      <section className="home-greeting">
        <h1>
          <span className="two-tone-muted">{greeting},</span> {name}.
        </h1>
        <p className="sub">
          {settled ? (
            <>
              All settled.{" "}
              <strong style={{ color: "var(--text)" }}>
                {dueToday} {choreWord}
              </strong>{" "}
              and{" "}
              <strong style={{ color: "var(--text)" }}>
                {groceriesOpen} {groceryWord}
              </strong>{" "}
              left today.
            </>
          ) : (
            <>
              You have{" "}
              <strong style={{ color: "var(--text)" }}>
                {dueToday} {choreWord}
              </strong>{" "}
              and{" "}
              <strong style={{ color: "var(--text)" }}>
                {groceriesOpen} {groceryWord}
              </strong>{" "}
              for today.
            </>
          )}
        </p>
      </section>

      {afterGreeting}
      <section className="hero-grid" aria-label="Flat summary">
        {/* Tile 1: Sky Periwinkle — You're owed */}
        <Link className="tile tile-sky" to={base + "/expenses"}>
          <div className="tile-top">
            <span className="tile-title">You’re owed</span>
            <ArrowRight size={17} />
          </div>
          {debtors.length > 0 && (
            <div className="tile-avatars" aria-hidden>
              {debtors.slice(0, 4).map((person, i) => (
                <MemberAvatar key={person.user_id} name={person.name} avatar={person.avatar} tone={i} />
              ))}
            </div>
          )}
          <div className="tile-value-row" style={{ marginTop: "auto" }}>
            <Amount value={owed} />
          </div>
          <div className="tile-meta">
            <span>
              {debtors.length
                ? `From ${debtors.length} ${debtors.length === 1 ? "flatmate" : "flatmates"}`
                : "No open shares"}
            </span>
          </div>
        </Link>

        {/* Tile 2: Butter Lemon — You owe */}
        <Link className="tile tile-lemon" to={base + "/expenses"}>
          <div className="tile-top">
            <span className="tile-title">You owe</span>
            <span className="tile-chip">
              {settled ? "All settled" : owe === "₹0" ? "Clear" : "Open"}
            </span>
          </div>
          <div className="tile-value-row" style={{ marginTop: "auto" }}>
            <Amount value={owe} />
          </div>
          <div className="tile-meta">
            <span>{owe === "₹0" ? "Nothing due" : "Tap to settle"}</span>
            <span>{base ? "Expenses" : ""}</span>
          </div>
        </Link>

        {/* Tile 3: Rich Espresso — Chores Completion Ring */}
        <Link className="tile tile-espresso" to={base + "/chores"}>
          <div className="tile-top">
            <span className="tile-title">Chores done</span>
          </div>
          <div className="ring-row">
            <div className="ring-wrap" aria-hidden>
              <svg viewBox="0 0 62 62">
                <circle
                  cx="31"
                  cy="31"
                  r={r}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="6"
                />
                <circle
                  cx="31"
                  cy="31"
                  r={r}
                  fill="none"
                  stroke="#90b2ff"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                />
              </svg>
              <span className="ring-label">{pct}%</span>
            </div>
            <div>
              <div className="tile-big-num">
                {choresDone}
                <span style={{ fontSize: 16, opacity: 0.65 }}>
                  {" "}
                  / {choresTotal || 0}
                </span>
              </div>
              <small style={{ color: "var(--espresso-muted)" }}>
                {choresTotal - choresDone === 0
                  ? "All caught up"
                  : `${choresTotal - choresDone} remaining`}
              </small>
            </div>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill sky"
              style={{ transform: `scaleX(${pct / 100})` }}
            />
          </div>
        </Link>

        {/* Tile 4: Dashed Add Expense Tile */}
        <button className="tile tile-add" onClick={add}>
          <span className="tile-add-icon" aria-hidden>
            <Plus size={22} />
          </span>
          <span className="tile-add-label">Add expense</span>
        </button>
      </section>

      {abovePanels}
      <div className="panels">{children}</div>
      {belowPanels}
    </>
  );
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const originRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const origin = document.activeElement as HTMLElement;
    originRef.current = origin;
    const el = ref.current!;
    el.showModal();
    const a = origin?.getBoundingClientRect(),
      b = el.getBoundingClientRect();
    if (!reduced) {
      const mobile = window.innerWidth <= 760;
      const from = mobile
        ? "translateY(28px)"
        : title === "Add expense" && a?.width
          ? "translate(" +
            (a.left + a.width / 2 - b.left - b.width / 2) +
            "px," +
            (a.top + a.height / 2 - b.top - b.height / 2) +
            "px) scale(" +
            a.width / b.width +
            "," +
            a.height / b.height +
            ")"
          : "scale(0.96)";
      el.animate(
        [
          { transform: from, opacity: 0.2 },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: mobile ? 300 : 220,
          easing: mobile
            ? "cubic-bezier(0.32, 0.72, 0, 1)"
            : "cubic-bezier(0.23, 1, 0.32, 1)",
        },
      );
    }
    return () => {
      el.close();
      originRef.current?.focus({ preventScroll: true });
    };
  }, [title, reduced]);
  const dismiss = () => {
    const el = ref.current;
    if (closing.current || !el) return;
    closing.current = true;
    el.getAnimations().forEach((anim) => anim.cancel());
    const mobile = window.innerWidth <= 760;
    const anim = el.animate(
      [
        { transform: "none", opacity: 1 },
        reduced
          ? { opacity: 0 }
          : {
              transform: mobile ? "translateY(28px)" : "scale(0.96)",
              opacity: 0,
            },
      ],
      {
        duration: reduced ? 140 : mobile ? 220 : 160,
        easing: reduced
          ? "ease"
          : mobile
            ? "cubic-bezier(0.32, 0.72, 0, 1)"
            : "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "forwards",
      },
    );
    anim.finished.catch(() => {}).finally(() => close());
  };
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={dismiss}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
