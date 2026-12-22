import {
  motion,
  useTransform,
  useSpring,
  useReducedMotion,
} from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
export function VenomButton({
  label,
  to,
  disabled,
}: {
  label: string;
  to?: string;
  disabled?: boolean;
}) {
  const go = useNavigate();
  const options = { stiffness: 350, damping: 14, mass: 0.6 };
  const x = useSpring(0, options),
    y = useSpring(0, options),
    scale = useSpring(1, options);
  const reduced = useReducedMotion();
  const borderRadius = useTransform(() => {
    const dx = x.get(),
      dy = y.get();
    // Round the leading edge while pulling the opposite corners taut.
    return [-dx - dy, dx - dy, dx + dy, -dx + dy]
      .map((v) => Math.max(8, Math.min(27, 13 + v)) + "px")
      .join(" ");
  });
  function release() {
    x.set(0);
    y.set(0);
    scale.set(1);
  }
  return (
    <button
      type={to ? "button" : "submit"}
      className="venom"
      disabled={disabled}
      onClick={to ? () => go(to) : undefined}
      onPointerMove={(e) => {
        if (reduced || e.pointerType === "touch") return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * 0.085);
        y.set((e.clientY - r.top - r.height / 2) * 0.23);
        scale.set(1.045);
      }}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
    >
      <motion.span
        aria-hidden
        style={reduced ? {} : { x, y, scale, borderRadius }}
      >
        <motion.i style={reduced ? {} : { x, y }} />
      </motion.span>
      {label}
      <ArrowUpRight />
    </button>
  );
}
