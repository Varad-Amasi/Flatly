import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
const photos = ["/7683817.jpg", "/5331214.jpg", "/7928121.jpg"];
export function LiquidDistortion() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [index, set] = useState(0);
  const [previous, last] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    if (!ctx) return;
    const image = new Image(),
      old = new Image();
    const buffer = document.createElement("canvas"),
      b = buffer.getContext("2d")!;
    let frame = 0,
      visible = false,
      force = 0,
      px = 0,
      py = 0,
      time = 0,
      blend = 0,
      disposed = false;
    function cover(img: HTMLImageElement, w: number, h: number) {
      if (!img.naturalWidth) return;
      const scale = Math.max(w / img.width, h / img.height);
      b.drawImage(
        img,
        (w - img.width * scale) / 2,
        (h - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
    }
    function render(now: number) {
      frame = 0;
      if (!visible || !image.naturalWidth || disposed) return;
      const w = canvas.width,
        h = canvas.height;
      const mix = blend ? Math.min(1, (now - blend) / 580) : 1;
      if (mix < 1) cover(old, w, h);
      b.globalAlpha = mix;
      cover(image, w, h);
      b.globalAlpha = 1;
      const age = now - time,
        amplitude =
          force * Math.exp(-Math.max(0, age) / 180) +
          Math.sin(mix * Math.PI) * 0.65;
      canvas.dataset.state = amplitude > 0.008 ? "rippling" : "still";
      if (amplitude <= 0.008 && mix === 1) {
        ctx.drawImage(buffer, 0, 0);
        return;
      }
      // Sample a local wave field in narrow strips, keeping a crop margin at the edges.
      const pad = Math.ceil(w * 0.036 * amplitude);
      for (let y = 0; y < h; y += 2) {
        const distance = y / h - py;
        const shift =
          pad *
          Math.cos(distance * 19 - age * 0.012) *
          Math.exp(-distance * distance * 8);
        ctx.drawImage(buffer, pad + shift, y, w - 2 * pad, 2, 0, y, w, 2);
      }
      frame = requestAnimationFrame(render);
    }
    function schedule() {
      if (!frame && visible && !disposed) frame = requestAnimationFrame(render);
    }
    function size() {
      const ratio = Math.min(devicePixelRatio, 1.5);
      buffer.width = canvas.width = Math.max(
        1,
        Math.round(canvas.clientWidth * ratio),
      );
      buffer.height = canvas.height = Math.max(
        1,
        Math.round(canvas.clientHeight * ratio),
      );
      schedule();
    }
    function move(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      const now = performance.now(),
        x = e.offsetX / canvas.clientWidth,
        y = e.offsetY / canvas.clientHeight;
      const speed =
        (Math.hypot(x - px, y - py) * 100) / Math.max(now - time, 8);
      force = Math.min(1, force * Math.exp(-(now - time) / 180) * 0.86 + speed);
      px = x;
      py = y;
      time = now;
      schedule();
    }
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const io = new IntersectionObserver(([v]) => {
      visible = v.isIntersecting;
      if (visible) schedule();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    io.observe(canvas);
    canvas.addEventListener("pointermove", move);
    old.src = photos[previous];
    image.onload = () => {
      if (previous !== index) blend = performance.now();
      schedule();
    };
    image.src = photos[index];
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", move);
    };
  }, [index, previous, reduced]);
  function change(by: number) {
    last(index);
    set((index + by + photos.length) % photos.length);
  }
  return (
    <figure>
      <div className="photo">
        <img
          src={photos[index]}
          alt={
            [
              "Flatmates studying in a loft apartment",
              "Friends on the sofa",
              "Flatmates catching up over coffee",
            ][index]
          }
        />
        {!reduced && <canvas ref={ref} aria-hidden />}
      </div>
      <figcaption>
        <span aria-live="polite">0{index + 1} / 03</span>
        <button aria-label="Previous photo" onClick={() => change(-1)}>
          <ArrowLeft />
        </button>
        <button aria-label="Next photo" onClick={() => change(1)}>
          <ArrowRight />
        </button>
      </figcaption>
    </figure>
  );
}
