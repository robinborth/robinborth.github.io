// Builds the video galleries from window.RESULTS (static/data/results.js) and the BibTeX copy
// button. A classic script, so the page works from file://. The 4D viewer is static/js/viewer.js.
(() => {
const DATA = window.RESULTS;

// ------------------------------------------------------------- comparisons
// Generic synchronized video galleries: any element with data-gallery="<key>"
// is built from DATA.galleries[key] = { tabs: [{key, label, objects: [{id, label?, thumb?}]}],
// methods: [{key, label, ours?}], pattern: ".../{tab}/{method}/{object}.mp4", note? }.
// One object at a time; every method's video in a row, synced to the first
// (drift > 0.1 s is corrected). A missing clip shows an empty cell.
function buildGallery(host, g) {
  let tab = 0, obj = 0, meth = 0;   // g.switch: show one method at a time, chosen with buttons
  const tabsEl = document.createElement("div"), stage = document.createElement("div"),
        chips = document.createElement("div"), caption = document.createElement("div");
  tabsEl.className = "tabs"; stage.className = "row"; chips.className = "chips"; caption.className = "obj-label";
  const switchEl = document.createElement("div"); switchEl.className = "tabs switch";
  if (g.tabs.length > 1) host.append(tabsEl);
  if (g.switch) host.append(switchEl);
  host.append(stage, caption, chips);
  const cols = g.cols || g.methods.length;
  function render() {
    const t = g.tabs[tab], o = t.objects[obj];
    tabsEl.replaceChildren(...g.tabs.map((tt, i) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = tt.label;
      b.className = i === tab ? "active" : ""; b.onclick = () => { tab = i; obj = 0; render(); }; return b; }));
    stage.style.gridTemplateColumns = `repeat(${g.switch ? 1 : Math.min(cols, g.methods.length)}, 1fr)`;
    let methods = g.methods.filter(m => !t.methods || t.methods.includes(m.key));
    if (g.switch) {
      switchEl.replaceChildren(...methods.map((m, i) => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = m.label;
        b.className = i === meth ? "active" : ""; b.onclick = () => { meth = i; render(); }; return b; }));
      methods = [methods[meth]];
    }
    const vids = methods.map(m => {
      const cell = document.createElement("div");
      cell.className = "cell" + (m.ours ? " ours" : "");
      const src = g.pattern.replace("{tab}", t.key).replace("{method}", m.key).replace("{object}", o.id);
      const isImg = /\.(webp|png|jpe?g)$/i.test(src);
      const v = document.createElement(isImg ? "img" : "video");
      if (isImg) Object.assign(v, { src, alt: `${t.label} ${o.label || o.id}`, loading: "lazy" });
      else Object.assign(v, { src, muted: true, loop: true, playsInline: true, preload: "auto" });
      v.onerror = () => v.replaceWith(Object.assign(document.createElement("div"), { className: "novid", textContent: "–" }));
      cell.append(v);
      if (!g.switch && m.label) cell.append(Object.assign(document.createElement("div"), { textContent: m.label }));
      return [cell, v];
    });
    stage.replaceChildren(...vids.map(x => x[0]));
    const vs = vids.map(x => x[1]).filter(v => v.tagName === "VIDEO"), lead = vs[0];
    if (lead) lead.addEventListener("timeupdate", () => vs.slice(1).forEach(v => {
      if (v.isConnected && Math.abs(v.currentTime - lead.currentTime) > 0.1) v.currentTime = lead.currentTime; }));
    vs.forEach(v => v.play().catch(() => {}));
    caption.textContent = o.label || "";
    chips.replaceChildren(...t.objects.map((oo, i) => {
      const b = document.createElement("button"); b.type = "button"; b.title = oo.label || oo.id;
      b.className = i === obj ? "active" : "";
      if (oo.thumb) b.append(Object.assign(document.createElement("img"), { src: oo.thumb, alt: oo.label || oo.id, loading: "lazy" }));
      else { b.textContent = oo.short || String(i + 1); b.classList.add("num"); }
      b.onclick = () => { obj = i; render(); }; return b; }));
  }
  host.addEventListener("gallery:select", e => {
    g.tabs.forEach((tt, ti) => tt.objects.forEach((oo, oi) => { if (oo.id === e.detail) { tab = ti; obj = oi; } }));
    render();
  });
  render();
}
document.querySelectorAll("[data-gallery]").forEach(el => {
  const g = DATA.galleries?.[el.dataset.gallery];
  if (g && g.tabs.some(t => t.objects.length)) buildGallery(el, g);
  else el.hidden = true;   // assets not delivered yet: the section keeps its paper figure
});

