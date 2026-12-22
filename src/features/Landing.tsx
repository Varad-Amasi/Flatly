import { pendingInvite } from "../lib/invites";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, RotateCcw, ReceiptText } from "lucide-react";
import { spaces } from "../lib/api";
import { divide, rupees } from "../lib/money";
import { brand, Logo } from "../components/Shell";
import { Theme } from "../components/Theme";
import { Check } from "../components/Checklist";
import { VenomButton } from "../components/effects/VenomButton";
import { DitherExplosion } from "../components/effects/DitherExplosion";
import { LiquidDistortion } from "../components/effects/LiquidDistortion";
import { SpiralGallery } from "../components/effects/SpiralGallery";
import "./landing.css";
const names = ["Ved", "Varad", "Dev", "Tanvi"];
function Demo() {
  const [split, set] = useState(false),
    [done, toggle] = useState([false, false]);
  return (
    <section className="demo" id="features" aria-label="Interactive demo">
      <div>
        <small>Interactive demo</small>
        <h2>
          Try a day in
          <br /> Flat 302.
        </h2>
        <button
          onClick={() => {
            set(false);
            toggle([false, false]);
          }}
        >
          <RotateCcw />
          Reset demo
        </button>
      </div>
      <article>
        <div className="row">
          <h3>Groceries</h3>
          <strong>₹1,200</strong>
        </div>
        {split ? (
          <div className="shares" role="status">
            {divide(120000, names).map((x) => (
              <span key={x.person}>
                {x.person}
                <strong>{rupees(x.paise)}</strong>
              </span>
            ))}
          </div>
        ) : (
          <button className="primary" onClick={() => set(true)}>
            <ReceiptText />
            Split between 4
          </button>
        )}
        {["Clean kitchen", "Buy milk"].map((title, i) => (
          <Check
            key={i}
            title={title}
            assignee={null}
            done={done[i]}
            details={done[i] ? (i ? "Purchased" : "Completed") : undefined}
            toggle={async () => toggle(done.map((x, j) => (i === j ? !x : x)))}
          />
        ))}
      </article>
    </section>
  );
}
export default function Landing({ uid }: { uid?: string }) {
  const list = useQuery({
    queryKey: [uid, "spaces"],
    queryFn: spaces,
    enabled: !!uid,
  });
  const selected =
    list.data?.find((s) => s.id === localStorage.getItem("space:" + uid)) ??
    list.data?.[0];
  const target = !uid
    ? "/register"
    : pendingInvite(uid)
      ? "/join"
      : selected
        ? "/s/" + selected.id
        : "/spaces";
  const action = (
    <VenomButton
      label="Get started"
      to={target}
      disabled={!!uid && list.isPending}
    />
  );
  return (
    <div className="landing">
      <header>
        <Logo />
        <nav>
          <a href="#features">Features</a>
          <a href="#steps">How it works</a>
        </nav>
        <Theme />
        <Link to={uid ? target : "/login"}>{uid ? "Open app" : "Sign in"}</Link>
        {action}
      </header>
      <main>
        <section className="hero">
          <div>
            <h1>
              Live together.
              <br />
              <em>Stress less.</em>
            </h1>
            <p>
              Split expenses, share chores and keep one shopping list for your
              flat.
            </p>
            <div className="actions">
              {action}
              <a href="#features">
                Try the demo <ArrowDown />
              </a>
            </div>
          </div>
          <LiquidDistortion />
        </section>
        <Demo />
        <SpiralGallery />
        <section id="steps">
          <h2>How it works</h2>
          <ol>
            {[
              [
                "Create your space",
                "Give your flat a name and make it your own.",
              ],
              [
                "Invite flatmates",
                "Send a private link to each person who lives with you.",
              ],
              [
                "Share the everyday",
                "Log a bill, pick up milk or check whose turn it is to clean.",
              ],
            ].map(([title, text], i) => (
              <li key={title}>
                <small>0{i + 1}</small>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="final">
          <DitherExplosion />
          <h2>{brand}</h2>
          {action}
        </section>
      </main>
      <footer>
        <Logo />
        <a href="#features">Features</a>
        <a href="#steps">How it works</a>
      </footer>
    </div>
  );
}
