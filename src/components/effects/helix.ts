import {
  WebGLRenderer,
  PerspectiveCamera,
  Scene,
  TextureLoader,
  PlaneGeometry,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  LinearFilter,
} from "three";
export function mount(
  root: HTMLElement,
  stage: HTMLElement,
  host: HTMLElement,
  urls: string[],
  set: (i: number) => void,
  ready: () => void,
  fallback: () => void,
) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw Error("Use scroll gallery");
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  host.append(canvas);
  const camera = new PerspectiveCamera(40, 1, 0.1, 50),
    scene = new Scene();
  camera.position.z = 8;
  let frame = 0,
    active = false,
    disposed = false,
    loaded = 0;
  function schedule() {
    if (active && !disposed && !frame) frame = requestAnimationFrame(draw);
  }
  const cardW = 3.8;
  const cardH = 2.48;
  const radiusX = 3.55;
  const radiusZ = 1.9;
  const stepY = 0.96;
  const plane = new PlaneGeometry(cardW, cardH);
  const meshes = urls.map((url) => {
    const texture = new TextureLoader().load(
      url,
      (t) => {
        const ratio = t.image.width / t.image.height / (cardW / cardH);
        if (disposed) return;
        mesh.scale.set(Math.min(1, ratio), Math.min(1, 1 / ratio), 1);
        if (++loaded === urls.length) ready();
        schedule();
      },
      undefined,
      () => {
        if (!disposed) fallback();
      },
    );
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    const mesh = new Mesh(
      plane,
      new MeshBasicMaterial({ map: texture, transparent: true }),
    );
    scene.add(mesh);
    return mesh;
  });
  function draw() {
    frame = 0;
    const track = root.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(stage).top) || 0;
    const distance = Math.max(1, track.height - stage.offsetHeight);
    const lastIndex = urls.length - 1;
    const progress = (inset - track.top) / distance;
    const index = Math.min(1, Math.max(0, progress)) * lastIndex;
    set(Math.round(index));
    meshes.forEach((m, i) => {
      const delta = i - index;
      const absDelta = Math.abs(delta);
      const a = delta * 1.15;
      m.position.set(
        Math.sin(a) * radiusX,
        -delta * stepY,
        Math.cos(a) * radiusZ,
      );
      m.rotation.y = -Math.sin(a) * 0.48;
      m.material.opacity = Math.max(0, 1 - Math.max(0, absDelta - 1.05) * 0.95);
      m.material.color.setScalar(Math.max(0.28, 1 - absDelta * 0.42));
      m.renderOrder = 10 - absDelta;
      m.visible = absDelta < 2.25;
    });
    renderer.render(scene, camera);
  }
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    const vFovRad = (camera.fov * Math.PI) / 180;
    const tanHalfV = Math.tan(vFovRad / 2);
    // Keep the focused card ~58% of stage height and flanking cards cleanly inside the frame.
    const distForHeight = (cardH * 1.72) / (2 * tanHalfV);
    const distForWidth = (cardW * 2.15) / (2 * tanHalfV * camera.aspect);
    camera.position.z = radiusZ + Math.max(distForHeight, distForWidth);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    schedule();
  });
  resize.observe(host);
  const observer = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });
  observer.observe(host);
  window.addEventListener("scroll", schedule, { passive: true });
  canvas.addEventListener("webglcontextlost", fallback);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    canvas.removeEventListener("webglcontextlost", fallback);
    meshes.forEach((m) => {
      m.material.map?.dispose();
      m.material.dispose();
    });
    plane.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}
