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
  const plane = new PlaneGeometry(4.3, 2.8);
  const meshes = urls.map((url) => {
    const texture = new TextureLoader().load(
      url,
      (t) => {
        const ratio = t.image.width / t.image.height / (4.3 / 2.8);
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
      const delta = i - index,
        a = delta * 1.18;
      m.position.set(Math.sin(a) * 4.45, -delta * 1.42, Math.cos(a) * 2.65);
      m.rotation.y = -Math.sin(a) * 0.52;
      m.material.opacity = 1;
      m.material.color.setScalar(Math.max(0.14, 1 - Math.abs(delta) * 0.54));
      m.renderOrder = 10 - Math.abs(delta);
      m.visible = Math.abs(delta) < 2.6;
    });
    renderer.render(scene, camera);
  }
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.position.z = 2.65 + Math.max(4.45, 6.9 / camera.aspect);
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
