import { useEffect, useRef } from "react";
import { useInView } from "motion/react";

export function SharedHomeIllustration() {
  const figure = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const visible = useInView(figure, { once: true, amount: 0.2 });

  useEffect(() => {
    const frame = figure.current;
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!frame || !canvas || !image) return;
    const motion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let context: CanvasRenderingContext2D | null = null;
    let raf = 0;
    let strength = 0;
    let origin = 0.5;
    let lastX = 0;
    let lastY = 0;
    let lastMove = 0;
    let lastFrame = 0;

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      strength = 0;
      lastMove = 0;
      lastFrame = 0;
      canvas?.removeAttribute("data-rippling");
    }

    function draw(now: number) {
      raf = 0;
      if (!canvas || !context || !image?.naturalWidth || !motion.matches) {
        stop();
        return;
      }
      if (lastFrame) strength *= Math.exp(-(now - lastFrame) / 180);
      lastFrame = now;
      if (strength < 0.012) {
        stop();
        return;
      }

      const { width, height } = canvas;
      const padding = width * 0.033 * strength;
      const sourceWidth = image.naturalWidth;
      const sourceHeight = image.naturalHeight;
      const margin = (padding / width) * sourceWidth;
      const strip = Math.max(2, Math.round(height / 150));
      for (let y = 0; y < height; y += strip) {
        const distance = y / height - origin;
        const shift = margin * Math.cos(distance * 20 - (now - lastMove) * 0.014)
          * Math.exp(-distance * distance * 16);
        const size = Math.min(strip, height - y);
        context.drawImage(image, margin + shift, y / height * sourceHeight,
          sourceWidth - 2 * margin, size / height * sourceHeight, 0, y, width, size);
      }
      canvas.dataset.rippling = "true";
      raf = requestAnimationFrame(draw);
    }

    function move(event: PointerEvent) {
      if (!motion.matches || event.pointerType !== "mouse" || !image?.naturalWidth || !frame || !canvas) return;
      const bounds = frame.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      context ??= canvas.getContext("2d");
      if (!context) return;
      const width = Math.min(1100, Math.round(bounds.width * Math.min(devicePixelRatio, 1.5)));
      const height = Math.round(width * image.naturalHeight / image.naturalWidth);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      const now = performance.now();
      const speed = lastMove ? Math.hypot(x - lastX, y - lastY) * 110 / Math.max(now - lastMove, 8) : 0;
      strength = Math.min(1, strength + speed);
      origin = y;
      lastX = x;
      lastY = y;
      lastMove = now;
      if (!raf && strength >= 0.012) raf = requestAnimationFrame(draw);
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    });
    observer.observe(frame);
    frame.addEventListener("pointermove", move, { passive: true });
    frame.addEventListener("pointercancel", stop);
    motion.addEventListener("change", stop);
    return () => {
      stop();
      observer.disconnect();
      frame.removeEventListener("pointermove", move);
      frame.removeEventListener("pointercancel", stop);
      motion.removeEventListener("change", stop);
    };
  }, []);

  return (
    <figure ref={figure} className="home-illustration" data-revealed={visible}>
      <div className="home-illustration-reveal">
        <img ref={imageRef} src="/flatly-shared-home.png"
          alt="Illustration of groceries, bills, keys and mugs on a shared table"
          width={1536} height={1024} />
        <canvas ref={canvasRef} className="home-illustration-ripple" aria-hidden="true" />
      </div>
    </figure>
  );
}
