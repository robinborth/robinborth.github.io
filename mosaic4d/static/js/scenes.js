// 4D scene player: button pickers for the scene and the style. One fixed orbit per scene in four styles, input video inset top-right
// (static/videos/scenes/<scene>_<bg>_<obj>.mp4).
// The four styles of a scene are four stacked <video>s that all play at once, locked to one clock (the visible one); a style
// switch only changes which one is visible, so the objects never jump: every style shows the same moment of the same generation.
// Switching scene loads the four new clips, starts them together from frame 0 and reveals them once all can play.
(() => {
const host = document.getElementById("scene-player");
if (!host) return;
const SCENES = [["livingroom", "Living room"], ["warehouse", "Warehouse"]];
const STYLES = [["tex_tex", "Textured"], ["gray_tex", "Gray room"], ["tex_nrm", "Normals"], ["gray_nrm", "Normals, gray room"]];
const st = { scene: "livingroom", style: "tex_tex" };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const src = () => `static/videos/scenes/${st.scene}_${st.style}.mp4`;
const frame = el("div", "scene-frame");
const vids = Object.fromEntries(STYLES.map(([k]) => { const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "auto" });
  v.setAttribute("muted", ""); frame.append(v); return [k, v]; }));
const poster = el("img", "scene-poster"); poster.alt = ""; poster.src = `static/videos/scenes/${st.scene}.jpg`; frame.append(poster);
let inView = false, token = 0, ready = false;
const master = () => vids[st.style];

const panel = el("div", "scene-pick");
const group = (title) => { const g = el("div", "sp-group"); g.append(el("div", "sp-title", title)); const r = el("div", "sp-row"); g.append(r); panel.append(g); return r; };
const rowScene = group("Scene"), rowStyle = group("Style");
const btn = (label, sw, on, onclick) => {
  const b = el("button", "sp-btn" + (on ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", on);
  if (sw) { const d = el("span", "sp-sw " + sw); d.setAttribute("aria-hidden", "true"); b.append(d); }
  b.append(label); b.onclick = onclick; return b;
};
function render() {
  rowScene.replaceChildren(...SCENES.map(([k, l]) => btn(l, null, st.scene === k,
    () => { if (st.scene !== k) { st.scene = k; render(); loadScene(); } })));
  rowStyle.replaceChildren(...STYLES.map(([k, l]) => btn(l, "sw-" + k, st.style === k,
    () => { if (st.style !== k) { const t = master().currentTime; st.style = k; render(); show(t); } })));
}
function show(t) {   // make st.style visible; all clips are already at (almost) the same time, snap the new master exactly
  const m = master(); if (t != null && Math.abs(m.currentTime - t) > 1 / 24) m.currentTime = t;   // only if more than a frame off
  Object.values(vids).forEach(v => v.classList.toggle("shown", v === m));
}
const once = (v, ev) => new Promise(r => v.addEventListener(ev, r, { once: true }));
async function loadScene() {
  const my = ++token; ready = false;
  poster.src = `static/videos/scenes/${st.scene}.jpg`; poster.classList.remove("gone");
  Object.values(vids).forEach(v => { v.pause(); v.classList.remove("shown"); });
  await Promise.all(STYLES.map(([k]) => { const v = vids[k]; v.src = `static/videos/scenes/${st.scene}_${k}.mp4`; v.load(); return once(v, "canplay"); }));
  if (my !== token) return;
  Object.values(vids).forEach(v => { v.currentTime = 0; });
  ready = true; show(); poster.classList.add("gone"); if (inView) playAll();
}
const playAll = () => Object.values(vids).forEach(v => v.play().catch(() => {}));
const pauseAll = () => Object.values(vids).forEach(v => v.pause());
// clock lock: on every screen refresh the hidden clips are steered onto the visible one's clock
function lock() {
  const m = master();
  if (ready && !m.paused) for (const v of Object.values(vids)) if (v !== m && v.readyState >= 2) {
    let d = v.currentTime - m.currentTime; const D = m.duration || 1;
    if (d > D / 2) d -= D; else if (d < -D / 2) d += D;                       // across the loop point
    if (Math.abs(d) > .25) { v.currentTime = m.currentTime; v.playbackRate = 1; }   // far off (tab was hidden, stall): jump
    else v.playbackRate = 1 - Math.max(-.12, Math.min(.12, d * 3));               // close: nudge the speed, no seek stutter
    if (v.paused) v.play().catch(() => {});
  }
  if (m.playbackRate !== 1) m.playbackRate = 1;
  requestAnimationFrame(lock);
}

host.append(panel, frame); render();
requestAnimationFrame(lock);
let started = false;   // the four clips load only once the player comes near the screen
if ("IntersectionObserver" in window)
  new IntersectionObserver(([e]) => { inView = e.isIntersecting;
    if (inView && !started) { started = true; loadScene(); } else if (inView && ready) playAll(); else if (!inView) pauseAll(); }, { rootMargin: "400px" }).observe(frame);
else { inView = true; started = true; loadScene(); }
})();
