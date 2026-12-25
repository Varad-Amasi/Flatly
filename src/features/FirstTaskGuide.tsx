import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, MousePointer2 } from "lucide-react";
import {
  firstTask,
  firstTasks,
  hasCompletedTour,
  markTourCompleted,
} from "../lib/profile";

type Task = "expenses" | "chores" | "groceries";
type TourKind = "home" | Task;
type Phase = "start" | "edit" | "saved";

type Rect = { top: number; left: number; width: number; height: number };

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const CUTOUT_PAD = 8;
const VIEW_PAD = 16;

const lessons: Record<
  Task,
  {
    title: string;
    totalSteps: number;
    copy: Record<Phase, { step: string; body: ReactNode }>;
  }
> = {
  expenses: {
    title: "Add a shared bill",
    totalSteps: 2,
    copy: {
      start: {
        step: "Step 1 of 2",
        body: (
          <>
            Click the highlighted <strong>Add expense</strong> button to open
            the bill form.
          </>
        ),
      },
      edit: {
        step: "Step 2 of 2",
        body: (
          <>
            Enter what you paid and the amount, review the split, then click{" "}
            <strong>Save expense</strong>.
          </>
        ),
      },
      saved: {
        step: "All done",
        body: "Your flatmates can now see the bill and their shares in Expenses.",
      },
    },
  },
  chores: {
    title: "Add a chore",
    totalSteps: 2,
    copy: {
      start: {
        step: "Step 1 of 2",
        body: (
          <>
            Click the highlighted <strong>Add chore</strong> button to assign a
            task, a flatmate, and a due date.
          </>
        ),
      },
      edit: {
        step: "Step 2 of 2",
        body: (
          <>
            Pick who’s doing it and when it’s due, then click{" "}
            <strong>Save chore</strong>.
          </>
        ),
      },
      saved: {
        step: "All done",
        body: "The chore is on the shared list. You can check it off when it’s done.",
      },
    },
  },
  groceries: {
    title: "Add something to the list",
    totalSteps: 2,
    copy: {
      start: {
        step: "Step 1 of 2",
        body: (
          <>
            Enter an item in the highlighted <strong>Item name</strong> field or
            tap a quick pick above.
          </>
        ),
      },
      edit: {
        step: "Step 2 of 2",
        body: (
          <>
            Add a quantity if it helps, then click <strong>Add item</strong>{" "}
            to save it to the shared list.
          </>
        ),
      },
      saved: {
        step: "All done",
        body: "The item is on the list. Any flatmate can mark it bought.",
      },
    },
  },
};

type HomeStepDef = {
  id: string;
  selector: string;
  fallbackSelector?: string;
  title: string;
  body: (opts: { isFallback: boolean; interacted: boolean }) => ReactNode;
};

const homeSteps: HomeStepDef[] = [
  {
    id: "add-expense",
    selector: ".tile-add",
    title: "Log your first bill",
    body: () => (
      <>
        Click <strong>Add expense</strong> anytime to log rent, Wi-Fi, or
        groceries and split them equally or with custom shares.
      </>
    ),
  },
  {
    id: "chores",
    selector: '.dock-rail nav a[href$="/chores"]',
    title: "Track flat chores",
    body: ({ interacted }) => (
      <>
        {interacted ? "Nice! Next, click " : "Open "}
        <strong>Chores</strong> to assign tasks, see what’s due today, and
        check them off together.
      </>
    ),
  },
  {
    id: "groceries",
    selector: '.dock-rail nav a[href$="/groceries"]',
    title: "Share one grocery list",
    body: ({ interacted }) => (
      <>
        {interacted ? "You’re in Chores! Next, click " : "Open "}
        <strong>Groceries</strong> to add items once so nobody buys milk
        twice.
      </>
    ),
  },
  {
    id: "invite",
    selector: "header .invite",
    fallbackSelector: "header .roster",
    title: "Invite your flatmates",
    body: ({ isFallback, interacted }) =>
      isFallback ? (
        <>
          {interacted ? "You’re in Groceries! Tap the " : "Tap the "}
          <strong>members badge</strong> to see everyone sharing this flat, or
          click <strong>Done</strong> to start using Flatly.
        </>
      ) : (
        <>
          {interacted ? "You’re in Groceries! Click " : "Click "}
          <strong>Invite</strong> to create a private single-use link for each
          flatmate, or click <strong>Done</strong> to finish.
        </>
      ),
  },
];

