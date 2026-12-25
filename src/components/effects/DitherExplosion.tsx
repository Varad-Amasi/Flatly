import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
export function DitherExplosion({ small = false }: { small?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null),
    played = useRef(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d");
    if (!ctx) return;
    const src = new Image();
    let frame = 0,
      start = 0,
      active = false,
      disposed = false;
    const dots: {
      x: number;
      y: number;
      dx: number;
      dy: number;
      blue: boolean;
    }[] = [];
    function render(now: number) {
      const t =
        reduced || played.current ? 1 : Math.min(1, (now - start) / 650);
      const k = Math.sin(t * Math.PI) ** 2;
      ctx!.clearRect(0, 0, 300, 300);
      const ink = getComputedStyle(el).color;
      const accent =
        getComputedStyle(el).getPropertyValue("--sky").trim() || "#2f5ef5";
      for (const d of dots) {
        ctx!.fillStyle = d.blue ? accent : ink;
        ctx!.fillRect(d.x + d.dx * k, d.y + d.dy * k, 4, 4);
      }
      if (t < 1 && active) frame = requestAnimationFrame(render);
      else if (t === 1) {
        played.current = true;
        el.dataset.state = "formed";
      }
    }
    function begin() {
      if (!active || !dots.length || disposed) return;
      cancelAnimationFrame(frame);
      if (!start) {
        start = performance.now();
        el.dataset.state = "playing";
      }
      render(performance.now());
    }
    src.onload = () => {
      if (disposed) return;
      const temp = document.createElement("canvas");
      temp.width = temp.height = 144;
      const c = temp.getContext("2d")!;
      c.drawImage(src, 0, 0, 144, 144);
      const data = c.getImageData(0, 0, 144, 144).data;
      for (let y = 0; y < 144; y += 6)
        for (let x = 0; x < 144; x += 6) {
          if (data[(y * 144 + x) * 4 + 3] < 100) continue;
          const angle = Math.atan2(y - 72, x - 72) + Math.random() - 0.5;
          const r = 12 + Math.random() * 68;
          dots.push({
            x: x + 78,
            y: y + 78,
            dx: Math.cos(angle) * r,
            dy: Math.sin(angle) * r,
            blue: Math.random() < 0.085,
          });
        }
      begin();
    };
    src.src = "/mark.svg";
    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        if (active) begin();
        else cancelAnimationFrame(frame);
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    const theme = new MutationObserver(begin);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const system = matchMedia("(prefers-color-scheme:dark)");
    system.addEventListener("change", begin);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      theme.disconnect();
      system.removeEventListener("change", begin);
    };
  }, [reduced]);
  return (
    <canvas
      ref={ref}
      className={small ? "burst small" : "burst"}
      width="300"
      height="300"
      aria-hidden
    />
  );
}
type Kind = "onboard" | "settled";
export function celebrate(kind: Kind) {
  window.dispatchEvent(new CustomEvent("flatly-success", { detail: kind }));
}
export function Confirmation() {
  const [kind, set] = useState<Kind>();
  const [exiting, setExiting] = useState(false);
  useEffect(() => {
    let holdTimer = 0;
    let exitTimer = 0;
    const announce = (e: Event) => {
      clearTimeout(holdTimer);
      clearTimeout(exitTimer);
      setExiting(false);
      set((e as CustomEvent<Kind>).detail);
      holdTimer = window.setTimeout(() => {
        setExiting(true);
        exitTimer = window.setTimeout(() => {
          set(undefined);
          setExiting(false);
        }, 220);
      }, 2700);
    };
    window.addEventListener("flatly-success", announce);
    return () => {
      clearTimeout(holdTimer);
      clearTimeout(exitTimer);
      window.removeEventListener("flatly-success", announce);
    };
  }, []);
  return kind ? (
    <div
      className={exiting ? "confirmation is-exiting" : "confirmation"}
      role="status"
    >
      <DitherExplosion small={kind === "settled"} />
      {kind === "settled"
        ? "All your debts are paid."
        : "Your first space is ready."}
    </div>
  ) : null;
}
