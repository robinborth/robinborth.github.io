// Real-video comparison: one scrollable row of small looping input clips (DAVIS), and the 2x3 comparison below it
// (Input | Mosaic4D | Sculpt4D / SS4D | ActionMesh | Motion 3-to-4, normals in the VGGT point cloud).
// Autoplay: each comparison plays once, then the next sequence starts and the row scrolls along; a click jumps to that
// sequence and the autoplay carries on from there. Two stacked <video>s (double buffer) so a switch never flashes.
// Data: static/data/rwcmp.json; clips: static/videos/rwcmp/<id>.mp4 and <id>_thumb.mp4.
(() => {
const host = document.getElementById("rwcmp");
if (!host) return;
const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
fetch(host.dataset.src).then(r => r.json()).then(L => {
  const strip = el("div", "rws"), track = el("div", "rws-track");
  const arrow = (dir, label) => { const b = el("button", "rws-arrow " + dir); b.type = "button"; b.setAttribute("aria-label", label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`; return b; };
  const prev = arrow("prev", "Previous sequence"), next = arrow("next", "Next sequence");
  strip.append(prev, track, next);

  const frame = el("div", "video-frame rwcmp-frame rws-frame");
  const mk = () => { const v = Object.assign(el("video"), { muted: true, playsInline: true, preload: "auto" }); v.setAttribute("muted", ""); frame.append(v); return v; };
  let cur = mk(), nxt = mk(); cur.classList.add("shown");
  let idx = -1, inView = false, token = 0;

  // thumbnails: play only the ones visible in the row
  const tio = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e =>
    e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { root: track, rootMargin: "0px 60px" }) : null;
  const btns = L.map((c, i) => {
    const b = el("button", "rws-item"); b.type = "button"; b.title = c.label; b.setAttribute("aria-label", "Show " + c.label);
    const t = Object.assign(el("video"), { src: c.thumb, muted: true, loop: true, playsInline: true, preload: "metadata" }); t.setAttribute("muted", "");
    const lab = el("span", "rws-lab"); lab.textContent = c.label;
    const bar = el("i", "rws-bar");
    b.append(t, lab, bar); b.onclick = () => show(i); track.append(b);
    tio ? tio.observe(t) : t.play().catch(() => {});
    return b;
  });

  const once = (v, ev) => new Promise(r => v.addEventListener(ev, r, { once: true }));
  async function show(i) {
    i = (i + L.length) % L.length;
    if (i === idx) { cur.currentTime = 0; if (inView) cur.play().catch(() => {}); return; }
    idx = i; const my = ++token;
    btns.forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", k === i); });
    // keep the active clip in view (with the previous one visible to its left) without moving the page; the row snaps to whole thumbnails
    const b = btns[i], step = b.offsetWidth + parseFloat(getComputedStyle(track).columnGap || 8);
    const left = track.scrollLeft, right = left + track.clientWidth;
    if (b.offsetLeft < left + step || b.offsetLeft + b.offsetWidth > right - 4) track.scrollTo({ left: Math.max(0, b.offsetLeft - step - 4) });
    const v = nxt; v.src = L[i].video;
    if (v.readyState < 3) await once(v, "canplay");
    if (my !== token) return;
    if (inView) await v.play().catch(() => {});
    if (my !== token) return;
    v.classList.add("shown"); cur.classList.remove("shown"); cur.pause();
    [cur, nxt] = [v, cur];
  }
  // progress line under the active thumbnail; when a comparison ends, move on to the next one
  frame.querySelectorAll("video").forEach(v => {
    v.addEventListener("timeupdate", () => { if (v === cur && v.duration) btns[idx].style.setProperty("--p", v.currentTime / v.duration); });
    v.addEventListener("ended", () => { if (v === cur) show(idx + 1); });
  });
  prev.onclick = () => show(idx - 1); next.onclick = () => show(idx + 1);
  track.addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); show(idx + 1); btns[idx].focus(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(idx - 1); btns[idx].focus(); } });

  host.append(strip, frame);
  show(Math.max(0, L.findIndex(c => c.id === host.dataset.start)));
  if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? cur.play().catch(() => {}) : cur.pause(); },
    { rootMargin: "100px" }).observe(frame);
  else { inView = true; cur.play().catch(() => {}); }
}).catch(err => { host.innerHTML = `<p class="note">Comparison clips could not be loaded (${err.message}).</p>`; });
})();