type Guide = {
  uid?: string;
  tour?: TourKind;
  task?: Task;
  phase: Phase;
  paused: boolean;
  pauseForModal: () => void;
  resumeAfterModal: () => void;
  advance: () => void;
  restart: () => void;
  complete: () => void;
  dismiss: () => void;
};

const GuideContext = createContext<Guide>({
  phase: "start",
  paused: false,
  pauseForModal: () => {},
  resumeAfterModal: () => {},
  advance: () => {},
  restart: () => {},
  complete: () => {},
  dismiss: () => {},
});

export function useFirstTaskGuide(task: Task) {
  const guide = useContext(GuideContext);
  return guide.task === task ? guide : null;
}

export function useActiveTour() {
  const guide = useContext(GuideContext);
  return guide.tour ? guide : null;
}

function normalizeTour(value: unknown): TourKind | undefined {
  if (value === "home") return "home";
  return firstTask(value);
}

function measureRect(el: HTMLElement | null): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function computePopoverLayout(
  target: Rect,
  cardSize: { width: number; height: number },
  viewport: { width: number; height: number },
) {
  const dock = document.querySelector(".dock-rail")?.getBoundingClientRect();
  const safeBottom =
    dock && viewport.width < 1024 ? Math.min(viewport.height, dock.top) : viewport.height;
  const safeTop = VIEW_PAD;
  const gap = 14;

  const padded: Rect = {
    top: target.top - CUTOUT_PAD,
    left: target.left - CUTOUT_PAD,
    width: target.width + CUTOUT_PAD * 2,
    height: target.height + CUTOUT_PAD * 2,
  };

  const spaceBelow = safeBottom - (padded.top + padded.height) - VIEW_PAD;
  const spaceAbove = padded.top - safeTop;
  const spaceRight = viewport.width - (padded.left + padded.width) - VIEW_PAD;
  const spaceLeft = padded.left - VIEW_PAD;

  let placement: "bottom" | "top" | "right" | "left" = "bottom";
  if (spaceBelow >= cardSize.height + gap) placement = "bottom";
  else if (spaceAbove >= cardSize.height + gap) placement = "top";
  else if (spaceRight >= cardSize.width + gap) placement = "right";
  else if (spaceLeft >= cardSize.width + gap) placement = "left";
  else placement = spaceBelow >= spaceAbove ? "bottom" : "top";

  const centerX = padded.left + padded.width / 2;
  const centerY = padded.top + padded.height / 2;

  let top = 0;
  let left = 0;
  if (placement === "bottom") {
    top = padded.top + padded.height + gap;
    left = centerX - cardSize.width / 2;
  } else if (placement === "top") {
    top = padded.top - gap - cardSize.height;
    left = centerX - cardSize.width / 2;
  } else if (placement === "right") {
    top = centerY - cardSize.height / 2;
    left = padded.left + padded.width + gap;
  } else {
    top = centerY - cardSize.height / 2;
    left = padded.left - gap - cardSize.width;
  }

  left = Math.max(VIEW_PAD, Math.min(left, viewport.width - cardSize.width - VIEW_PAD));
  top = Math.max(safeTop, Math.min(top, Math.max(safeTop, safeBottom - cardSize.height - VIEW_PAD)));

  const arrowLeft = Math.max(20, Math.min(cardSize.width - 20, centerX - left));
  const arrowTop = Math.max(20, Math.min(cardSize.height - 20, centerY - top));

  return { placement, top, left, arrowLeft, arrowTop, padded };
}

