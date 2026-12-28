"use strict";
/* Looking around: the solid view (space.js) with orbit, parts list, time and the original camera, and on top of it,
   once the camera rests, the same view drawn by Blender as characters. Uses the page's state from app.js. */

const look = {
  on: false, mode: "solid", liked: "solid", tool: "orbit", own: true, when: 1, empty: true, playing: false, run: 0, saves: 0,
  space: null, shapes: null, sceneKey: null, turn: 0, asked: 0, wish: false, busy: false, soon: 0, held: new Set(), last: "",
};
const EYE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z"/><circle cx="10" cy="10" r="2.200"/><path class="slash" d="M4 16 16 4"/></svg>';
const icon = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`;
const S = () => look.space;

/* ---- getting the scene ---- */

const sceneValues = () => Object.fromEntries(Object.entries(changed()).filter(([id]) => state.knobs.find(k => k.id === id)?.kind === "rebuild"));

async function fetchSpace() {                                    // one at a time; the newest wish wins
  if (look.busy) { look.wish = true; return look.busy; }
  look.busy = (async () => {
    do {
      look.wish = false;
      const key = JSON.stringify([memo.trial ? memo.trial : sceneValues(), state.revision]), fresh = key !== look.sceneKey, f = look.when, wait = setTimeout(() => look.on && cover(fresh ? T.opening : ""), fresh ? 150 : 1500);
      try {
        const blob = await api("/api/space", { ...memo.of(), frame: f, shapes: fresh ? null : look.shapes });
        if (blob) {
          const first = !S().head, before = S().head;
          await S().load(await blob.arrayBuffer());
          way.frame = f; if (first || S().head.full && way.on) way.sync(); look.shapes = S().head.shapes; look.sceneKey = key;
          if (first) S().tan = S().head.camera.tan;
          if (S().head.full) { memo.remap(before); if (fresh) parts(); }
          if (look.own) ownCamera();
          paint();
        }
        clearTimeout(wait); cover("");
      } catch (e) { clearTimeout(wait); look.missed = key; if (look.on) cover(e.code ? say(e) : T.offline, true); }
    } while (look.wish);
    look.busy = false;
  })();
  return look.busy;
}

/* the scene is fetched before anyone opens the 3D view, so that a click on the picture answers at once */
const sceneAhead = () => { if (!state.live || look.on || look.noGL || memo.at !== "wishes") return false; const key = JSON.stringify([sceneValues(), state.revision]); return look.sceneKey !== key && look.missed !== key; };
async function openAhead() { if (!glReady()) return; look.when = frame; await fetchSpace(); }
function glReady() {
  if (S()) return true;
  try { look.space = new Space($("gl")); } catch (e) { look.space = null; console.error(e); }
  if (!S()?.ready) { look.space = null; look.noGL = true; } return !!S();
}

function cover(text, failed = false) {
  $("cover").hidden = !text; $("cover").classList.toggle("failed", failed);
  $("covertext").textContent = text; $("retry").hidden = !failed;
}

/* ---- the camera ---- */

function ownCamera() {
  const c = way.now(), ahead = V.turn(c.quat, [0, 0, -1]), t = state.look.target || S().head.target;
  S().aim(c.eye, ahead, Math.max(.3, V.dot(V.sub(t, c.eye), ahead)));
  S().fixed = { ahead, right: V.turn(c.quat, [1, 0, 0]), up: V.turn(c.quat, [0, 1, 0]) };   // with its roll, if it has one
  S().tan = c.tan; S().shift = c.shift; look.own = true;
}
function crop() {                                               // where the picture of the original camera stands in the view
  const w = $("gl").clientWidth, h = $("gl").clientHeight, room = Math.min((w - 2 * EDGE) / state.size[0], (h - EDGE - DOCK) / state.size[1]);      // as in the comparison
  return [(w - state.size[0] * room) / 2, EDGE + (h - EDGE - DOCK - state.size[1] * room) / 2, state.size[0] * room, state.size[1] * room];
}
const rect = () => look.own ? crop() : [0, 0, $("gl").clientWidth, $("gl").clientHeight];      // where the picture stands
function leave() {                                              // from the original camera to a free one, keeping what is seen
  if (!look.own) return;
  look.own = false; if (way.guest) { way.guest = null; hint(""); }
  const s = S(), [, , , fh] = crop(), h = $("gl").clientHeight, a = s.axes(), up = -2 * s.shift[1] * -s.tan, side = 2 * s.shift[0] * s.tan;
  s.fixed = null; s.aim(s.eye, V.add(V.add(a.ahead, a.up, up), a.right, side), s.dist); s.tan = Math.min(1.1, s.tan * h / fh);
}
let gliding = 0;
function glide(change) {                                         // move there in a quarter of a second, so one keeps one's bearings
  const s = S(), from = { eye: s.eye, yaw: s.yaw, pitch: s.pitch, dist: s.dist, tan: s.tan };
  change();
  const to = { eye: s.eye, yaw: s.yaw, pitch: s.pitch, dist: s.dist, tan: s.tan }, t0 = performance.now(), run = ++gliding, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  from.yaw += Math.round((to.yaw - from.yaw) / (2 * Math.PI)) * 2 * Math.PI;
  const fixed = s.fixed, tick = now => {
    if (run !== gliding) return;
    const x = still ? 1 : Math.min(1, (now - t0) / 260), k = x * x * (3 - 2 * x), mix = (a, b) => a + (b - a) * k;
    s.fixed = x < 1 ? null : fixed;
    s.dist = mix(from.dist, to.dist); s.yaw = mix(from.yaw, to.yaw); s.pitch = mix(from.pitch, to.pitch); s.tan = mix(from.tan, to.tan);
    const ta = V.add(from.eye, dir(from), from.dist), tb = V.add(to.eye, dir(to), to.dist), at = ta.map((v, i) => mix(v, tb[i]));
    s.eye = x < 1 ? V.add(at, dir(s), -s.dist) : to.eye;
    moved(); if (x < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const dir = s => [Math.sin(s.yaw) * Math.cos(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch)];
const free = fn => { if (!S()?.head) return; gliding++; leave(); fn(S()); moved(); };
const TOP = 1.5533;
function side(n) {                                              // 1-4 round the target, 5 up to the ceiling, 6 down to the floor
  if (!S()?.head) return;
  glide(() => { leave(); const s = S(); if (n > 4) return s.turn(0, (n === 5 ? TOP : -TOP) - s.pitch); s.orbit([0, Math.PI, Math.PI / 2, -Math.PI / 2][n - 1] - s.yaw, -s.pitch); });
}
function home() { if (!S()?.head) return; glide(ownCamera); }
function focus(whole) {
  const g = whole === true ? null : S()?.selected, b = g === null || g === undefined ? S()?.all : S().boxOf(g);
  if (!b) return;
  glide(() => { leave(); const s = S(), mid = [0, 1, 2].map(r => (b[r] + b[r + 3]) / 2), r = V.len([0, 1, 2].map(q => b[q + 3] - b[q])) / 2; s.dist = Math.max(.1, r / Math.min(s.tan, s.tan * s.wide * $("gl").clientWidth / $("gl").clientHeight) * 1.05); s.eye = V.add(mid, s.axes().ahead, -s.dist); });
}
function moved() { paint(); ascii(); }

/* ---- drawing ---- */

let queued = 0;
function paint() { if (!queued) queued = requestAnimationFrame(() => { queued = 0; show3d(); }); }
function show3d() {
  const s = S(); if (!look.on || !s?.head) return;
  s.frame = look.own ? crop() : null; if (!look.own) s.shift = [0, 0];
  const extra = [];
  if (!look.own) {                                               // the original camera, and the way it goes
    const c = way.now(), d = Math.min(s.size * .05, 1.2), at = (x, y) => V.add(c.eye, V.turn(c.quat, [x * d * c.tan * s.wide * state.size[0] / state.size[1] + 2 * c.shift[0] * c.tan * d, y * d * c.tan + 2 * c.shift[1] * c.tan * d, -d]));
    const q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], k = [1, 1, 1, .95], tip = [at(-.35, 1.12), at(.35, 1.12), at(0, 1.6)];
    q.forEach((p, i) => extra.push([c.eye, p, k], [p, q[(i + 1) % 4], k])); tip.forEach((p, i) => extra.push([p, tip[(i + 1) % 3], k]));
    if (!way.on) way.line().forEach((p, i, all) => i && extra.push([all[i - 1], p, [.85, .83, .8, .8]]));
  }
  s.render(extra);
  const f = $("crop"); f.hidden = !look.own;
  if (look.own) { const [x, y, w, h] = crop(); Object.assign(f.style, { transform: `translate(${x}px, ${y}px)`, width: w + "px", height: h + "px" }); }
  boxed(); gizmo(); bar();
  place(); way.draw();
}
function place() {                                              // the character picture covers the frame, or the whole view
  const [x, y, w, h] = rect();
  Object.assign($("ascii").style, { transform: `translate(${x}px, ${y}px)`, width: w + "px", height: h + "px" });
}

const AXES = [["X", [1, 0, 0], "x"], ["Y", [0, 1, 0], "y"], ["Z", [0, 0, 1], "z"], ["-X", [-1, 0, 0], "x"], ["-Y", [0, -1, 0], "y"], ["-Z", [0, 0, -1], "z"]];
function gizmo() {
  const a = S().axes(), g = $("gizmo");
  if (!g.firstChild) g.innerHTML = AXES.map(([n, , c]) => `<g class="${c}${n[0] === "-" ? " minus" : ""}" data-axis="${n}"><line x1="0" y1="0"/><circle r="${n[0] === "-" ? 7 : 9}"/><text dy=".35em">${n[0] === "-" ? "" : n}</text><title>${T.axis[n]}</title></g>`).join("");
  const items = [...g.children].map(e => { const v = AXES.find(x => x[0] === e.dataset.axis)[1]; return [V.dot(v, a.ahead), V.dot(v, a.right) * 32, -V.dot(v, a.up) * 32, e]; }).sort((p, q) => q[0] - p[0]);
  for (const [d, x, y, e] of items) {
    const line = e.querySelector("line"), r = Math.max(0, 1 - 8 / (Math.hypot(x, y) || 1)); line.setAttribute("x2", x * r); line.setAttribute("y2", y * r);
    for (const t of ["circle", "text"]) e.querySelector(t).setAttribute("transform", `translate(${x} ${y})`);
    e.style.opacity = d > .3 ? .6 : 1;
  }
  if (items.some((v, i) => g.children[i] !== v[3])) g.append(...items.map(v => v[3]));
}
function axis(n) {
  const v = AXES.find(x => x[0] === n)[1];                       // stand on that side and look back
  glide(() => { leave(); const s = S(); s.orbit(v[2] ? 0 : Math.atan2(-v[0], -v[1]) - s.yaw, (v[2] ? -v[2] * TOP : 0) - s.pitch); });
}

/* ---- characters: a rough picture as soon as the camera rests, then a sharp one ---- */

function ascii(delay = 180) {
  if (reel.on && look.on) return reel.end();
  look.turn++; clearTimeout(look.soon);
  if (!look.still) $("ascii").classList.remove("on"); $("sharp").hidden = true;
  const due = look.on && look.mode === "ascii" && !look.playing; coming(due);
  if (due) look.soon = setTimeout(() => shoot(look.turn, false), delay);
}
function coming(due) {                                          // 3D stands there while the characters are being drawn: say so when it takes longer than a moment
  clearTimeout(look.telling); if (!due) { $("coming").hidden = true; return; }
  const say = () => { $("coming").textContent = look.tool === "box" ? T.comingBox : T.coming; $("coming").hidden = !look.on || $("ascii").classList.contains("on"); };
  if ($("coming").hidden) look.telling = setTimeout(say, 500); else say();
}
function viewNow() {                                             // this camera, the way the server asks for it
  const s = S(), cv = $("gl"), want = Math.min(40000, state.grid[0] * state.grid[1]), [cw, ch] = state.cell, ratio = cv.clientWidth / cv.clientHeight;
  const rows = Math.max(16, Math.round(Math.sqrt(want * cw / (ratio * ch)))), cols = Math.max(16, Math.round(ratio * rows * ch / cw));
  return { ...(look.own ? { own: true } : { eye: s.eye, quat: s.quat(), tan: s.tan, cols, rows, empty: look.empty, cut: [...s.cut] }), hide: [...s.hidden] };
}
async function shoot(turn, fine) {
  if (turn !== look.turn || !S()?.head) return;
  if (look.shooting) { look.soon = setTimeout(() => shoot(turn, fine), 60); return; }
  look.shooting = true;
  if (!fine && $("ascii").classList.contains("on")) { $("sharp").hidden = false; $("sharp").textContent = T.drawing; }
  try {
    const view = { ...viewNow(), fine };
    const blob = await api("/api/look", { ...memo.of(), frame: look.when, view });
    if (blob && turn === look.turn) {
      const old = look.last; look.last = URL.createObjectURL(blob); $("ascii").src = look.last;
      await $("ascii").decode().catch(() => {}); if (old) URL.revokeObjectURL(old);
      if (turn === look.turn) {
        $("ascii").classList.add("on"); coming(false); place(); note("look", "");
        const off = blob.info.off.filter(k => T.effects[k]).map(k => T.effects[k]);
        $("sharp").hidden = false; $("sharp").textContent = [fine ? T.sharp : T.rough, blob.info.empty > .5 && !look.own ? T.void(Math.round(blob.info.empty * 100)) : "", off.length ? T.without + off.join(", ") : ""].filter(Boolean).join(" ");
        if (!fine) look.soon = setTimeout(() => shoot(turn, true), 250);
      }
    }
  } catch (e) { $("sharp").hidden = true; if (turn === look.turn) coming(false); note("look", e.code ? say(e) : ""); }
  look.shooting = false;
}

/* ---- parts ---- */

function parts() {
  const s = S(), names = s.head.groups.map(g => g.label);
  for (const g of [...s.hidden]) if (g >= names.length) s.hidden.delete(g);
  if (s.selected !== null && s.selected >= names.length) s.selected = null;
  $("parts").replaceChildren(...s.head.groups.map((g, i) => {
    const row = make("li"), eye = make("button", "eye"), name = make("button", "part");
    row.dataset.g = i; eye.type = name.type = "button"; eye.innerHTML = EYE;
    name.append(make("span", "", g.label), make("small", "", g.count.toLocaleString()));
    eye.addEventListener("click", () => veil(i)); name.addEventListener("click", e => select(i === s.selected ? null : i, e.detail > 0)); name.addEventListener("dblclick", () => { select(i); focus(); });
    row.append(eye, name); return row;
  }));
  marks();
}
function marks() {
  const s = S();
  for (const r of $("parts").children) {
    const g = +r.dataset.g, off = s.hidden.has(g);
    r.classList.toggle("off", off); r.classList.toggle("chosen", g === s.selected);
    r.firstChild.title = off ? T.unhide : T.hide; r.firstChild.setAttribute("aria-label", `${s.head.groups[g].label}: ${off ? T.unhide : T.hide}`); r.lastChild.setAttribute("aria-pressed", g === s.selected);
  }
  $("unhide").hidden = !s.hidden.size; $("space").classList.toggle("picking", !!memo.draft || s.selected !== null);
  const g = s.selected === null ? null : s.head.groups[s.selected];
  $("picked").hidden = !look.on || !g || !!memo.draft; $("pickmend").hidden = !!memo.trial;
  if (g) {
    $("pickname").textContent = g.label; $("pickinfo").textContent = T.where(g.count.toLocaleString()); $("pickinfo2").textContent = T.line(state.file, g.lines.slice(0, 4).join(", ") + (g.lines.length > 4 ? "…" : ""));
    $("pickcode").textContent = g.code; $("pickhide").textContent = s.hidden.has(s.selected) ? T.unhide : T.hide;
  }
}
function select(g, type = false) { memo.close(); if (memo.draft) { if (g !== null) memo.add(g); if (type) write(); return; } S().selected = g; marks(); paint(); memo.list(); if (g === null) return unbox(); $("parts").children[g]?.scrollIntoView({ block: "nearest" }); if (type) write(); }
const write = () => { if (memo.at === "wishes" && innerWidth > 820 && !memo.trial) $("memotext").focus({ preventScroll: true }); };      // what is typed next is about it
function veil(g) { const h = S().hidden; h.has(g) ? h.delete(g) : h.add(g); marks(); paint(); ascii(); }

/* ---- time ---- */

async function lookAt(f) {
  if (reel.on) return reel.seek(Math.min(state.frames, Math.max(1, Math.round(f))));
  look.when = Math.min(state.frames, Math.max(1, Math.round(f)));
  clock(look.when); await fetchSpace(); if (!look.playing) ascii(0);
}
async function play(on = !look.playing, to = 0) {                // to: stop at that frame, otherwise round and round
  if (reel.on) reel.end(); if (on === look.playing && !to || !S()?.head) return;
  const run = ++look.run;
  look.playing = on; $("play").innerHTML = icon(on ? "M7 4.500v11M13 4.500v11" : "M6.500 4v12l9-6Z"); $("play").setAttribute("aria-label", on ? T.pause : T.play);
  if (!on) return ascii(0);
  ascii(); let from = look.when >= state.frames ? 1 : look.when, t0 = performance.now();
  while (look.playing && look.on && run === look.run) {
    let f = from + Math.floor((performance.now() - t0) / 1000 * state.fps);
    if (to && f >= to) { await lookAt(to); if (run === look.run) play(false); return; }
    if (f > state.frames) { f = from = 1; t0 = performance.now(); }
    await lookAt(f); if ($("cover").classList.contains("failed") && !$("cover").hidden) play(false);
    await new Promise(requestAnimationFrame);
  }
}

async function watch(from = 1, to = 0, guest = null, name = "") {  // through the camera of the video, with whatever is being tried, or along another path
  memo.close(); pickTool("orbit"); if (!look.on) await tab(true); if (!S()?.head) return;
  way.sit(); play(false); if (look.mode !== "solid") modeOf("solid"); way.guest = guest; hint(guest ? T.wayGuest(name) : ""); gliding++; ownCamera(); look.when = from; await lookAt(from); play(true, to);
}

/* ---- which picture: the video or a free view, as characters or solid ---- */

function bar() {                                                // the buttons above say what is on the screen
  const free = look.on && !look.own, ascii = (look.on ? look.mode : reel.mode) === "ascii", set = (box, name, v) => { for (const b of $(box).children) { const on = b.dataset[name] === v; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; } };
  set("cams", "cam", free ? "free" : "video"); set("modes", "mode", ascii ? "ascii" : "solid"); set("views", "view", look.on ? "now" : view); $("views").hidden = $("viewtag").hidden = look.on || !state || view === "now" && !dirty(); $("modes").hidden = !state?.live; $("marks").hidden = !free || !ascii; $("walls").hidden = !free;
  if (free || !ascii) look.slim = false; $("space").classList.toggle("slim", look.slim); { const [x, y, w, h] = look.slim ? crop() : []; $("gl").style.clipPath = look.slim ? `inset(${y}px calc(100% - ${x + w}px) calc(100% - ${y + h}px) ${x}px)` : ""; } $("lookdock").hidden = !free; $("tree").hidden = !look.on || look.slim;      // the list would push the picture aside
}
async function cam(v) {
  memo.close(); hint(""); play(false);
  if (v === "free") {
    if (way.on) return look.own ? way.back() : undefined;
    if (!look.on) { const opened = tab(true); for (const b of $("cams").children) b.setAttribute("aria-checked", b.dataset.cam === "free"); await opened; if (!S()?.head) return bar(); modeOf(look.liked); }
    if (look.own) { free(() => {}); } return;
  }
  if (!look.on) return; if (!way.on) return tab(false); home();
}
async function mode(v) {
  if (reel.comparing()) return reel.turn(v);
  if (isFree()) look.liked = v;
  memo.close(); hint(""); play(false);
  if (v === "ascii") return !look.on ? undefined : look.own && !way.on ? tab(false) : modeOf("ascii");
  if (!look.on) await tab(true); if (S()?.head) modeOf("solid");
}
const isFree = () => look.on && !look.own;
function shortcut(key) {                                        // keys that work in every view
  if (!state.live) return;
  if (key === "0") cam(isFree() ? "video" : "free"); else if (key === "z") mode((look.on ? look.mode : reel.mode) === "ascii" ? "solid" : "ascii"); else if (key === "p") memo.side(memo.at === "camera" ? "values" : "camera"); else if (key === "b") box(); else if (key === " ") toggle();
}
function toggle() { if (look.on && (look.mode === "solid" || way.on)) { memo.close(); return play(); } if (!reel.asked()) memo.close(); reel.toggle(); }      // in the way it is shown: solid, or as characters (reel.js)
async function box() {                                          // draw a box: on the video when that is on the screen, else on the free view
  if (look.on && look.tool === "box") { pickTool("orbit"); return unbox(); }
  memo.close(); play(false); if (memo.at === "camera") await memo.side("wishes"); look.came = !look.on;
  if (!look.on) {
    const same = !reel.on && url.now && pictured.frame === frame;      // the picture that is on the screen stays there: no 3D in between
    if (same) { look.still = true; look.mode = "ascii"; $("ascii").src = url.now; $("ascii").classList.add("on"); await $("ascii").decode().catch(() => {}); }
    try { await tab(true); if (!S()?.head) return; modeOf("ascii"); } finally { look.still = false; }
  }
  pickTool("box"); memo.side("wishes"); if (innerWidth <= 820) $("port").scrollIntoView({ block: "start", behavior: "smooth" });      // there the picture stands above the chat
}

function unbox() { if (look.came && look.on && look.own && look.mode === "ascii" && !memo.draft) tab(false); look.came = false; }      // the box was asked for from the comparison: back to it

/* a click on the picture of the comparison: the same place in the view behind it, as if nothing had moved */
async function point(x, y) {                                    // as shares of the picture
  if (!state.live || look.on || look.noGL) return;
  memo.close(); look.came = look.slim = look.still = true; look.mode = "ascii"; $("ascii").src = url.now; $("ascii").classList.add("on"); await $("ascii").decode().catch(() => {});
  await tab(true); modeOf("ascii"); look.still = false; if (!look.on || !S()?.head) return;
  const [l, t, w, h] = crop(); show3d(); const i = S().pick(l + x * w, t + y * h); i < 0 ? unbox() : select(S().head.members[i], true);
}

/* ---- in and out ---- */

async function tab(on, trial) {
  if (on === look.on || !state) return; if (reel.on) reel.end();
  if (on && !state.live) { note("tab", T["no-blender"]); return; }
  play(false); if (on) look.own = true; look.on = on; document.body.classList.toggle("looking", on);
  $("panes").hidden = $("dock").hidden = on; $("space").hidden = !on; if (!on) look.slim = false; bar();
  keys(); facts(); if (!trial) memo.close(true); memo.show();
  if (!on) { way.off(); pickTool("orbit"); memo.leave(); $("picked").hidden = true; look.turn++; clearTimeout(look.soon); coming(false); $("film").hidden = false; moment(look.when); layout(); if (pictured.frame !== frame) late("now", T.drawing1); draw(); return; }
  if (!glReady()) { cover(T.noGL); return; }
  if (look.busy) cover(T.opening);                                // it is being fetched already
  look.when = frame; clock(frame); marks0(); await fetchSpace(); ascii(0);
}
const marks0 = () => { if (S()?.head) marks(); };
function lookChanged(scene) {                                    // a value was moved
  if (way.on && !way.drag) { way.sync(); way.panel(); } if (S()?.head) { if (look.own) ownCamera(); paint(); }
  if (scene) fetchSpace().then(() => ascii(0)); else ascii(120);
}
function modeOf(m) { look.mode = m; bar(); ascii(0); }

/* ---- wiring ---- */

function pickTool(t) { look.tool = t; if (!$("coming").hidden) coming(true); hint(t === "box" ? T.boxHint : ""); if (t === "box") { memo.close(); memo.leave(); } $("boxtool").setAttribute("aria-pressed", t === "box"); $("space").classList.toggle("boxing", t === "box"); }
(() => {
  const gl = $("space"), radio = (box, list, attr, act) => $(box).replaceChildren(...list.map(([v, t]) => { const b = make("button", "", t); b.type = "button"; b.dataset[attr] = v; b.setAttribute("role", "radio"); b.addEventListener("click", () => act(v)); return b; }));
  radio("cams", Object.entries(T.cams), "cam", cam); for (const b of $("cams").children) b.title = T.camTip[b.dataset.cam];
  radio("modes", Object.entries(T.modes), "mode", mode); bar();
  $("boxtool").innerHTML = icon("M3 6V3h3M9 3h2M14 3h3v3M17 9v2M17 14v3h-3M11 17H9M6 17H3v-3M3 11V9"); $("boxtool").append(make("span", "", T.mend)); $("boxtool").title = T.boxTip; $("boxtool").addEventListener("click", () => box());
  pickTool("orbit"); $("play").innerHTML = icon("M6.500 4v12l9-6Z"); $("play").setAttribute("aria-label", T.play);
  let drag = null;
  gl.addEventListener("pointerdown", e => {
    if (!S()?.head || e.target.closest("button, #gizmo, #picked")) return;
    const how = e.button === 2 || (e.button < 2 && e.shiftKey) ? "pan" : e.button === 1 ? "orbit" : e.altKey ? "turn" : look.tool;
    drag = { how, x: e.clientX, y: e.clientY, far: 0 }; gl.setPointerCapture(e.pointerId); e.preventDefault(); gl.focus({ preventScroll: true });
  });
  gl.addEventListener("pointermove", e => {
    if (!drag) return;
    if (drag.how === "box") { drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); if (drag.far > 5) memo.stretch(drag, e); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, h = $("gl").clientHeight; drag.far += Math.abs(dx) + Math.abs(dy);
    if (drag.far < 5) return;
    drag.x = e.clientX; drag.y = e.clientY;
    free(s => drag.how === "pan" ? s.pan(dx / h, dy / h) : drag.how === "turn" ? s.turn(-dx / h * s.tan * s.wide * 2, dy / h * s.tan * 2) : s.orbit(dx / h * 3.6, -dy / h * 3.6));
  });
  gl.addEventListener("pointerup", e => {
    if (drag && drag.how === "box" && drag.far > 5) memo.release();
    else if (drag && drag.far < 5 && drag.how === look.tool && !way.on) { const r = $("gl").getBoundingClientRect(), i = S().pick(e.clientX - r.left, e.clientY - r.top); select(i < 0 ? null : S().head.members[i], true); }
    if (drag && drag.far < 5 && way.on && !look.own) way.select(null);
    drag = null;
  });
  gl.addEventListener("lostpointercapture", () => { if (drag?.how === "box") { memo.line = null; boxed(); } drag = null; });
  gl.addEventListener("contextmenu", e => e.preventDefault());
  gl.addEventListener("wheel", e => { e.preventDefault(); free(s => s.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * .0016))); }, { passive: false });
  let ball = null;
  $("gizmo").addEventListener("pointerdown", e => { ball = { x: e.clientX, y: e.clientY, far: 0, axis: e.target.closest("g")?.dataset.axis }; $("gizmo").setPointerCapture(e.pointerId); });
  $("gizmo").addEventListener("pointermove", e => { if (!ball) return; const dx = e.clientX - ball.x, dy = e.clientY - ball.y; ball.far += Math.abs(dx) + Math.abs(dy); if (ball.far < 4) return; ball.x = e.clientX; ball.y = e.clientY; free(s => s.orbit(dx * .012, -dy * .012)); });
  $("gizmo").addEventListener("pointerup", () => { if (ball && ball.far < 4 && ball.axis && S()?.head) axis(ball.axis); ball = null; });
  $("focus").addEventListener("click", () => focus(true));
  $("walls").addEventListener("click", () => { if (!S()) return; S().through = !S().through; $("walls").setAttribute("aria-pressed", S().through); S().old = ""; S().flags(); moved(); hint(S().through ? S().cut.size ? T.wallsOn(S().cut.size) : T.wallsNone : T.wallsOff, 5000); });
  $("marks").addEventListener("click", () => { look.empty = !look.empty; $("marks").setAttribute("aria-pressed", look.empty); ascii(0); hint(look.empty ? T.marksOn : T.marksOff, 5000); });
  $("retry").addEventListener("click", () => { cover(T.opening); look.sceneKey = null; fetchSpace().then(() => ascii(0)); });
  $("play").addEventListener("click", toggle);
  $("unhide").addEventListener("click", () => { S().hidden.clear(); marks(); paint(); ascii(); });
  $("pickfocus").addEventListener("click", focus); $("pickfocus").title = T.focus; $("pickwhere").addEventListener("click", () => { const on = $("pickcodes").hidden; $("pickcodes").hidden = !on; $("pickwhere").setAttribute("aria-expanded", on); }); $("pickhide").addEventListener("click", () => veil(S().selected));
  for (const [id, t] of [["focus", T.allTip], ["walls", T.walls], ["marks", T.marks]]) { $(id).title = t; $(id).append(make("span", "", T[id === "focus" ? "allTool" : id + "Tool"])); }
  for (const [id, t] of [["treehead", T.partsHead], ["unhide", T.showAll], ["pickfocus", T.closer], ["pickwhere", T.inCode], ["viewtag", T.view], ["retry", T.retry]]) $(id).textContent = t;
  new ResizeObserver(() => { if (look.on) { paint(); if (look.mode === "ascii") ascii(300); } }).observe($("space"));

  const WALK = { w: [0, 1, 0], s: [0, -1, 0], a: [-1, 0, 0], d: [1, 0, 0], e: [0, 0, 1], q: [0, 0, -1] };
  let then = 0;
  const stroll = now => {
    if (!look.held.size || !look.on) { then = 0; return; }
    const dt = then ? Math.min(.05, (now - then) / 1000) : .016; then = now;
    free(s => { const v = [...look.held].map(k => WALK[k]).reduce((a, b) => V.add(a, b), [0, 0, 0]), k = dt * Math.max(.4, Math.min(s.dist, s.size * .2)) * 1.1; s.walk(v[0] * k, v[1] * k, v[2] * k); });
    requestAnimationFrame(stroll);
  };
  look.key = e => {                                             // -> whether the key was ours
    const key = letter(e);
    if (WALK[key]) { if (!look.held.size) requestAnimationFrame(stroll); look.held.add(key); return true; }
    if ("123456".includes(key)) side(+key); else if ("0zpb".includes(key)) shortcut(key); else if (key === "f") focus();
    else if (key === "h" && S()?.selected != null) veil(S().selected); else if (key === "escape") { if (look.playing) play(false); else if (memo.open !== null) memo.close(); else if (look.tool === "box") { pickTool("orbit"); unbox(); } else if (way.on) way.select(null); else if (S()?.head) { if (memo.draft) { if (!$("memotext").value.trim()) memo.drop(); } else select(null); } }
    else if (key === " " && !e.target.closest("button, input, summary")) toggle(); else if (key === ",") lookAt(look.when - 1); else if (key === ".") lookAt(look.when + 1); else return false;
    return true;
  };
  addEventListener("keyup", e => look.held.delete(letter(e))); addEventListener("blur", () => look.held.clear());
})();
