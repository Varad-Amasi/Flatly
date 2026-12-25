import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const panels = [
  ["Shared expenses", "/expenses.png", "Shared expenses screen in Flatly"],
  ["Shopping", "/illustrations/gallery-shopping.webp", "Illustration of a grocery basket and shopping list"],
  ["Chores", "/chores.png", "Chores screen in Flatly"],
  ["Flatmates", "/illustrations/gallery-flatmates.webp", "Illustration of three pairs of slippers in a shared hallway"],
  ["Settlements", "/payments.png", "Settlements screen in Flatly"],
  ["Flat life", "/illustrations/gallery-flatlife.webp", "Illustration of a table set for cards after dinner"],
] as const;

const spatialQuery =
  "(min-width: 900px) and (min-height: 650px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function SpiralGallery() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [spatial, setSpatial] = useState(false);
  const [title, src, description] = panels[current];

  useEffect(() => {
    const media = matchMedia(spatialQuery);
    let cleanup = () => {};

    function setup() {
      cleanup();
      setSpatial(false);
      if (!media.matches) return;

      let cancelled = false;
      let dispose: (() => void) | undefined;
      const root = track.current;
      const sticky = stage.current;
      const canvasHost = host.current;
      if (!root || !sticky || !canvasHost) return;

      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();

        void import("./helix").then(({ mount }) => {
          if (cancelled) return;
          dispose = mount(
            root,
            sticky,
            canvasHost,
            panels.map(([, image]) => image),
            setCurrent,
            () => setSpatial(true),
            () => {
              cleanup();
              setSpatial(false);
            },
          );
        }).catch(() => {
          if (!cancelled) setSpatial(false);
        });
      }, { rootMargin: "800px 0px" });
      observer.observe(root);
      cleanup = () => {
        cancelled = true;
        observer.disconnect();
        dispose?.();
      };
    }

    setup();
    media.addEventListener("change", setup);
    return () => {
      media.removeEventListener("change", setup);
      cleanup();
    };
  }, []);

  function show(index: number, keyboard: boolean) {
    if (spatial && track.current && stage.current) {
      const distance = track.current.offsetHeight - stage.current.offsetHeight;
      const inset = parseFloat(getComputedStyle(stage.current).top) || 0;
      window.scrollTo({
        top: window.scrollY + track.current.getBoundingClientRect().top - inset
          + distance * index / (panels.length - 1),
        behavior: keyboard ? "instant" : "smooth",
      });
      return;
    }
    setCurrent(index);
  }

  return (
    <section className="gallery" aria-label="Flatly gallery">
      <div ref={track} className={spatial ? "gallery-track is-spatial" : "gallery-track"}>
        <div ref={stage} className="gallery-stage">
          <div className="gallery-frame">
            <img src={src} alt={description} className={spatial ? "gallery-description" : undefined} />
            <div className="gallery-helix" ref={host} aria-hidden="true" />
          </div>
          <div className="galleryControls">
            <button type="button" aria-label="Previous panel" disabled={current === 0} onClick={(event) => show(current - 1, event.detail === 0)}>
              <ArrowLeft />
            </button>
            <span aria-live="polite">{title} <small>{current + 1} / {panels.length}</small></span>
            <button type="button" aria-label="Next panel" disabled={current === panels.length - 1} onClick={(event) => show(current + 1, event.detail === 0)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
