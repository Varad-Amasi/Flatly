import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { Shell, Home, Dialog } from "../src/components/Shell";
import "../src/style.css";
import { useState } from "react";
function Sample() {
  const [open, set] = useState(false);
  return (
    <MemoryRouter>
      <Shell base="/" name={"Flat 302 • Long building name"} count={4}>
        <Home
          greeting="Good morning"
          name={"Varad".repeat(12)}
          owe="₹1,23,456.78"
          owed="₹1,23,456.78"
          add={() => set(true)}
        >
          {["Today’s chores", "Groceries"].map((t) => (
            <article key={t}>
              <h2>{t}</h2>
              {Array.from({ length: 8 }, (_, i) => (
                <label key={i}>
                  <input type="checkbox" />
                  Item {i}
                </label>
              ))}
            </article>
          ))}
        </Home>
        {open && (
          <Dialog title="Add expense" close={() => set(false)}>
            <input aria-label="Description" />
          </Dialog>
        )}
      </Shell>
    </MemoryRouter>
  );
}
createRoot(document.getElementById("root")!).render(<Sample />);