// ------------------------------------------------------------- results wall
// A dense grid of looping textured results (the "best" gallery, input view). Videos only play
// while visible, so two dozen loops stay cheap.
const wallEl = document.getElementById("wall");
if (wallEl && DATA.galleries?.best) {
  const objs = DATA.galleries.best.tabs.flatMap(t => t.objects.map(o => ({ ...o, tab: t.label })));
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e =>
    e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { rootMargin: "120px" }) : null;
  objs.slice(0, 24).forEach(o => {
    const a = document.createElement("a"); a.className = "wall-tile"; a.href = "#more"; a.title = o.tab;
    const v = Object.assign(document.createElement("video"), { src: DATA.galleries.best.pattern.replace("{object}", o.id).replace("{method}", "input_view_textured"),
      muted: true, loop: true, playsInline: true, preload: "metadata" });
    v.setAttribute("muted", ""); a.append(v, Object.assign(document.createElement("span"), { textContent: o.tab }));
    a.onclick = () => { const host = document.querySelector('[data-gallery="best"]'); host?.dispatchEvent(new CustomEvent("gallery:select", { detail: o.id })); };
    wallEl.append(a); io ? io.observe(v) : v.play().catch(() => {});
  });
}

// ------------------------------------------------------------- real-video grid
// Looping tiles (our textured meshes in the input camera); a click opens the clip's full panel video.
const rwg = document.getElementById("rwgrid"), rwd = document.getElementById("rwdetail");
if (rwg && DATA.rwgrid) {
  let cur = -1;
  const open = i => {
    cur = i; const c = DATA.rwgrid[i];
    rwg.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
    rwd.innerHTML = `<div class="rw-h"><span>${c.label}</span><div><button type="button" data-d="-1">&#8249; Prev</button>
      <button type="button" data-d="1">Next &#8250;</button><button type="button" data-d="0">Close</button></div></div>
      <video src="${c.full}" autoplay muted loop playsinline controls></video>`;
    rwd.hidden = false;
    rwd.querySelectorAll("button").forEach(b => b.onclick = () => {
      const d = +b.dataset.d; if (!d) { rwd.hidden = true; rwg.querySelectorAll("button").forEach(x => x.classList.remove("on")); return; }
      open((cur + d + DATA.rwgrid.length) % DATA.rwgrid.length); });
  };
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e =>
    e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { rootMargin: "120px" }) : null;
  DATA.rwgrid.forEach((c, i) => {
    const b = document.createElement("button"); b.type = "button"; b.title = `Inspect ${c.label}`;
    const v = Object.assign(document.createElement("video"), { src: c.tile, muted: true, loop: true, playsInline: true, preload: "metadata" });
    v.setAttribute("muted", ""); b.append(v, Object.assign(document.createElement("span"), { textContent: c.label }));
    b.onclick = () => open(i); rwg.append(b); io ? io.observe(v) : v.play().catch(() => {});
  });
}

// ------------------------------------------------------------------ bibtex
document.querySelector(".bibtex .copy").addEventListener("click", async (e) => {
  const b = e.currentTarget, t = b.querySelector(".copy-t");
  await navigator.clipboard.writeText(document.querySelector(".bibtex code").textContent);
  b.classList.add("done"); if (t) t.textContent = "copied";
  clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove("done"); if (t) t.textContent = "copy"; }, 1600);
});
})();
// ?only=<section id>: show just that section (for screenshots / sharing one part of the page)
(() => {
  const only = new URLSearchParams(location.search).get("only");
  if (!only || !document.getElementById(only)) return;
  document.querySelectorAll("main > section, header.hero, .footer").forEach(el => { if (el.id !== only) el.style.display = "none"; });
})();

// overview video: the large play button over the poster starts playback and hides while the video plays
document.querySelectorAll(".video-frame.has-play").forEach(f => {
  const v = f.querySelector("video"), b = f.querySelector(".play-ov");
  if (!v || !b) return;
  b.addEventListener("click", () => v.play().catch(() => {}));
  v.addEventListener("play", () => f.classList.add("playing"));
});

// below-the-fold loops (method, object grid) load and play only near the viewport, so the teaser gets the bandwidth first
(() => {
  const vs = document.querySelectorAll("video.lazy-play");
  if (!("IntersectionObserver" in window)) { vs.forEach(v => { v.preload = "auto"; v.play().catch(() => {}); }); return; }
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { rootMargin: "300px" });
  vs.forEach(v => io.observe(v));
})();
