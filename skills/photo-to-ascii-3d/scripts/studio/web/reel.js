"use strict";
/* The motion as pictures, played where the still pictures stand: the video as characters, and in a comparison both sides
   at the same moment, as characters or as solid shapes. The pictures are drawn while it plays: a few moments from where
   one looks first, and that stretch plays again and again while it grows to the whole video; then the ones between, so it
   starts soon and gets smoother. The server keeps those with characters. */

const reel = {
  on: false, playing: false, mode: "ascii", tracks: [], what: "", at: 1, ready: [], run: 0, resting: false, once: false, first: 1, last: 1, kept: new Map(), told: "", from: 1, have: new Set(),

  /* ---- what is to be played ---- */

  asked() { const n = memo.get(memo.open); return n && n.changed && n.status !== "applied" && memo.step === null && !memo.draft && !memo.trial && !$("review").hidden ? n : null; },      // the request whose before and after are on the screen
  comparing: () => !look.on && (view !== "now" || !!reel.asked()),
  plan() {                                                      // -> [{ src: what the server is to draw, view: from where, put: which pictures of the page }]
    const n = reel.asked(), own = { own: true }, pics = name => () => document.querySelectorAll(`#panes img[data-pic=${name}]`);
    if (look.on) return [{ src: memo.of(), view: viewNow(), put: () => [$("ascii")] }];
    if (n) { const v = n.view.own ? own : n.view; return [{ src: { values: {} }, view: v, put: () => [$("was")] }, { src: { draft: n.id }, view: v, key: memo.key(n), put: () => [$("is")] }]; }
    return [...(view === "side" || view === "wipe" ? [{ src: versus ? { version: versus } : { values: {} }, view: own, put: pics("saved") }] : []), { src: { values: changed() }, view: own, put: pics("now") }];
  },
  prepare() {
    const n = reel.asked(), solid = reel.mode === "solid" && !look.on; clearTimeout(later); sharpen = false;
    reel.what = look.on ? "free" : n ? "r" + memo.key(n) : "panes";
    reel.tracks = reel.plan().map(t => {
      const key = JSON.stringify([solid, t.src, t.view, t.key, t.src.version ? "" : [state.revision, look.saves]]), had = reel.kept.get(key); reel.kept.delete(key);
      const k = had || { solid, frames: new Map(), sharp: new Map(), space: null }; reel.kept.set(key, k); return Object.assign(k, { src: t.src, view: t.view, put: t.put });
    });
    for (const [key, t] of reel.kept) { if (reel.kept.size <= 6) break; if (!reel.tracks.includes(t)) { reel.kept.delete(key); for (const i of [...t.frames.values(), ...t.sharp.values()]) URL.revokeObjectURL(i.src); t.space?.gl.getExtension("WEBGL_lose_context")?.loseContext(); } }
    reel.on = true; reel.count(); if (look.on) { $("sharp").hidden = true; look.turn++; clearTimeout(look.soon); coming(false); }
  },
  count() { reel.ready = [...reel.tracks[0].frames.keys()].filter(f => reel.tracks.every(t => t.frames.has(f))).sort((a, b) => a - b); reel.have = new Set(reel.ready); },      // only moments that every side has

  /* ---- getting the pictures ---- */

  async picture(blob) { const i = new Image(); i.src = URL.createObjectURL(blob); await i.decode().catch(() => {}); return i; },
  get(t, f, fine, ahead) {                                      // each is asked for once, also when two want it at the same time
    const key = f + (fine ? "f" : ""); t.asked ??= new Map(); if (!t.asked.has(key)) t.asked.set(key, reel.fetch(t, f, fine, ahead).finally(() => t.asked.delete(key))); return t.asked.get(key);
  },
  async fetch(t, f, fine, ahead) {
    const at = fine ? t.sharp : t.frames; if (at.has(f)) return; const end = t.src.values && f > state.frames ? state.frames : f;      // the scene as it is ends there: it stands still while the longer one goes on
    if (end !== f) { await reel.get(t, end, fine, ahead); if (at.has(end)) at.set(f, at.get(end)); return; }
    const blob = t.solid ? await reel.solid(t, f) : await api("/api/motion", { ...t.src, view: t.view, frame: f, fine, ahead }); if (blob) at.set(f, await reel.picture(blob));
  },
  async solid(t, f) {                                           // drawn here, on a canvas of its own. Often both sides have the same shapes: then the first one's are asked about, and used
    const one = reel.tracks[0], twin = t !== one && !t.apart && one.seen?.f === f && one.space.head.shapes === one.seen.shapes; let s = twin ? one.space : t.space ??= new Space(document.createElement("canvas")); if (!s.ready) throw Object.assign(new Error(), { code: "no-gl" });
    const got = await (await api("/api/motion", { ...t.src, solid: true, frame: f, shapes: s.head?.shapes ?? null, twin })).arrayBuffer(), n = new DataView(got).getUint32(0, true);
    if (twin && JSON.parse(new TextDecoder().decode(new Uint8Array(got, 4, n))).full) { t.apart = true; s = t.space ??= new Space(document.createElement("canvas")); }
    await s.load(got); const { shapes, looks, edit, camera } = s.head, look = JSON.stringify([shapes, looks, edit || [], camera, t.view]); t.seen = { f, shapes, look };
    if (s === one.space && t !== one && look === one.seen.look && one.blob) return one.blob;
    const v = t.view, c = v.own ? way.moved(s.head.camera, way.edit(s.head.edit || [], way.time(f))) : { ...v, shift: [0, 0] }, size = v.own ? camera.size || state.size : [v.cols * state.cell[0], v.rows * state.cell[1]], k = Math.min(1, 1100 / Math.max(...size)), [w, h] = size.map(x => Math.round(x * k));
    if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; } s.size2 = () => [w, h, 1];
    Object.assign(s, { eye: c.eye, tan: c.tan, shift: c.shift, frame: null, through: false, dist: c.dist || 5, fixed: { ahead: V.turn(c.quat, [0, 0, -1]), right: V.turn(c.quat, [1, 0, 0]), up: V.turn(c.quat, [0, 1, 0]) } });
    s.render([]); return t.blob = await new Promise(ok => s.canvas.toBlob(ok, "image/jpeg", .88));
  },
  alike() {                                                     // in 3D two versions can look the same though their characters do not
    const [a, b] = reel.tracks.map(t => t.seen); return !!a && !!b && a.f === b.f && a.look === b.look;
  },
  step: () => Math.max(1, Math.round(state.fps / 8)) * 4,       // frames between the moments of the first round
  order() {                                                     // coarse all over, then what lies between; each round starts where one looks
    const end = reel.step() / 4, out = [], seen = new Set();
    for (const step of [end * 4, end * 2, end]) { const all = []; for (let f = reel.first; f <= reel.last; f += step) all.push(f); const i = Math.max(0, all.findIndex(f => f >= reel.at)); for (const f of [...all.slice(i), ...all.slice(0, i)]) if (!seen.has(f)) { seen.add(f); out.push(f); } if (step === end * 4) out.coarse = out.length; }
    return out;
  },
  async fill(run) {
    const all = reel.order(), coarse = all.slice(0, all.coarse), lead = reel.once ? coarse : coarse.slice(0, 16), count = l => l.filter(f => reel.have.has(f)).length; let warm = false;
    const tell = () => {
      if (!warm && count(lead) === lead.length) { warm = true; reel.from = all[0]; if (!reel.have.has(reel.slot(reel.at)) || lead.fresh) reel.at = reel.from; reel.roll(run); }
      const n = count(coarse), m = count(all); work("reel", m === all.length ? "" : !warm ? T.reelFirst(count(lead), lead.length) : n < coarse.length ? T.reelPart(n, coarse.length) : T.reelMore(m, all.length));
    };
    lead.fresh = count(lead) < lead.length; tell();
    const left = all.filter(f => !reel.have.has(f)).flatMap(f => reel.tracks.map(t => [f, t]));
    const lane = async () => {
      while (left.length) {
        const [f, t] = left.shift();
        for (let n = 0; !t.frames.has(f); n++) { try { await reel.get(t, f, false, true); } catch (e) { if (run !== reel.run) return; if (e.code !== "interrupted" || n > 20) { note("draw", e.code === "no-gl" ? T.noGL : say(e)); return reel.pause(); } await new Promise(r => setTimeout(r, 400)); } if (run !== reel.run) return; }
        if (!reel.tracks.every(t => t.frames.has(f))) continue;
        reel.count(); if (!warm) reel.show(f);                  // until there is enough to play, each picture as it comes
        if (reel.tracks[0].solid && reel.tracks.length > 1 && reel.told !== reel.what + versus && reel.alike()) { reel.told = reel.what + versus; hint(T.reelAlike, 9000); }
        tell();
      }
    };
    await Promise.all(Array.from({ length: reel.tracks[0].solid ? 1 : 3 }, lane));      // the studio turns one picture into characters while Blender draws the next. Solid ones are drawn here, one after the other
  },

  /* ---- playing ---- */

  /* decoding: both sides must change in the same paint, or one shows the moment before the other */
  show(f) { reel.at = f; for (const t of reel.tracks) { const i = t.sharp.get(f) || t.frames.get(f); if (i) for (const e of t.put()) { e.decoding = "sync"; if (e.src !== i.src) e.src = i.src; e.classList.remove("late"); } } if (reel.what[0] === "r") { $("wastag").textContent = `${T.wasTag} ${seconds(Math.min(f, state.frames))}`; $("istag").textContent = `${T.isTag} ${seconds(f)}`; } if (look.on) { $("ascii").classList.add("on"); place(); } clock(f); },
  slot: f => reel.first + Math.floor((f - reel.first) / reel.step()) * reel.step(),
  roll(run) {                                                   // in real time, with the moments there are
    let from = reel.at >= reel.last || reel.once ? reel.first : reel.at, t0 = performance.now(), seen = 0;
    const tick = now => {
      if (run !== reel.run) return; let f = from + (now - t0) / 1000 * state.fps;
      if (f > reel.last + 1) { if (reel.once) { reel.show(reel.ready.at(-1)); return reel.pause(); } f = from = reel.first; t0 = now; }
      if (!reel.have.has(reel.slot(Math.min(f, reel.last)))) { f = from = reel.from; t0 = now; }      // not drawn yet: again from the start of what is there
      const at = reel.ready.findLast(x => x <= f) ?? reel.ready[0]; if (at && at !== seen) reel.show(seen = at); else { clock(Math.min(reel.last, Math.floor(f))); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  },
  sign() { $("play").innerHTML = icon(reel.playing ? "M7 4.500v11M13 4.500v11" : "M6.500 4v12l9-6Z"); $("play").setAttribute("aria-label", reel.playing ? T.pause : T.play); },
  start(first = 1, last = total(), once = false, from = first) {
    const at = reel.on ? reel.at : look.on ? look.when : reel.asked()?.frame ?? frame; if (look.on && !S()?.head) return;
    reel.prepare(); Object.assign(reel, { playing: true, first, last, once, at: once ? from : Math.min(last, at) }); reel.sign(); note("draw", ""); reel.fill(++reel.run);
  },
  pause() { reel.playing = false; reel.run++; work("reel", ""); reel.sign(); reel.rest(); },
  toggle() { reel.playing ? reel.pause() : reel.start(); },
  async rest() {                                                // it stands still: this very moment, and sharp
    const run = ++reel.run, f = reel.at = Math.min(total(), Math.max(1, Math.round(reel.at))); clock(f); reel.resting = true;
    try { for (const fine of [false, true]) { if (fine && reel.tracks[0].solid) break; if (!fine && reel.tracks.every(t => t.sharp.has(f))) continue; for (const t of reel.tracks) { await reel.get(t, f, fine); if (run !== reel.run) return; } reel.show(f); } }
    catch (e) { if (run !== reel.run) return; if (e.code === "interrupted") return void setTimeout(() => run === reel.run && reel.on && reel.rest(), 400); note("draw", e.code === "no-gl" ? T.noGL : say(e)); }
    finally { if (run === reel.run) { reel.resting = false; reel.count(); } }
  },
  seek(f) { if (reel.playing) { reel.playing = false; reel.sign(); work("reel", ""); } reel.run++; reel.at = f; const near = reel.ready.reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a, reel.ready[0]); if (near) reel.show(near); reel.at = f; clock(f); clearTimeout(reel.soon); reel.soon = setTimeout(() => reel.on && !reel.playing && reel.rest(), 160); },
  still(f) { reel.prepare(); reel.at = f; reel.first = 1; reel.last = total(); work("reel", T.drawing1); reel.rest().then(() => work("reel", "")); },      // the comparison in 3D, before anyone presses play

  end() {                                                       // back to the sharp stills
    if (!reel.on) return; const was = reel.what; Object.assign(reel, { on: false, playing: false, resting: false }); reel.run++; clearTimeout(reel.soon); work("reel", ""); reel.sign();
    if (was === "free") { look.when = reel.at; clock(look.when); if (look.on) fetchSpace().then(() => ascii(0)); return; }
    for (const name of ["now", "saved"]) for (const i of document.querySelectorAll(`#panes img[data-pic=${name}]`)) if (url[name]) i.src = url[name];
    if (was[0] === "r") return void memo.compare();
    const old = frame; moment(reel.at); if (old !== frame) late("now", T.drawing1); draw(); if (view !== "now") reference();
  },
  sync() {                                                      // after the comparison changed: in 3D its pictures come from here
    if (!reel.comparing()) { if (reel.mode !== "ascii") { reel.mode = "ascii"; bar(); } return; }
    if (reel.mode === "solid" && !reel.on) reel.still(reel.asked()?.frame ?? frame);
  },
  turn(v) {                                                     // characters or solid, in a comparison
    if (v === reel.mode) return; const going = reel.playing, on = reel.on; reel.run++; reel.playing = false; work("reel", ""); clearTimeout(reel.soon); reel.mode = v; bar();
    if (going) return reel.start(reel.first, reel.last, reel.once, reel.at); if (!on) return reel.sync();
    v === "ascii" && (reel.asked()?.frame ?? frame) === reel.at ? reel.end() : (reel.sign(), reel.still(reel.at));      // the same moment, in the other look
  },
};
