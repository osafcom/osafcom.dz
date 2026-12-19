import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { initProjects } from "./projects.js";
import { initContact } from "./contact.js";

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const RTL = root.dir === "rtl";
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------------------------------------------------------------- smooth scroll */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
window.osfScroll = {
  stop() { if (lenis) lenis.stop(); root.style.overflow = "hidden"; },
  start() { if (lenis) lenis.start(); root.style.overflow = ""; },
  to(target) { if (lenis) lenis.scrollTo(target, { offset: -80 }); else document.querySelector(target)?.scrollIntoView(); },
};

/* ---------------------------------------------------------------- progress bar */
const bar = document.querySelector(".progress");
function onScroll() {
  if (!bar) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------------------------------------------------------------- one-line giant titles fit their box */
function fitTitles() {
  document.querySelectorAll("[data-fit]").forEach((el) => {
    el.style.fontSize = "";
    const inner = el.querySelector(".ln > span") || el;
    const avail = el.clientWidth;
    const need = inner.scrollWidth;
    if (need > avail && avail > 0) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      el.style.fontSize = Math.floor(size * (avail / need) * 0.985) + "px";
    }
  });
}
window.addEventListener("resize", fitTitles);

/* ---------------------------------------------------------------- shared header (store/app/chrome.css) */
(function header() {
  const bar = document.querySelector(".osf-header");
  if (!bar) return;
  const menus = [...bar.querySelectorAll("details")];
  const panel = bar.querySelector(".osf-menu");
  const close = (except) => menus.forEach((d) => { if (d !== except) d.open = false; });
  menus.forEach((d) => d.addEventListener("toggle", () => {
    if (d.open) { close(d); d.querySelector("input[type=search]")?.focus(); }
    // The page behind the full-height menu does not scroll.
    if (d === panel) { if (d.open) window.osfScroll.stop(); else window.osfScroll.start(); }
  }));
  document.addEventListener("pointerdown", (e) => { if (!bar.contains(e.target)) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  bar.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
  window.matchMedia("(min-width: 1180px)").addEventListener("change", (m) => { if (m.matches) close(); });

  // The store's cart lives in this browser: show how many items it holds.
  const badge = bar.querySelector("[data-cart-count]");
  const count = () => {
    if (!badge) return;
    let n = 0;
    try { n = JSON.parse(localStorage.getItem("osafcom-cart") || "[]").reduce((sum, l) => sum + (l.quantity > 0 ? l.quantity : 0), 0); } catch { /* no cart */ }
    badge.textContent = n;
    badge.hidden = !n;
  };
  count();
  window.addEventListener("storage", count);
  window.addEventListener("pageshow", count);
})();

/* ---------------------------------------------------------------- cursor */
(function cursor() {
  const el = document.querySelector(".cursor");
  if (!el || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let x = -100, y = -100, cx = -100, cy = -100;
  window.addEventListener("mousemove", (e) => {
    x = e.clientX; y = e.clientY;
    if (!el.classList.contains("is-on")) { cx = x; cy = y; el.classList.add("is-on"); }
  }, { passive: true });
  document.addEventListener("mouseleave", () => el.classList.remove("is-on"));
  document.addEventListener("mouseover", (e) => {
    el.classList.toggle("is-hover", !!e.target.closest("a, button, [data-cursor], input, textarea, label"));
  });
  gsap.ticker.add(() => {
    cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
    el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
  });
})();

/* ---------------------------------------------------------------- reveals */
function initReveals() {
  const items = document.querySelectorAll("[data-reveal], [data-fade]");
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  items.forEach((el) => io.observe(el));
}

/* ---------------------------------------------------------------- home: manifesto */
function initManifesto() {
  const sec = document.querySelector(".manifesto");
  if (!sec) return;
  const words = sec.querySelectorAll(".mw");
  if (reduce) return;
  gsap.timeline({
    scrollTrigger: { trigger: sec, start: "top top", end: "+=120%", pin: true, scrub: 0.6 },
  }).to(words, { opacity: 1, ease: "none", stagger: 0.12, duration: 0.4 });
  gsap.fromTo(sec, { backgroundColor: "#0b0b0e" }, {
    backgroundColor: "#f55e11",
    ease: "none",
    scrollTrigger: { trigger: sec, start: "top 92%", end: "top 30%", scrub: true },
  });
}

/* ---------------------------------------------------------------- home: crafts (horizontal) */
function initCrafts() {
  const sec = document.querySelector(".crafts");
  if (!sec) return;
  const track = sec.querySelector(".crafts__track");
  const mm = gsap.matchMedia();
  mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
    const dist = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    const tween = gsap.to(track, {
      x: () => (RTL ? 1 : -1) * dist(),
      ease: "none",
      scrollTrigger: {
        trigger: sec,
        start: "top top",
        end: () => "+=" + dist(),
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });
    return () => tween.kill();
  });
}

/* ---------------------------------------------------------------- home: ring of screens */
function initRing() {
  const sec = document.querySelector(".ring-sec");
  if (!sec) return;
  const ring = sec.querySelector(".ring");
  const cards = [...ring.querySelectorAll(".ring__card")];
  const n = cards.length;
  const step = 360 / n;
  const state = { ry: 0 };
  function layout() {
    const cw = cards[0].getBoundingClientRect().width || 360;
    const r = Math.round((cw * 1.14 * n) / (2 * Math.PI));
    ring.style.setProperty("--r", r + "px");
    ring.style.setProperty("--step", step + "deg");
  }
  function paint() {
    ring.style.setProperty("--ry", state.ry + "deg");
    cards.forEach((c, i) => {
      const a = ((((i * step + state.ry) % 360) + 540) % 360) - 180;
      const k = Math.cos((a * Math.PI) / 180);
      c.style.opacity = k > 0.05 ? (0.25 + 0.75 * k * k).toFixed(3) : "0";
    });
  }
  layout();
  paint();
  window.addEventListener("resize", layout);
  if (reduce) return;
  gsap.to(state, {
    ry: (RTL ? 1 : -1) * step * 7,
    ease: "none",
    onUpdate: paint,
    scrollTrigger: { trigger: sec, start: "top top", end: "+=160%", pin: true, scrub: 0.7 },
  });
}

/* ---------------------------------------------------------------- copy buttons */
function initCopy() {
  document.querySelectorAll("[data-copy]").forEach((b) => {
    const label = b.textContent;
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch { return; }
      b.textContent = b.dataset.copied;
      setTimeout(() => { b.textContent = label; }, 1600);
    });
  });
}

/* ---------------------------------------------------------------- boot */
function boot() {
  initManifesto();
  initCrafts();
  initRing();
  initProjects();
  initContact();
  initCopy();
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  fitTitles();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1200))]).then(() => {
    fitTitles();
    initReveals();
    ScrollTrigger.refresh();
  });
  window.addEventListener("load", () => { fitTitles(); ScrollTrigger.refresh(); });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