function SpotlightPortal({
  targetEl,
  eyebrow,
  title,
  body,
  dismissLabel = "Skip guide",
  onDismiss,
  primaryLabel,
  onPrimary,
  onBack,
  stepIndex,
  totalSteps,
  titleId,
  bodyId,
  focusPopoverOnMount,
  onBackdropClick,
}: {
  targetEl: HTMLElement | null;
  eyebrow: string;
  title: string;
  body: ReactNode;
  dismissLabel?: string;
  onDismiss: () => void;
  primaryLabel?: string;
  onPrimary?: () => void;
  onBack?: () => void;
  stepIndex?: number;
  totalSteps?: number;
  titleId: string;
  bodyId: string;
  focusPopoverOnMount?: boolean;
  onBackdropClick?: () => void;
}) {
  const reduced = useReducedMotion();
  const maskId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [cardSize, setCardSize] = useState({ width: 320, height: 170 });
  const [pulseCount, setPulseCount] = useState(0);

  useLayoutEffect(() => {
    const sync = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      setRect(measureRect(targetEl));
      if (cardRef.current) {
        const cr = cardRef.current.getBoundingClientRect();
        if (cr.width && cr.height) {
          setCardSize((prev) =>
            Math.abs(prev.width - cr.width) > 1 || Math.abs(prev.height - cr.height) > 1
              ? { width: cr.width, height: cr.height }
              : prev,
          );
        }
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (targetEl) ro.observe(targetEl);
    if (cardRef.current) ro.observe(cardRef.current);
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, true);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, true);
    };
  }, [targetEl, title, eyebrow]);

  useEffect(() => {
    if (!targetEl) return;
    const bounds = targetEl.getBoundingClientRect();
    const dock = document.querySelector(".dock-rail")?.getBoundingClientRect();
    const bottom = dock && window.innerWidth < 1024 ? dock.top : window.innerHeight;
    if (bounds.top < 24 || bounds.bottom > bottom - 24) {
      targetEl.scrollIntoView({ block: "center", behavior: "instant" });
      setRect(measureRect(targetEl));
    }
  }, [targetEl]);

  useEffect(() => {
    if (focusPopoverOnMount) {
      cardRef.current?.focus({ preventScroll: true });
    }
  }, [focusPopoverOnMount, title]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onDismiss]);

  const handleShieldClick = () => {
    setPulseCount((c) => c + 1);
    onBackdropClick?.();
  };

  const hasRect = !!rect;
  const layout = rect
    ? computePopoverLayout(rect, cardSize, viewport)
    : null;
  const cutout = layout?.padded;
  const radius = Math.min(18, Math.max(12, cutout ? Math.min(cutout.width, cutout.height) / 3 : 14));
  const morphTransition = reduced
    ? { duration: 0 }
    : { duration: 0.28, ease: EASE_OUT };

  return createPortal(
    <motion.div
      className="tour-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.14 : 0.22, ease: EASE_OUT }}
    >
      {/* Full-viewport SVG scrim with rounded cutout around the target element */}
      <svg
        className="tour-scrim"
        width={viewport.width}
        height={viewport.height}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect width={viewport.width} height={viewport.height} fill="#fff" />
            {cutout && (
              <motion.rect
                fill="#000"
                rx={radius}
                ry={radius}
                initial={false}
                animate={{
                  x: Math.max(0, cutout.left),
                  y: Math.max(0, cutout.top),
                  width: Math.max(0, cutout.width),
                  height: Math.max(0, cutout.height),
                }}
                transition={morphTransition}
              />
            )}
          </mask>
        </defs>
        <rect
          width={viewport.width}
          height={viewport.height}
          fill="var(--tour-scrim)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Four pointer shields surround the cutout so only the highlighted target is clickable */}
      {cutout ? (
        <>
          <div
            className="tour-shield"
            style={{ top: 0, left: 0, right: 0, height: Math.max(0, cutout.top) }}
            onClick={handleShieldClick}
            aria-hidden="true"
          />
          <div
            className="tour-shield"
            style={{
              top: Math.max(0, cutout.top + cutout.height),
              left: 0,
              right: 0,
              bottom: 0,
            }}
            onClick={handleShieldClick}
            aria-hidden="true"
          />
          <div
            className="tour-shield"
            style={{
              top: Math.max(0, cutout.top),
              left: 0,
              width: Math.max(0, cutout.left),
              height: Math.max(0, cutout.height),
            }}
            onClick={handleShieldClick}
            aria-hidden="true"
          />
          <div
            className="tour-shield"
            style={{
              top: Math.max(0, cutout.top),
              left: Math.max(0, cutout.left + cutout.width),
              right: 0,
              height: Math.max(0, cutout.height),
            }}
            onClick={handleShieldClick}
            aria-hidden="true"
          />
          <motion.div
            key={pulseCount}
            className={pulseCount > 0 ? "tour-ring is-pulsing" : "tour-ring"}
            initial={false}
            animate={{
              top: Math.max(0, cutout.top),
              left: Math.max(0, cutout.left),
              width: Math.max(0, cutout.width),
              height: Math.max(0, cutout.height),
              borderRadius: radius,
            }}
            transition={morphTransition}
            aria-hidden="true"
          />
        </>
      ) : null}

      {/* Animated instruction card */}
      <motion.aside
        ref={cardRef}
        tabIndex={-1}
        className={`tour-card${layout ? ` is-${layout.placement}` : " is-centered"}`}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        style={
          layout
            ? ({
                top: layout.top,
                left: layout.left,
                "--tour-arrow-left": `${layout.arrowLeft}px`,
                "--tour-arrow-top": `${layout.arrowTop}px`,
              } as React.CSSProperties)
            : undefined
        }
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
        transition={{ duration: reduced ? 0.14 : 0.24, ease: EASE_OUT }}
      >
        <div className="tour-card-head">
          <span className="tour-eyebrow">{eyebrow}</span>
          {typeof stepIndex === "number" && typeof totalSteps === "number" && totalSteps > 1 && (
            <span className="tour-dots" aria-hidden="true">
              {Array.from({ length: totalSteps }).map((_, i) => (
                <span key={i} className={i === stepIndex ? "is-active" : undefined} />
              ))}
            </span>
          )}
        </div>
        <div role="status">
          <h3 id={titleId}>{title}</h3>
          <p id={bodyId}>{body}</p>
        </div>
        <div className="tour-actions">
          {dismissLabel ? (
            <button type="button" onClick={onDismiss} className="tour-dismiss">
              {dismissLabel}
            </button>
          ) : (
            <span />
          )}
          <div className="tour-nav">
            {onBack && (
              <button type="button" onClick={onBack} className="tour-back">
                Back
              </button>
            )}
            {primaryLabel && onPrimary && (
              <button type="button" onClick={onPrimary} className="tour-primary">
                {primaryLabel}
              </button>
            )}
          </div>
        </div>
      </motion.aside>
      {!hasRect && <span className="sr-only">Locating tutorial step</span>}
    </motion.div>,
    document.body,
  );
}

