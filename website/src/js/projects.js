// Projects page: sector filter + detail drawer (deep-linkable with /projects#slug).
const ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const ICON_EXT = '<svg class="ico ico-flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>';
const ICON_DL = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>';
const ICON_PREV = '<svg class="ico ico-flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
const ICON_NEXT = '<svg class="ico ico-flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function initProjects() {
  const root = document.querySelector("[data-projects]");
  const drawer = document.querySelector("[data-drawer]");
  const dataEl = document.getElementById("projects-data");
  if (!root || !drawer || !dataEl) return;

  const { labels: L, items } = JSON.parse(dataEl.textContent);
  const bySlug = new Map(items.map((p) => [p.slug, p]));
  const cards = [...root.querySelectorAll("[data-slug]")];
  const chips = [...root.querySelectorAll("[data-filter]")];
  const count = root.querySelector("[data-count]");
  const panel = drawer.querySelector(".drawer__panel");
  const body = drawer.querySelector("[data-body]");
  const pos = drawer.querySelector("[data-pos]");
  const closeBtn = drawer.querySelector(".drawer__top [data-close]");
  const prevBtn = drawer.querySelector("[data-prev]");
  const nextBtn = drawer.querySelector("[data-next]");
  const scroller = drawer.querySelector(".drawer__scroll");
  closeBtn.innerHTML = ICON_X;
  let current = null;
  let opener = null;

  const visible = () => cards.filter((c) => !c.hidden).map((c) => c.dataset.slug);

  /* ---- filter */
  function applyFilter(key) {
    let n = 0;
    cards.forEach((c) => {
      const show = key === "all" || c.dataset.sector === key;
      c.hidden = !show;
      if (show) n++;
    });
    chips.forEach((ch) => ch.setAttribute("aria-pressed", String(ch.dataset.filter === key)));
    count.textContent = `${n} ${n === 1 ? L.countOne : L.countMany}`;
  }
  chips.forEach((ch) => ch.addEventListener("click", () => applyFilter(ch.dataset.filter)));

  /* ---- drawer content */
  const shot = (im, alt) => im.kind === "phone"
    ? `<div class="cover__phones"><img src="${im.src}" alt="${esc(alt)}" width="${im.w}" height="${im.h}"></div>`
    : `<img class="cover__shot" src="${im.src}" alt="${esc(alt)}" width="${im.w}" height="${im.h}">`;

  function gallery(p) {
    const phonesOnly = p.images.every((im) => im.kind === "phone");
    if (phonesOnly) {
      return `<div class="cover cover--phones"><div class="cover__phones">${p.images.slice(0, 3)
        .map((im, k) => `<img src="${im.src}" alt="${esc(p.name)} ${k + 1}" width="${im.w}" height="${im.h}">`).join("")}</div></div>`;
    }
    let html = `<div class="cover" data-main>${shot(p.images[0], p.name)}</div>`;
    if (p.images.length > 1) {
      html += `<div class="drawer__thumbs" role="group" aria-label="${esc(L.screens)}">${p.images.map((im, k) =>
        `<button type="button" data-thumb="${k}" aria-pressed="${k === 0}" aria-label="${esc(L.screens)} ${k + 1}"><img src="${im.src}" alt=""></button>`).join("")}</div>`;
    }
    return html;
  }

  function access(p) {
    const l = p.link;
    if (l.type === "live" || l.type === "apk") {
      const btn = l.type === "live"
        ? `<a class="btn btn-accent" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(L.visit)} ${ICON_EXT}</a>`
        : `<a class="btn btn-accent" href="${esc(l.url)}" target="_blank" rel="noopener">${ICON_DL} ${esc(L.apk)}</a>`;
      const host = l.type === "live" ? l.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
      return `<div class="access">${p.qr ? `<img class="access__qr" src="${p.qr}" alt="QR" width="100" height="100">` : ""}
        <div class="grid gap-2.5">${btn}${host ? `<p class="access__host" dir="ltr">${esc(host)}</p>` : ""}${p.qr ? `<p class="access__note">${esc(L.qr)}</p>` : ""}</div></div>`;
    }
    return `<div class="access access--soon"><div class="grid gap-1.5"><p class="label" style="color:#f55e11">${esc(L.soon)}</p>
      <p class="access__note">${esc(L.soonNote)}</p><p class="access__host" dir="ltr">${esc(l.host)}</p></div></div>`;
  }

  function render(p) {
    const list = visible();
    const i = Math.max(0, list.indexOf(p.slug));
    pos.textContent = `${String(i + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
    const chipsHtml = [p.sectorLabel, ...p.platforms].map((t) => `<span class="tag tag-d">${esc(t)}</span>`).join("");
    body.innerHTML = `
      <div class="drawer__gallery">${gallery(p)}</div>
      <div class="drawer__body">
        <h2 id="drawer-title" class="drawer__title">${esc(p.name)}</h2>
        <div class="drawer__chips">${chipsHtml}</div>
        <p class="drawer__summary">${esc(p.summary)}</p>
        ${access(p)}
        <h3 class="label">${esc(L.features)}</h3>
        <ul class="feat">${p.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <h3 class="label">${esc(L.stack)}</h3>
        <div class="stack" dir="ltr">${p.stack.map((x) => `<span class="tag tag-d">${esc(x)}</span>`).join("")}</div>
      </div>`;
    const prev = bySlug.get(list[(i - 1 + list.length) % list.length]);
    const next = bySlug.get(list[(i + 1) % list.length]);
    prevBtn.innerHTML = `${ICON_PREV}<span>${esc(prev.name)}</span>`;
    nextBtn.innerHTML = `<span>${esc(next.name)}</span>${ICON_NEXT}`;
    prevBtn.dataset.go = prev.slug;
    nextBtn.dataset.go = next.slug;
    prevBtn.setAttribute("aria-label", `${L.prev}: ${prev.name}`);
    nextBtn.setAttribute("aria-label", `${L.next}: ${next.name}`);
    scroller.scrollTop = 0;
    current = p.slug;
  }

  body.addEventListener("click", (e) => {
    const t = e.target.closest("[data-thumb]");
    if (!t) return;
    const p = bySlug.get(current);
    const k = Number(t.dataset.thumb);
    body.querySelector("[data-main]").innerHTML = shot(p.images[k], p.name);
    body.querySelectorAll("[data-thumb]").forEach((b) => b.setAttribute("aria-pressed", String(b === t)));
  });

  /* ---- open / close */
  function open(slug, from) {
    const p = bySlug.get(slug);
    if (!p) return;
    const card = cards.find((c) => c.dataset.slug === slug);
    if (card && card.hidden) applyFilter("all");
    opener = from || (card && card.querySelector("button")) || null;
    render(p);
    if (drawer.hidden) {
      drawer.hidden = false;
      window.osfScroll && window.osfScroll.stop();
    }
    history.replaceState(null, "", "#" + slug);
    closeBtn.focus({ preventScroll: true });
  }
  function close() {
    if (drawer.hidden) return;
    drawer.hidden = true;
    current = null;
    window.osfScroll && window.osfScroll.start();
    history.replaceState(null, "", location.pathname + location.search);
    if (opener) opener.focus({ preventScroll: true });
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]");
    if (b) open(b.dataset.open, b);
  });
  drawer.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) close();
    const go = e.target.closest("[data-go]");
    if (go) open(go.dataset.go);
  });
  document.addEventListener("keydown", (e) => {
    if (drawer.hidden) return;
    if (e.key === "Escape") { close(); return; }
    if (e.key !== "Tab") return;
    const f = [...panel.querySelectorAll("a[href], button:not([disabled])")].filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!panel.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  const fromHash = () => {
    const slug = decodeURIComponent(location.hash.slice(1));
    if (slug && bySlug.has(slug)) open(slug);
  };
  window.addEventListener("hashchange", fromHash);
  fromHash();
}
