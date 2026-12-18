// The OSAFCOM "O" in 3D. One fixed, transparent canvas; the logo flies between
// [data-logo-anchor] elements placed in the page (hero, manifesto, contact).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, Path, Vector2,
  ExtrudeGeometry, TorusGeometry, MeshPhysicalMaterial, Color, PMREMGenerator,
  DirectionalLight, ACESFilmicToneMapping, SRGBColorSpace, MathUtils,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

(function start() {
  const anchors = [...document.querySelectorAll("[data-logo-anchor]")];
  if (!anchors.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const t = document.createElement("canvas");
    if (!(t.getContext("webgl2") || t.getContext("webgl"))) return;
  } catch { return; }

  const canvas = document.createElement("canvas");
  canvas.className = "gl";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch { canvas.remove(); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(-3, 4, 6); scene.add(key);
  const rimO = new DirectionalLight(0xf55e11, 1.4); rimO.position.set(5, -2, -3); scene.add(rimO);
  const rimP = new DirectionalLight(0x6b46b8, 1.6); rimP.position.set(-5, 1.5, -4); scene.add(rimP);

  /* ---- geometry: squircle ring like the logo mark (outer rounded square, tall inner hole) */
  function squircle(a, b, n, seg) {
    const pts = [];
    for (let i = 0; i < seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      const c = Math.cos(t), s = Math.sin(t);
      pts.push(new Vector2(a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)));
    }
    return pts;
  }
  const outer = new Shape(squircle(1, 1.04, 2.7, 200));
  outer.holes.push(new Path(squircle(0.4, 0.6, 2.5, 160).reverse()));
  let geo = new ExtrudeGeometry(outer, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.075, bevelSegments: 10, curveSegments: 1, steps: 1 });
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo, 1e-4);
  geo.computeVertexNormals();
  geo.center();
  const LOGO_W = 2.15;

  /* ---- material: brand colours around the ring + darker "blade" overlaps, as in the mark */
  const stops = ["#f55e11", "#e72544", "#a50dbd", "#6b46b8", "#135ac1", "#7b3aa8", "#e72544", "#f55e11"].map((h) => new Color(h));
  const mat = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.06, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uStops = { value: stops };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vObj;
uniform vec3 uStops[8];
vec3 osfRamp(float t) {
  float x = clamp(t, 0.0, 0.99999) * 7.0;
  int i = int(floor(x));
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(uStops[i], uStops[i + 1], f);
}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  float osfA = atan(vObj.y, vObj.x);
  float osfT = fract(osfA / 6.2831853 + 0.5);
  float osfR = length(vObj.xy);
  float osfB = fract(osfT * 5.0 + osfR * 0.62 + 0.06);
  float osfShade = mix(1.0, 0.6, smoothstep(0.45, 1.0, osfB)) * mix(1.0, 0.88, smoothstep(0.0, 0.035, osfB) * (1.0 - smoothstep(0.035, 0.12, osfB)));
  diffuseColor.rgb = osfRamp(osfT) * osfShade;`);
  };
  const ring = new Mesh(geo, mat);

  /* ---- small rings drifting around it */
  const sats = new Group();
  const satGeo = new TorusGeometry(0.12, 0.046, 16, 40);
  const satMats = ["#f55e11", "#e72544", "#a50dbd", "#6b46b8", "#135ac1"].map((c) => new MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 }));
  for (let i = 0; i < 11; i++) {
    const m = new Mesh(satGeo, satMats[i % satMats.length]);
    const u = { a: (i / 11) * Math.PI * 2 + Math.random() * 0.4, r: 1.3 + Math.random() * 0.45, y: (Math.random() * 2 - 1) * 1.25, sp: 0.16 + Math.random() * 0.2, rx: Math.random() * 1.5, ry: Math.random() * 1.5 };
    m.userData = u;
    m.scale.setScalar(0.45 + Math.random() * 0.5);
    sats.add(m);
  }

  const logo = new Group();
  logo.add(ring);
  logo.add(sats);
  scene.add(logo);
  document.documentElement.classList.add("has-3d");

  /* ---- sizing */
  let vw = 0, vh = 0;
  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);
  const worldH = () => 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.position.z;

  /* ---- anchor following */
  function pick() {
    let best = null, bw = 0.06;
    for (const a of anchors) {
      const r = a.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const cy = r.top + r.height / 2;
      const w = 1 - (Math.abs(cy - vh / 2) / vh) * 1.15;
      if (w > bw) { bw = w; best = { x: r.left + r.width / 2, y: cy, s: r.width }; }
    }
    return best;
  }

  const cur = { x: vw / 2, y: vh / 2, s: 0 };
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  window.addEventListener("pointermove", (e) => { mx = e.clientX / vw - 0.5; my = e.clientY / vh - 0.5; }, { passive: true });
  let lastY = window.scrollY, spin = 0, spinV = 0;
  let last = performance.now(), time = 0, running = true, drawnEmpty = false;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { last = performance.now(); requestAnimationFrame(frame); }
  });

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    const tgt = pick();
    const k = 1 - Math.pow(0.0015, dt);
    if (tgt) {
      if (cur.s < 3) { cur.x = tgt.x; cur.y = tgt.y; }
      cur.x += (tgt.x - cur.x) * k;
      cur.y += (tgt.y - cur.y) * k;
      cur.s += (tgt.s - cur.s) * k;
    } else {
      cur.s += (0 - cur.s) * k * 1.4;
    }

    const sy = window.scrollY;
    spinV += (sy - lastY) * 0.00011;
    lastY = sy;
    spinV *= 0.9;
    spin += spinV;
    tmx += (mx - tmx) * 0.05;
    tmy += (my - tmy) * 0.05;

    if (cur.s > 1.5) {
      drawnEmpty = false;
      const p2w = worldH() / vh;
      logo.position.set((cur.x - vw / 2) * p2w, -(cur.y - vh / 2) * p2w, 0);
      logo.scale.setScalar((cur.s * p2w) / LOGO_W);
      logo.rotation.y = Math.sin(time * 0.42) * 0.5 + spin + tmx * 0.6;
      logo.rotation.x = 0.16 + Math.sin(time * 0.3) * 0.06 + tmy * 0.4;
      ring.rotation.z = Math.sin(time * 0.22) * 0.05;
      sats.children.forEach((m) => {
        const u = m.userData;
        u.a += dt * u.sp * 0.6;
        u.y -= dt * u.sp * 0.35;
        if (u.y < -1.35) u.y = 1.35;
        m.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r * 0.55 - 0.15);
        m.rotation.x += dt * u.rx;
        m.rotation.y += dt * u.ry;
      });
      renderer.render(scene, camera);
    } else if (!drawnEmpty) {
      renderer.clear();
      drawnEmpty = true;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
