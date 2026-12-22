import {
  House,
  ChevronDown,
  ShoppingBasket,
  ListChecks,
  Wallet,
  Plus,
  X,
  PanelLeft,
  UserPlus,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useRef, useLayoutEffect, useState, type ReactNode } from "react";
import { animate, useReducedMotion } from "motion/react";
import { Theme } from "./Theme";
import { rupees } from "../lib/money";
export const brand = import.meta.env.VITE_APP_NAME || "Flatly";
export function Logo() {
  return (
    <Link to="/" className="logo">
      <img src="/mark.svg" alt="" width="34" height="34" />
      {brand}
    </Link>
  );
}
export function Shell({
  base,
  name,
  count,
  children,
  names = [],
  owner,
}: {
  base: string;
  name: string;
  count: number;
  children: ReactNode;
  names?: string[];
  owner?: boolean;
}) {
  const [small, collapse] = useState(localStorage.getItem("compact") === "yes");
  return (
    <div className={"workspace " + (small ? "compact" : "")}>
      <aside>
        <Logo />
        <nav>
          {(
            [
              ["Home", House],
              ["Expenses", Wallet],
              ["Chores", ListChecks],
              ["Groceries", ShoppingBasket],
            ] as const
          ).map(([title, Icon]) => (
            <NavLink
              key={title}
              aria-label={title}
              end
              to={base + (title === "Home" ? "" : "/" + title.toLowerCase())}
            >
              <Icon />
              <span>{title}</span>
            </NavLink>
          ))}
        </nav>
        <button
          aria-label={small ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => {
            collapse(!small);
            localStorage.setItem("compact", small ? "no" : "yes");
          }}
        >
          <PanelLeft />
          {!small && "Collapse"}
        </button>
      </aside>
      <main>
        <header>
          <Link className="switch" to="/spaces">
            <span>{name}</span>
            <ChevronDown />
          </Link>
          <Link className="roster" to={base + "/members"}>
            <span aria-hidden>
              {names.slice(0, 4).map((n, i) => (
                <i key={i} className="avatar">
                  {n[0]}
                </i>
              ))}
            </span>
            <span>
              {count} {count === 1 ? "member" : "members"}
            </span>
          </Link>
          {owner && (
            <Link
              className="invite"
              aria-label="Invite"
              to={base + "/members#invite"}
            >
              <UserPlus />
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
      duration: 0.22,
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
  children,
}: {
  name: string;
  greeting: string;
  owe: string;
  owed: string;
  add: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <h1>
        {greeting}, {name}.
      </h1>
      <section
        className={
          "banner " + (Math.max(owe.length, owed.length) > 12 ? "wide" : "")
        }
      >
        <div className="totals">
          <div>
            <span>
              <ArrowUpRight />
              You owe
            </span>
            <Amount value={owe} />
          </div>
          <div>
            <span>
              <ArrowDownLeft />
              You’re owed
            </span>
            <Amount value={owed} />
          </div>
        </div>
        <div className="actions">
          {owe === "₹0" && owed === "₹0" && <small>All settled</small>}
          <button className="primary" onClick={add}>
            <Plus />
            Add expense
          </button>
        </div>
      </section>
      <div className="panels">{children}</div>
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
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const origin = document.activeElement as HTMLElement;
    const el = ref.current!;
    el.showModal();
    const a = origin?.getBoundingClientRect(),
      b = el.getBoundingClientRect();
    if (!reduced) {
      const from =
        title === "Add expense" && a?.width
          ? "translate(" +
            (a.left + a.width / 2 - b.left - b.width / 2) +
            "px," +
            (a.top + a.height / 2 - b.top - b.height / 2) +
            "px) scale(" +
            a.width / b.width +
            "," +
            a.height / b.height +
            ")"
          : "translateY(18px)";
      el.animate(
        [
          { transform: from, opacity: 0.25, borderRadius: "16px" },
          { transform: "none", opacity: 1 },
        ],
        { duration: 220, easing: "cubic-bezier(.2,.8,.3,1)" },
      );
    }
    return () => {
      el.close();
      origin?.focus({ preventScroll: true });
    };
  }, [title, reduced]);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
