import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
const panels = [
  ["Shared expenses", "/expenses.png"],
  ["Shopping", "/4971916.jpg"],
  ["Chores", "/chores.png"],
  ["Members", "/5331214.jpg"],
  ["Settlements", "/payments.png"],
  ["Flat life", "/7928121.jpg"],
];
export function SpiralGallery() {
  const root = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null),
    list = useRef<HTMLOListElement>(null);
  const [current, set] = useState(0),
    [three, enable] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const large = matchMedia("(min-width:900px)");
    let cancel = () => {},
      ended = false;
    const setup = () => {
      cancel();
      enable(false);
      set(0);
      list.current?.scrollTo(0, 0);
      if (reduced || !large.matches) return;
      let stopped = false;
      const area = root.current!,
        host = stage.current!;
      const observer = new IntersectionObserver(
        async ([v]) => {
          if (!v.isIntersecting) return;
          observer.disconnect();
          try {
            const { mount } = await import("./helix");
            if (stopped || ended) return;
            const dispose = mount(
              area,
              host,
              panels.map((p) => p[1]),
              set,
              () => {
                cancel();
                enable(false);
                set(0);
              },
            );
            cancel = dispose;
            enable(true);
          } catch {
            if (!stopped && !ended) enable(false);
          }
        },
        { rootMargin: "400px" },
      );
      observer.observe(area);
      cancel = () => {
        stopped = true;
        observer.disconnect();
      };
    };
    setup();
    large.addEventListener("change", setup);
    return () => {
      ended = true;
      large.removeEventListener("change", setup);
      cancel();
    };
  }, [reduced]);
  function visit(i: number) {
    if (three) {
      const el = root.current!;
      window.scrollTo({
        top:
          window.scrollY +
          el.getBoundingClientRect().top +
          ((el.offsetHeight - innerHeight) * i) / 5,
        behavior: "smooth",
      });
    } else {
      const node = list.current!.children[i] as HTMLElement;
      list.current!.scrollTo({
        left: node.offsetLeft,
        behavior: reduced ? "instant" : "smooth",
      });
      set(i);
    }
  }
  return (
    <section
      className={"gallery " + (three ? "spatial" : "")}
      ref={root}
      aria-label="Flatly gallery"
    >
      <div className="stage">
        <div ref={stage} aria-hidden className="helix" />
        <ol
          ref={list}
          onScroll={(e) => {
            if (!three) {
              const el = e.currentTarget;
              set(
                Math.min(
                  5,
                  Math.round(
                    (el.scrollLeft / (el.scrollWidth - el.clientWidth || 1)) *
                      5,
                  ),
                ),
              );
            }
          }}
        >
          {panels.map(([title, src], i) => (
            <li key={title} aria-current={i === current}>
              <img loading="lazy" alt="" src={src} />
              {title}
            </li>
          ))}
        </ol>
        <div className="galleryControls">
          <button
            disabled={!current}
            aria-label="Previous panel"
            onClick={() => visit(current - 1)}
          >
            <ArrowLeft />
          </button>
          <span aria-live="polite">
            0{current + 1} / 06　{panels[current][0]}
          </span>
          <button
            disabled={current === 5}
            aria-label="Next panel"
            onClick={() => visit(current + 1)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  );
}
