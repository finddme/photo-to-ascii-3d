"use strict";
/* The camera path: a line through the scene with points to drag. What is kept is only how far each point was moved from
   the camera of the scene's own code; blender/campath.py does the same sums for the render, so change both together. */

const way = {
  on: false, list: [], at: null, drag: null, frame: 1, KEY: "@camera", N: 7,

  /* ---- the sums of campath.py ---- */

  slope(h0, h1, d0, d1) { if (d0 * d1 <= 0) return 0; const a = 2 * h1 + h0, b = h1 + 2 * h0; return (a + b) / (a / d0 + b / d1); },
  edit(keys, t) {                                               // -> { move, aim, zoom, dist } at time t
    if (!keys.length) return { move: [0, 0, 0], aim: [0, 0, 0], zoom: 1, dist: 1 };
    const flat = k => [...k.move, ...k.aim, k.zoom, k.dist], n = keys.length, P = state.frames / state.fps; let p = keys.map(k => [k.t, flat(k)]), v;
    if (state.loop && n > 1) { t = (t % P + P) % P; p = Array.from({ length: n + 4 }, (_, j) => { const i = j - 2, w = Math.floor(i / n), q = p[i - w * n]; return [q[0] + P * w, q[1]]; }); }
    if (t <= p[0][0]) v = p[0][1]; else if (t >= p.at(-1)[0]) v = p.at(-1)[1]; else {
      const i = p.findLastIndex(q => q[0] <= t), [t0, a] = p[i], [t1, b] = p[i + 1], h = t1 - t0, u = (t - t0) / h, before = p[i - 1], after = p[i + 2];
      v = a.map((_, c) => {
        const d = (b[c] - a[c]) / h, m0 = before ? way.slope(t0 - before[0], h, (a[c] - before[1][c]) / (t0 - before[0]), d) : 0, m1 = after ? way.slope(h, after[0] - t1, d, (after[1][c] - b[c]) / (after[0] - t1)) : 0;
        return (2 * u ** 3 - 3 * u * u + 1) * a[c] + (u ** 3 - 2 * u * u + u) * h * m0 + (3 * u * u - 2 * u ** 3) * b[c] + (u ** 3 - u * u) * h * m1;
      });
    }
    return { move: v.slice(0, 3), aim: v.slice(3, 6), zoom: v[6], dist: v[7] };
  },
  mul: ([w, x, y, z], [p, q, r, s]) => [w * p - x * q - y * r - z * s, w * q + x * p + y * s - z * r, w * r - x * s + y * p + z * q, w * s + x * r - y * q + z * p],
  middle: c => [2 * c.shift[0] * c.tan, 2 * c.shift[1] * c.tan, -1],
  moved(c, e) {                                                 // the camera c with the edit e laid over it
    const out = { ...c, tan: c.tan / e.zoom, shift: c.shift.map(v => v * e.zoom) };
    if (![...e.move, ...e.aim].some(Boolean)) return out;
    const old = V.unit(V.turn(c.quat, way.middle(c))).map(v => v * e.dist), to = V.sub(V.add(old, e.aim), e.move);
    out.eye = V.add(c.eye, e.move); if (V.len(to) < 1e-6) return out;
    const ahead = V.turn(c.quat, [0, 0, -1]), r = V.unit(Math.hypot(ahead[0], ahead[1]) > 1e-4 ? [ahead[1], -ahead[0], 0] : [...V.turn(c.quat, [1, 0, 0]).slice(0, 2), 0]), along = old[1] * r[0] - old[0] * r[1];
    const b = Math.asin(Math.max(-1, Math.min(1, to[2] / V.len(to) * e.dist / (Math.hypot(along, old[2]) || 1)))) - Math.atan2(old[2], along), nod = [Math.cos(b / 2), Math.sin(b / 2) * r[0], Math.sin(b / 2) * r[1], 0], v = V.turn(nod, old);
    const a = Math.min(Math.hypot(v[0], v[1]), Math.hypot(to[0], to[1])) > 1e-6 * e.dist ? Math.atan2(to[1], to[0]) - Math.atan2(v[1], v[0]) : 0;
    out.quat = way.mul([Math.cos(a / 2), 0, 0, Math.sin(a / 2)], way.mul(nod, c.quat));
    return out;
  },

  /* ---- the camera of the code, and with the edit ---- */

  time: f => (f - 1) / state.fps, frameOf: t => Math.min(state.frames, Math.max(1, Math.round(t * state.fps) + 1)),
  dist(c, seen) {                                               // how far ahead the thing is that it looks at
    const t = state.look.target; if (t) return Math.max(.3, V.dot(V.sub(t, c.eye), V.unit(V.turn(c.quat, way.middle(c)))));
    if (seen) return seen;
    const all = S().head.path.map(p => p.dist).filter(Boolean).sort((a, b) => a - b); return all[all.length >> 1] || 5;
  },
  base(f) {                                                     // the camera of the code at a frame, between the moments that are known
    const p = S().head.path, i = Math.min(p.length - 2, Math.max(0, p.findLastIndex(q => q.frame <= f))), a = p[i], b = p[i + 1] || a, k = b.frame > a.frame ? (f - a.frame) / (b.frame - a.frame) : 0, mix = (x, y) => x + (y - x) * k;
    const s = a.quat.reduce((n, v, j) => n + v * b.quat[j], 0) < 0 ? -1 : 1, q = a.quat.map((v, j) => mix(v, b.quat[j] * s)), l = Math.hypot(...q);
    const o = p[i - 1], z = p[i + 2], h = b.frame - a.frame, bend = (v, j) => {                // round, not in corners, between the moments
      const w = b.eye[j], m = o ? (w - o.eye[j]) / (b.frame - o.frame) * h : w - v, n = z ? (z.eye[j] - v) / (z.frame - a.frame) * h : w - v; return (2 * k ** 3 - 3 * k * k + 1) * v + (k ** 3 - 2 * k * k + k) * m + (3 * k * k - 2 * k ** 3) * w + (k ** 3 - k * k) * n; };
    return { eye: a.eye.map(bend), quat: q.map(v => v / l), tan: mix(a.tan, b.tan), shift: a.shift.map((v, j) => mix(v, b.shift[j])), dist: k < .5 ? a.dist : b.dist };
  },
  keys: () => (memo.trial ? S()?.head?.edit : values[way.KEY]) || [],
  now: () => way.moved(S().head.camera, way.edit(way.keys(), way.time(way.frame))),     // the camera of the video at the moment that is loaded
  line(keys = way.keys()) { if (!S().head.path.length) return []; const n = 160; return Array.from({ length: n + 1 }, (_, i) => 1 + (state.frames - 1) * i / n).map(f => V.add(way.base(f).eye, way.edit(keys, way.time(f)).move)); },

  /* ---- the points ---- */

  plain: k => ![...k.move, ...k.aim].some(Boolean) && k.zoom === 1,
  key(f, e = { move: [0, 0, 0], aim: [0, 0, 0], zoom: 1 }) { const c = way.base(f), r = (v, n) => +v.toFixed(n) || 0; return { t: r(way.time(f), 4), move: e.move.map(v => r(v, 3)), aim: e.aim.map(v => r(v, 3)), zoom: r(e.zoom, 3), dist: Math.max(.01, r(way.dist(c, c.dist), 2)) }; },
  spread() {                                                    // evenly along the way, not in time: a camera that waits gets no points on top of each other
    const p = S().head.path, at = p.map(c => V.add(c.eye, V.unit(V.turn(c.quat, way.middle(c))), way.dist(c, c.dist))), sum = [0];
    for (let i = 1; i < p.length; i++) sum.push(sum[i - 1] + V.len(V.sub(p[i].eye, p[i - 1].eye)) + .3 * Math.min(1, V.len(V.sub(at[i], at[i - 1])) / (S().size || 1)));
    const all = sum.at(-1), n = way.N, small = all * 1e-3; if (all < 1e-3) return [way.key(1)];
    const pick = Array.from({ length: n }, (_, i) => i ? sum.findIndex(v => v >= all * i / (state.loop ? n : n - 1) - small) : sum.findLastIndex(v => v <= small));
    return [...new Set(pick)].map(i => way.key(p[i].frame));
  },
  sync() {                                                      // the list follows the values: after an undo, a reset, a new scene
    const v = values[way.KEY] || [];
    way.list = v.length ? structuredClone(v) : way.list.length ? way.list.map(k => way.key(way.frameOf(k.t))) : way.spread();
    if (way.at !== null && way.at >= way.list.length) way.at = null;
  },
  keep(done) {                                                  // from the list to the values
    const l = way.list.every(way.plain) ? [] : structuredClone(way.list); values[way.KEY] = JSON.stringify(l) === JSON.stringify(state.camera) ? state.camera : l;
    $("after").textContent = ""; done ? settle() : 0; buttons(); way.panel();
    if (look.own) ownCamera(); paint(); ascii(300);
  },
  place(i) { const k = way.list[i], c = way.base(way.frameOf(k.t)), a = V.add(c.eye, V.unit(V.turn(c.quat, way.middle(c))), k.dist); return { eye: V.add(c.eye, k.move), aim: V.add(a, k.aim) }; },
  async select(i) { way.at = i; way.panel(); paint(); if (i !== null) { play(false); await lookAt(way.frameOf(way.list[i].t)); } },
  add() {
    const f = look.when, t = way.time(f), near = way.list.findIndex(k => Math.abs(k.t - t) < .6 / state.fps); if (near >= 0) return way.select(near);
    const k = way.key(f, way.edit(way.list, t)); way.list.push(k); way.list.sort((a, b) => a.t - b.t); way.at = way.list.indexOf(k); way.keep(true);
  },
  drop() { if (way.at === null || way.list.length < 2) return; way.list.splice(way.at, 1); way.at = null; way.keep(true); },
  calm() { const k = way.list[way.at]; if (k) { Object.assign(k, { move: [0, 0, 0], aim: [0, 0, 0], zoom: 1 }); way.keep(true); } },

  /* ---- in and out ---- */

  async toggle(on = !way.on || look.own) {
    if (on && (!S()?.head || state.camera_lock || !S().head.path.length)) { note("way", state.camera_lock ? say(state.camera_lock) : S()?.head ? T.wayNone : ""); setTimeout(() => note("way", ""), 6000); return; }
    if (on && memo.trial) { memo.leave(); await fetchSpace(); }
    way.on = on; document.body.classList.toggle("waying", on); $("waytool").setAttribute("aria-pressed", on);
    if (on) { memo.close(true); memo.drop(); memo.side("values"); select(null); pickTool("orbit"); way.sync(); way.view(); if (look.mode === "ascii") modeOf("solid"); }
    way.panel(); buttons(); paint();
  },
  view() {                                                      // from above at a slant, with the whole way and what it looks at
    glide(() => {
      leave(); const s = S(), line = way.line(), long = Math.max(...line.map(p => V.len(V.sub(p, line[0])))), near = long > .1 ? long * 1.6 : 1e9;      // what it looks at only when that is near: the way itself has to be large enough to take hold of
      const pts = [...line, ...way.list.map((_, i) => way.place(i)).map(p => V.add(p.eye, V.sub(p.aim, p.eye), Math.min(1, near / V.len(V.sub(p.aim, p.eye)))))], lo = [0, 1, 2].map(r => Math.min(...pts.map(p => p[r]))), hi = [0, 1, 2].map(r => Math.max(...pts.map(p => p[r])));
      const r = Math.max(V.len(V.sub(hi, lo)) / 2, .2), mid = lo.map((v, i) => (v + hi[i]) / 2); s.fixed = null; s.tan = .42; s.pitch = -.78; s.yaw += .35;
      s.dist = r / Math.min(s.tan, s.tan * $("gl").clientWidth / $("gl").clientHeight) * 1.15; s.eye = V.add(mid, s.axes().ahead, -s.dist);
    });
  },

  panel() {
    $("way").hidden = !way.on; if (!way.on) return;
    const k = way.list[way.at]; $("waypoint").hidden = !k; $("wayhint").hidden = !!k; if (!k) return;
    $("wayname").textContent = T.wayPoint(way.at + 1, k.t.toFixed(1) + T.sec); $("wayzoom").value = Math.log2(k.zoom); $("wayzoomed").textContent = "×" + k.zoom.toFixed(2);
    $("waycalm").disabled = way.plain(k); $("waydrop").disabled = way.list.length < 2;
  },

  /* ---- drawing, in an SVG over the scene ---- */

  dots: [],
  draw() {
    const s = S(), svg = $("wayart"), on = way.on && !look.own && !!s?.head; $("wayplay").textContent = way.on && look.own ? T.wayBack : T.wayPlay; svg.toggleAttribute("hidden", !on); way.peek(on); if (!on) return;
    const w = $("gl").clientWidth, h = $("gl").clientHeight, m = s.matrix(w, h), to = p => { const c = [0, 1, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); return c[2] < .02 ? null : [(c[0] / c[2] + 1) / 2 * w, (1 - c[1] / c[2]) / 2 * h, c[2]]; };
    const trace = pts => { let d = "", up = true; for (const p of pts) { const q = to(p); if (q) d += (up ? "M" : "L") + q[0].toFixed(1) + " " + q[1].toFixed(1); up = !q; } return d; };
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const mine = trace(way.line()), changed = way.keys().length > 0; $("wayedge").setAttribute("d", mine); $("waynow").setAttribute("d", mine); $("waywas").setAttribute("d", changed ? trace(way.line([])) : "");
    const pts = $("waypts"); if (pts.children.length !== way.list.length) pts.replaceChildren(...way.list.map((_, i) => way.dot(i)));
    way.list.forEach((k, i) => {
      const e = pts.children[i], q = to(way.place(i).eye); e.toggleAttribute("hidden", !q); if (!q) return;
      e.setAttribute("transform", `translate(${q[0]} ${q[1]})`); e.setAttribute("class", (i === way.at ? "at " : "") + (way.plain(k) ? "" : "moved")); e.setAttribute("aria-label", T.wayPoint(i + 1, k.t.toFixed(1) + T.sec)); e.setAttribute("aria-pressed", i === way.at);
    });
    const at = way.at === null ? null : way.place(way.at), q = at && to(at.eye), a = at && to(at.aim); $("wayhand").toggleAttribute("hidden", !q); $("wayaim").toggleAttribute("hidden", !a); $("waysight").toggleAttribute("hidden", !q || !a);
    if (q && a) for (const [n, v] of [["x1", q[0]], ["y1", q[1]], ["x2", a[0]], ["y2", a[1]]]) $("waysight").setAttribute(n, v);
    if (a) { $("wayaim").setAttribute("transform", `translate(${a[0]} ${a[1]})`); $("wayaimback").setAttribute("width", $("wayaimtag").getComputedTextLength() + 14); }
    if (q) { const L = 74 * q[2] * 2 * s.tan / h; [...$("wayhand").children].forEach((g, r) => { const e = to(at.eye.map((v, i) => v + (i === r ? L : 0))), dx = e ? e[0] - q[0] : 0, dy = e ? e[1] - q[1] : 0, l = Math.hypot(dx, dy); g.toggleAttribute("hidden", l < 14); if (l < 14) return;
      const x = dx / l, y = dy / l; for (const n of g.querySelectorAll("line")) for (const [k, v] of [["x1", q[0] + x * 15], ["y1", q[1] + y * 15], ["x2", e[0]], ["y2", e[1]]]) n.setAttribute(k, v);
      g.querySelector("polygon").setAttribute("points", [[8, 0], [-3, 5.5], [-3, -5.5]].map(([u, v]) => [e[0] + u * x - v * y, e[1] + u * y + v * x].join()).join(" ")); }); }
    way.to = to;
  },
  dot(i) {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = '<circle class="hit" r="17"/><circle r="10"/><text dy=".35em"></text>'; g.lastChild.textContent = i + 1;
    g.setAttribute("tabindex", 0); g.setAttribute("role", "button"); g.dataset.i = i; return g;
  },
  peek(on) {                                                    // the small picture: what the camera of the video sees
    const e = $("peek"); e.hidden = !on; if (!on) return;
    const H = $("gl").clientHeight, W = $("gl").clientWidth, k = Math.min(H * .36 / state.size[1], W * .3 / state.size[0]), w = Math.round(state.size[0] * k), h = Math.round(state.size[1] * k), x = 14, y = H - h - 66;
    Object.assign(e.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" }); $("peektag").textContent = T.wayPeek + " " + way.time(way.frame).toFixed(1) + T.sec;
    S().peek(way.now(), [x, y, w, h]);
  },

  /* ---- by hand ---- */

  shift(at, name, by) { const k = way.list[at]; k[name] = way.drag.from.map((v, r) => +(v + by[r]).toFixed(3) || 0); way.keep(false); },
  nudge(i, dx, dy) { const s = S(), { right, up } = s.axes(), q = way.to(way.place(i).eye); if (!q) return; const k = 2 * s.tan * q[2] / $("gl").clientHeight; way.drag = { from: way.list[i].move }; way.shift(i, "move", V.add(right.map(v => v * dx * k), up, -dy * k)); way.drag = null; settle(); },
};

(() => {
  const svg = $("wayart");
  svg.addEventListener("pointerdown", e => {
    const p = e.target.closest("#waypts g"), aim = e.target.closest("#wayaim"), arm = e.target.closest("#wayhand g"); if (e.button || !(p || aim || arm)) return;
    e.stopPropagation(); e.preventDefault(); if (p) { p.focus({ preventScroll: true }); if (+p.dataset.i !== way.at) way.select(+p.dataset.i); else play(false); }
    const at = way.place(way.at), from = aim ? at.aim : at.eye, q = way.to(from); if (!q) return;
    const s = S(), h = $("gl").clientHeight, name = aim ? "aim" : "move"; way.drag = { x: e.clientX, y: e.clientY, name, i: way.at, from: way.list[way.at][name], far: 0, k: 2 * s.tan * q[2] / h, axes: s.axes() };
    if (arm) { const r = [...$("wayhand").children].indexOf(arm), L = 74 * way.drag.k, t = way.to(from.map((v, i) => v + (i === r ? L : 0))); if (!t) { way.drag = null; return; } Object.assign(way.drag, { r, L, u: [t[0] - q[0], t[1] - q[1]] }); }
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", e => {
    const d = way.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.far = Math.max(d.far, Math.hypot(dx, dy)); if (d.far < 4) return;
    if (d.r !== undefined) { const n = d.L * (dx * d.u[0] + dy * d.u[1]) / (d.u[0] ** 2 + d.u[1] ** 2); way.shift(d.i, d.name, [0, 1, 2].map(i => i === d.r ? n : 0)); }
    else way.shift(d.i, d.name, V.add(d.axes.right.map(v => v * dx * d.k), d.axes.up, -dy * d.k));
  });
  svg.addEventListener("lostpointercapture", () => { const d = way.drag; way.drag = null; if (d?.far >= 4) settle(); });
  svg.addEventListener("keydown", e => {
    const p = e.target.closest("#waypts g"), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!p || e.ctrlKey || e.metaKey) return; const i = +p.dataset.i;
    if (d) { if (i !== way.at) way.select(i); way.nudge(i, ...d.map(v => v * (e.shiftKey ? 20 : 4))); } else if (e.key === "Enter" || e.key === " ") way.select(i); else if (e.key === "Delete" || e.key === "Backspace") { way.at = i; way.drop(); } else return;
    e.preventDefault(); e.stopPropagation();
  });
  $("waytool").addEventListener("click", () => way.toggle()); $("wayplay").addEventListener("click", () => { if (look.own) { play(false); way.view(); } else watch(); }); $("wayend").addEventListener("click", () => way.toggle(false));
  $("wayadd").addEventListener("click", way.add); $("waydrop").addEventListener("click", way.drop); $("waycalm").addEventListener("click", way.calm);
  $("wayreset").addEventListener("click", () => { way.list = []; values[way.KEY] = []; way.at = null; way.sync(); way.keep(true); });
  $("wayzoom").addEventListener("input", e => { const k = way.list[way.at]; if (!k) return; const v = 2 ** e.target.value; k.zoom = Math.abs(v - 1) < .02 ? 1 : +v.toFixed(3); way.keep(false); }); $("wayzoom").addEventListener("change", settle);
  $("peek").addEventListener("click", () => { home(); modeOf("ascii"); });
  $("waytool").append(make("span", "", T.way)); $("waytool").title = T.wayTip; $("waytool").setAttribute("aria-label", T.wayTip); $("peek").title = T.wayBig; $("peek").setAttribute("aria-label", T.wayBig);
  for (const [id, t] of [["wayhead", T.way], ["waylead", T.wayLead], ["wayhint", T.wayHint], ["wayzoomtag", T.wayZoom], ["wayadd", T.wayAdd], ["waydrop", T.wayDrop], ["waycalm", T.wayCalm], ["wayreset", T.wayReset], ["wayend", T.wayEnd], ["wayaimtag", T.wayAim]]) $(id).textContent = t;
})();