function HomeSpotlight({
  stepIdx,
  interacted,
  onNext,
  onBack,
  onTargetNavigate,
  onFinish,
}: {
  stepIdx: number;
  interacted: boolean;
  onNext: () => void;
  onBack: () => void;
  onTargetNavigate: (currentIdx: number) => void;
  onFinish: () => void;
}) {
  const [targetEl, setTargetEl] = useState<HTMLElement | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const titleId = useId();
  const bodyId = useId();
  const isSummary = stepIdx >= homeSteps.length;
  const step = isSummary ? null : homeSteps[stepIdx];

  useEffect(() => {
    if (!step) {
      setTargetEl(null);
      setUsedFallback(false);
      return;
    }
    const resolve = () => {
      const primary = document.querySelector<HTMLElement>(step.selector);
      if (primary) {
        setTargetEl((prev) => (prev === primary ? prev : primary));
        setUsedFallback(false);
        return true;
      }
      if (step.fallbackSelector) {
        const fallback = document.querySelector<HTMLElement>(step.fallbackSelector);
        if (fallback) {
          setTargetEl((prev) => (prev === fallback ? prev : fallback));
          setUsedFallback(true);
          return true;
        }
      }
      setTargetEl(null);
      setUsedFallback(false);
      return false;
    };
    resolve();
    const observer = new MutationObserver(() => {
      resolve();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [step]);

  // Clicking the spotlighted navigation link advances the tour cleanly while opening the real page.
  // Step 0 (Add expense) is handled via Dashboard pauseForModal/resumeAfterModal so the modal stays unobstructed.
  useEffect(() => {
    if (!targetEl || isSummary || stepIdx === 0) return;
    const onClick = () => onTargetNavigate(stepIdx);
    targetEl.addEventListener("click", onClick, { capture: true, once: true });
    return () => targetEl.removeEventListener("click", onClick, { capture: true });
  }, [targetEl, isSummary, stepIdx, onTargetNavigate]);

  if (isSummary) {
    return (
      <SpotlightPortal
        targetEl={null}
        eyebrow="All done"
        title="You’re all set!"
        body={
          <>
            You explored Flatly’s main tools. You can replay this tour anytime
            from <strong>Home → Replay guide</strong>.
          </>
        }
        dismissLabel=""
        onDismiss={onFinish}
        primaryLabel="Done"
        onPrimary={onFinish}
        titleId={titleId}
        bodyId={bodyId}
        focusPopoverOnMount
      />
    );
  }

  const isLast = stepIdx === homeSteps.length - 1;

  return (
    <SpotlightPortal
      targetEl={targetEl}
      eyebrow={`Step ${stepIdx + 1} of ${homeSteps.length}`}
      title={step!.title}
      body={step!.body({ isFallback: usedFallback, interacted })}
      dismissLabel={isLast ? "Close" : "Skip guide"}
      onDismiss={onFinish}
      onBack={stepIdx > 0 ? onBack : undefined}
      primaryLabel={isLast ? "Done" : "Next"}
      onPrimary={() => {
        if (isLast) onFinish();
        else onNext();
      }}
      stepIndex={stepIdx}
      totalSteps={homeSteps.length}
      titleId={titleId}
      bodyId={bodyId}
      focusPopoverOnMount
    />
  );
}

type HomeSession = {
  step: number;
  paused: boolean;
  interacted: boolean;
};

export function FirstTaskGuide({
  view,
  uid,
  base = "",
  children,
}: {
  view: string;
  uid?: string;
  base?: string;
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const stateTour = normalizeTour(location.state?.tutorial);
  const handledReplayKeys = useRef(new Set<string>());
  const autoDismissedRef = useRef(false);

  const [homeSession, setHomeSession] = useState<HomeSession | null>(() => {
    if (stateTour === "home") {
      handledReplayKeys.current.add(location.key);
      return { step: 0, paused: false, interacted: false };
    }
    if (!stateTour && view === "" && uid && !hasCompletedTour(uid)) {
      return { step: 0, paused: false, interacted: false };
    }
    return null;
  });

  // React to explicit Replay guide -> Quick tour or Replay guide -> task links, and first-time Home visits.
  useEffect(() => {
    if (stateTour === "home") {
      if (!handledReplayKeys.current.has(location.key)) {
        handledReplayKeys.current.add(location.key);
        autoDismissedRef.current = false;
        setHomeSession({ step: 0, paused: false, interacted: false });
      }
      return;
    }
    if (stateTour) {
      setHomeSession(null);
      return;
    }
    if (view === "" && uid && !hasCompletedTour(uid) && !homeSession && !autoDismissedRef.current) {
      setHomeSession({ step: 0, paused: false, interacted: false });
    }
  }, [stateTour, location.key, view, uid, homeSession]);

  const activeTask: Task | undefined =
    stateTour && stateTour !== "home" && stateTour === view ? stateTour : undefined;
  const shownTour: TourKind | undefined = homeSession
    ? "home"
    : activeTask;

  const [progress, setProgress] = useState<{ key: string; phase: Phase }>();
  const phase = progress?.key === location.key ? progress.phase : "start";

  const change = useCallback(
    (next: Phase) => {
      setProgress({ key: location.key, phase: next });
    },
    [location.key],
  );

  const dismiss = useCallback(() => {
    if (uid) markTourCompleted(uid);
    handledReplayKeys.current.add(location.key);
    autoDismissedRef.current = true;
    setHomeSession(null);
    if (location.state?.tutorial) {
      navigate(location.pathname + location.search + location.hash, {
        replace: true,
        preventScrollReset: true,
      });
    }
  }, [uid, location.key, location.state, location.pathname, location.search, location.hash, navigate]);

  const complete = useCallback(() => {
    if (uid) markTourCompleted(uid);
    change("saved");
  }, [uid, change]);

  const pauseForModal = useCallback(() => {
    setHomeSession((prev) => (prev ? { ...prev, paused: true } : prev));
  }, []);

  const resumeAfterModal = useCallback(() => {
    setHomeSession((prev) =>
      prev ? { step: 1, paused: false, interacted: true } : prev,
    );
  }, []);

  const handleHomeNext = useCallback(() => {
    setHomeSession((prev) =>
      prev ? { ...prev, step: Math.min(homeSteps.length, prev.step + 1), interacted: false } : prev,
    );
  }, []);

  const handleHomeBack = useCallback(() => {
    setHomeSession((prev) => {
      if (!prev) return prev;
      const nextStep = Math.max(0, prev.step - 1);
      if (nextStep === 0 && view !== "" && base) {
        navigate(base);
      }
      return { ...prev, step: nextStep, interacted: false };
    });
  }, [view, base, navigate]);

  const handleHomeTargetNavigate = useCallback((currentIdx: number) => {
    setHomeSession((prev) =>
      prev && prev.step === currentIdx
        ? { ...prev, step: currentIdx + 1, interacted: true }
        : prev,
    );
  }, []);

  return (
    <GuideContext.Provider
      value={{
        uid,
        tour: shownTour,
        task: activeTask,
        phase,
        paused: !!homeSession?.paused,
        pauseForModal,
        resumeAfterModal,
        advance: () => change("edit"),
        restart: () => change("start"),
        complete,
        dismiss,
      }}
    >
      {children}
      <AnimatePresence>
        {homeSession && !homeSession.paused && (
          <HomeSpotlight
            key="home-tour"
            stepIdx={homeSession.step}
            interacted={homeSession.interacted}
            onNext={handleHomeNext}
            onBack={handleHomeBack}
            onTargetNavigate={handleHomeTargetNavigate}
            onFinish={dismiss}
          />
        )}
      </AnimatePresence>
    </GuideContext.Provider>
  );
}

export function GuideAnchor({
  task,
  phases,
  inline = false,
  inDialog: inDialogProp,
  children,
}: {
  task: Task;
  phases: Phase[];
  inline?: boolean;
  inDialog?: boolean;
  children: (description?: string) => ReactNode;
}) {
  const guide = useFirstTaskGuide(task);
  const reduced = useReducedMotion();
  const shown = !!guide && phases.includes(guide.phase);
  const id = useId();
  const target = useRef<HTMLDivElement>(null);
  const [detectedDialog, setDetectedDialog] = useState(false);
  const inDialog = inDialogProp ?? detectedDialog;
  const [spotlightEl, setSpotlightEl] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (!shown) {
      setSpotlightEl(null);
      return;
    }
    const anchor = target.current;
    const dialog = inDialogProp ?? !!anchor?.closest("dialog");
    setDetectedDialog(dialog);
    if (dialog) {
      setSpotlightEl(null);
      return;
    }
    if (task === "groceries" && guide?.phase === "edit") {
      setSpotlightEl(anchor?.closest("form") ?? anchor);
      return;
    }
    const control = anchor?.querySelector<HTMLElement>("button, input, a");
    setSpotlightEl(control ?? anchor);
  }, [shown, task, guide?.phase, inDialogProp]);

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
  const copy = lesson.copy[phase];

  const close = useCallback(() => {
    const anchor = target.current;
    const first = anchor?.querySelector<HTMLElement>("button, input, a");
    (first instanceof HTMLInputElement ? anchor : first ?? anchor)?.focus({
      preventScroll: true,
    });
    guide?.dismiss();
  }, [guide]);

  return (
    <div
      className={`tour-anchor${inline ? " tour-inline" : ""}${shown ? " is-guided" : ""}`}
      onKeyDown={(event) => {
        if (shown && inDialog && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <div
        ref={target}
        className="tour-target"
        tabIndex={-1}
        aria-describedby={shown ? id : undefined}
      >
        {children(shown ? id : undefined)}
      </div>

      {/* Inside native <dialog> modals (top layer), dialog::backdrop already dims the page */}
      <AnimatePresence>
        {shown && inDialog && (
          <motion.aside
            key="inline-guide"
            className="tour-card tour-card-inline"
            aria-labelledby={id + "-title"}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: reduced ? 0.14 : 0.22, ease: EASE_OUT }}
          >
            <div className="tour-card-head">
              <span className="tour-eyebrow">{copy.step}</span>
            </div>
            <div role="status">
              <h3 id={id + "-title"}>{saved ? "You’re all set" : lesson.title}</h3>
              <p id={id}>{copy.body}</p>
            </div>
            <div className="tour-actions">
              <button type="button" onClick={close} className="tour-dismiss">
                {saved ? "Done" : "Skip guide"}
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Outside dialogs, dim the full page with a spotlight cutout portal */}
      <AnimatePresence>
        {shown && !inDialog && (
          <SpotlightPortal
            key={`${task}-${phase}`}
            targetEl={spotlightEl}
            eyebrow={copy.step}
            title={saved ? "You’re all set" : lesson.title}
            body={copy.body}
            dismissLabel={saved ? "" : "Skip guide"}
            onDismiss={close}
            primaryLabel={saved ? "Done" : undefined}
            onPrimary={saved ? close : undefined}
            stepIndex={saved ? undefined : phase === "start" ? 0 : 1}
            totalSteps={saved ? undefined : lesson.totalSteps}
            titleId={id + "-title"}
            bodyId={id}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export function ReplayGuide({ base }: { base: string }) {
  return (
    <details className="replay-guide">
      <summary>
        <MousePointer2 aria-hidden size={16} /> Replay guide{" "}
        <ChevronDown aria-hidden size={16} />
      </summary>
      <div>
        <Link to={base} state={{ tutorial: "home" }}>
          Quick tour
        </Link>
        {firstTasks.map(({ id, label }) => (
          <Link key={id} to={base + "/" + id} state={{ tutorial: id }}>
            {label}
          </Link>
        ))}
      </div>
    </details>
  );
}
