import { pendingInvite } from "../lib/invites";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, RotateCcw, ReceiptText, Wallet, ListChecks, ShoppingBasket } from "lucide-react";
import { spaces } from "../lib/api";
import { divide, rupees } from "../lib/money";
import { brand, Logo } from "../components/Shell";
import { Theme } from "../components/Theme";
import { Check } from "../components/Checklist";
import { VenomButton } from "../components/effects/VenomButton";
import { DitherExplosion } from "../components/effects/DitherExplosion";
import { SpiralGallery } from "../components/effects/SpiralGallery";
import { SharedHomeIllustration } from "../components/effects/SharedHomeIllustration";
import "./landing.css";

const names = ["Ved", "Varad", "Dev", "Tanvi"];

function Demo({ visitor }: { visitor: boolean }) {
  const [split, set] = useState(false);
  const [done, toggle] = useState([false, false]);
  return (
    <section className="demo-band" id="features" aria-label="Interactive demo">
      <div className="demo-intro">
        <div>
          <span className="demo-home">Your shared space</span>
          <h2>Flat 302</h2>
          <p className="demo-copy">Practice with a sample bill and checklist. No account needed.</p>
        </div>
        <button className="demo-reset" onClick={() => { set(false); toggle([false, false]); }}>
          <RotateCcw size={16} /> Reset demo
        </button>
      </div>
      <article className="demo-sheet">
        <div className="demo-sheet-head">
          <div><span>Shared expense</span><h3>Groceries</h3></div>
          <strong>₹1,200</strong>
        </div>
        {split ? (
          <div className="shares" role="status">
            {divide(120000, names).map((x) => (
              <span key={x.person}>{x.person}<strong>{rupees(x.paise)}</strong></span>
            ))}
          </div>
        ) : (
          <button className="primary demo-split-btn" onClick={() => set(true)}>
            <ReceiptText size={18} /> Split between 4
          </button>
        )}
        <div className="demo-checks">
          <div className="demo-list-title">On the list</div>
          {["Clean kitchen", "Buy milk"].map((title, i) => (
            <Check key={i} title={title} assignee={null} done={done[i]}
              details={done[i] ? (i ? "Purchased" : "Completed") : undefined}
              toggle={async () => toggle(done.map((x, j) => (i === j ? !x : x)))} />
          ))}
        </div>
      </article>
      {visitor && <Link className="demo-account-link" to="/register">Create account</Link>}
    </section>
  );
}

export default function Landing({ uid }: { uid?: string }) {
  const list = useQuery({ queryKey: [uid, "spaces"], queryFn: spaces, enabled: !!uid });
  const selected = list.data?.find((s) => s.id === localStorage.getItem("space:" + uid)) ?? list.data?.[0];
  const target = !uid ? "/register" : pendingInvite(uid) ? "/join" : selected ? "/s/" + selected.id : "/spaces";
  const action = <VenomButton label="Get started" to={target} disabled={!!uid && list.isPending} />;

  return (
    <div className="landing">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="landing-header">
        <Logo />
        <nav aria-label="Page sections"><a href="#features">Demo</a><a href="#steps">How it works</a></nav>
        <div className="header-tools">
          <Theme />
          <Link className="header-signin" to={uid ? target : "/login"}>{uid ? "Open app" : "Sign in"}</Link>
          {action}
        </div>
      </header>
      <main id="main-content">
        <section className="hero">
          <div className="hero-copy">
            <h1>Make room for better living.</h1>
            <p>Bills, chores, and groceries together for your flat.</p>
            <div className="actions">{action}<a className="hero-link" href="#features">Try the demo <ArrowDown size={16} /></a></div>
          </div>
          <Demo visitor={!uid} />
        </section>

        <section className="everyday" aria-labelledby="everyday-title">
          <div className="everyday-heading"><h2 id="everyday-title">A little less to keep track of.</h2><p>Everything your flat shares, in one place.</p></div>
          <div className="everyday-grid">
            <article><span className="feature-icon"><Wallet size={24} /></span><h3>Expenses</h3><p>Split bills in rupees and see what’s settled.</p></article>
            <article><span className="feature-icon"><ListChecks size={24} /></span><h3>Chores</h3><p>Keep track of turns and what’s done.</p></article>
            <article><span className="feature-icon"><ShoppingBasket size={24} /></span><h3>Groceries</h3><p>Share the list, from milk to everything else.</p></article>
          </div>
        </section>

        <section className="together-section">
          <div className="together-copy"><h2>More room for the good stuff.</h2><p>Keep every split, turn, and shopping list in one shared room, so nobody chases reminders in the group chat.</p><a href="#steps">See how it works <ArrowDown size={16} /></a></div>
          <SharedHomeIllustration />
        </section>

        <div className="gallery-intro"><h2>A place for the everyday.</h2><p>Take a look around Flatly.</p></div>
        <SpiralGallery />

        <section id="steps" className="steps-section">
          <div className="steps-head"><h2>How it works</h2><p>Three steps from moving in to never arguing over milk again.</p></div>
          <ol className="steps-ledger">
            {[
              ["Create your space", "Name your flat. Flatly detects your timezone and keeps bills and chores in that space."],
              ["Invite flatmates", "Generate a private single-use link for each person who lives with you. Links expire in 48 hours."],
              ["Run the everyday", "Log rent or groceries with exact rupee splits, rotate chores, and mark repayments when settled."],
            ].map(([title, text], i) => <li key={title}><span className="step-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </section>
        <section className="final"><DitherExplosion /><div><h2>Make yourself at home.</h2><p>Shared living, clearly kept.</p>{action}</div></section>
      </main>
      <footer className="landing-footer"><div><Logo /><p>Shared living, clearly kept.</p></div><div className="footer-links"><a href="#features">Demo</a><a href="#steps">How it works</a><Link to={uid ? target : "/login"}>{uid ? "Open app" : "Sign in"}</Link></div><span>{brand}</span></footer>
    </div>
  );
}
