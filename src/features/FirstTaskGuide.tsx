import {
  createContext, useContext, useEffect, useId, useRef, useState, type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, MousePointer2 } from "lucide-react";
import { firstTask, firstTasks } from "../lib/profile";

const lessons = {
  expenses: {
    title: "Add a shared bill",
    start: "Select Add expense to open the form.",
    edit: "Enter what you paid and the amount, then review the split before saving.",
    saved: "Your flatmates can see the bill and their shares in Expenses.",
  },
  chores: {
    title: "Add a chore",
    start: "Select Add chore to give a household task a name, a person, and a date.",
    edit: "Pick who’s doing it and when it’s due. Select Save chore to add it to the shared list.",
    saved: "The chore is on the shared list. You can check it off when it’s done.",
  },
  groceries: {
    title: "Add something to the list",
    start: "Enter an item name or tap one of the quick picks.",
    edit: "Add a quantity if it helps, then select Add item to put it on the shared list.",
    saved: "The item is on the list. Any flatmate can mark it bought.",
  },
} as const;

type Phase = "start" | "edit" | "saved";
type Task = keyof typeof lessons;
type Guide = {
  task?: Task;
  phase: Phase;
  advance: () => void;
  restart: () => void;
  complete: () => void;
  dismiss: () => void;
};
const GuideContext = createContext<Guide>({
  phase: "start",
  advance: () => {},
  restart: () => {},
  complete: () => {},
  dismiss: () => {},
});

export function useFirstTaskGuide(task: Task) {
  const guide = useContext(GuideContext);
  return guide.task === task ? guide : null;
}

export function FirstTaskGuide({ view, children }: { view: string; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const task = firstTask(location.state?.tutorial);
  const activeTask = task === view ? task : undefined;
  const [progress, setProgress] = useState<{ key: string; phase: Phase }>();
  const phase = progress?.key === location.key ? progress.phase : "start";

  function change(phase: Phase) {
    setProgress({ key: location.key, phase });
  }

  return (
    <GuideContext.Provider value={{
      task: activeTask,
      phase,
      advance: () => change("edit"),
      restart: () => change("start"),
      complete: () => change("saved"),
      dismiss: () => navigate(location.pathname + location.search + location.hash, {
        replace: true,
        preventScrollReset: true,
      }),
    }}>
      {children}
    </GuideContext.Provider>
  );
}

export function GuideAnchor({
  task, phases, inline = false, children,
}: {
  task: Task;
  phases: Phase[];
  inline?: boolean;
  children: (description?: string) => ReactNode;
}) {
  const guide = useFirstTaskGuide(task);
  const shown = !!guide && phases.includes(guide.phase);
  const id = useId();
  const target = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shown || guide?.phase !== "start") return;
    const anchor = target.current;
    const bounds = anchor?.getBoundingClientRect();
    const dock = document.querySelector(".dock-rail")?.getBoundingClientRect();
    const bottom = dock && window.innerWidth < 1024 ? dock.top : window.innerHeight;
    if (bounds && (bounds.top < 0 || bounds.bottom > bottom)) {
      anchor?.scrollIntoView({ block: "center", behavior: "instant" });
    }
    // Keep the mobile keyboard closed until the user taps a field.
    const control = anchor?.querySelector("button");
    (control ?? anchor)?.focus({ preventScroll: true });
  }, [shown, guide?.phase]);

  const lesson = lessons[task];
  const phase = guide?.phase ?? "start";
  const saved = phase === "saved";

  function close() {
    const anchor = target.current;
    const first = anchor?.querySelector<HTMLElement>("button, input, a");
    (first instanceof HTMLInputElement ? anchor : first ?? anchor)?.focus({ preventScroll: true });
    guide?.dismiss();
  }

  return (
    <div className={`tour-anchor${inline ? " tour-inline" : ""}${shown ? " is-guided" : ""}`}
      onKeyDown={(event) => {
        if (shown && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <div ref={target} className="tour-target" tabIndex={-1} aria-describedby={shown ? id : undefined}>
        {children(shown ? id : undefined)}
      </div>
      {shown && <aside className="tour-popover" aria-labelledby={id + "-title"}>
        <div role="status">
          <h3 id={id + "-title"}>{saved ? "You’re all set" : lesson.title}</h3>
          <p id={id}>{lesson[phase]}</p>
        </div>
        <button type="button" onClick={close} className="tour-dismiss">
          {saved ? "Done" : "Skip guide"}
        </button>
      </aside>}
    </div>
  );
}

export function ReplayGuide({ base }: { base: string }) {
  return (
    <details className="replay-guide">
      <summary><MousePointer2 aria-hidden size={16} /> Replay guide <ChevronDown aria-hidden size={16} /></summary>
      <div>
        {firstTasks.map(({ id, label }) => (
          <Link key={id} to={base + "/" + id} state={{ tutorial: id }}>{label}</Link>
        ))}
      </div>
    </details>
  );
}
