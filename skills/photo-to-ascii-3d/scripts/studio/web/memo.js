"use strict";
/* Requests about a part of the scene. Pick an area with a box, say what should change, send it: any number of them.
   The agent works on a copy for each one, so the list shows how far each is, and any of them can be applied, or not.
   Uses app.js, look.js and space.js. */

const memo = {
  draft: null, items: [], listening: false, open: null, checked: new Set(), trial: null, diff: false, step: null, busy: "", pics: new Map(), info: {}, at: "values", told1: false,

  of: () => memo.trial ? { values: {}, draft: memo.trial } : { values: changed() },     // what the server should draw
  get: id => memo.items.find(n => n.id === id),
  live: () => memo.items.filter(n => ["sent", "read", "working", "replied"].includes(n.status)),

  /* ---- the box ---- */

  stretch(from, e) {                                            // while drawing, in pixels of the view
    const r = $("gl").getBoundingClientRect(), [x, y, w, h] = rect(), clip = (v, a, b) => Math.min(b, Math.max(a, v));
    const xs = [from.x, e.clientX].map(v => clip(v - r.left, x, x + w)).sort((a, b) => a - b), ys = [from.y, e.clientY].map(v => clip(v - r.top, y, y + h)).sort((a, b) => a - b);
    memo.line = [xs[0], ys[0], xs[1], ys[1]];
    Object.assign($("frame").style, { transform: `translate(${xs[0]}px, ${ys[0]}px)`, width: xs[1] - xs[0] + "px", height: ys[1] - ys[0] + "px" }); $("frame").hidden = false;
  },
  release() {
    const [x0, y0, x1, y1] = memo.line || [0, 0, 0, 0]; memo.line = null;
    if (x1 - x0 < 6 || y1 - y0 < 6 ) { boxed(); return; }
    const s = S(), [x, y, w, h] = rect(), { found, seen, area, empty } = s.within(x0, y0, x1, y1), by = new Map();
    for (const [i, [here, all]] of found) {
      const g = s.head.members[i]; if (!by.has(g)) by.set(g, { g, objects: [], px: 0, on: false });
      const p = by.get(g); p.px += here; if (here >= all * .6) p.objects.push(i); (p.all ??= []).push(i);
    }
    const parts = [...by.values()].sort((a, b) => b.px - a.px).filter(p => p.objects.length || p.px > area * .02).slice(0, 12);
    for (const p of parts) { p.on = p.objects.length > 0 && (p.px > seen.get(p.g) * .3 || p.objects.some(i => found.get(i)[0] > area * .05)); if (!p.objects.length) p.objects = p.all; }     // a part that stands mostly inside, or a single thing that fills a good piece of the box
    if (parts.length && !parts.some(p => p.on) && empty < .5) parts[0].on = true;
    memo.start({ box: [(x0 - x) / w, (y0 - y) / h, (x1 - x) / w, (y1 - y) / h].map(v => Math.min(1, Math.max(0, v))), parts, empty });
  },
  start(d) {
    S().selected = null; marks();
    memo.draft = { ...d, frame: look.when, view: posed(), key: pose() }; outline(); memo.close(true); memo.side("wishes"); memo.show(); $("memotext").focus({ preventScroll: innerWidth > 820 });
  },
  part() {                                                      // a comment on the part that was clicked, without a box
    const g = S().selected; if (g === null || memo.trial) return;
    memo.start({ box: null, empty: 0, parts: [{ g, on: true, objects: S().head.members.flatMap((m, i) => m === g ? [i] : []) }] });
  },
  drop() { if (memo.draft) { memo.draft = null; note("memo", ""); outline(); memo.show(); } },

  /* ---- the side panel ---- */

  sides(dirty = $("diff").hidden ? 0 : 1) {
    const ready = memo.live().filter(n => n.status === "replied").length, all = memo.live().length;
    if (!$("sides").firstChild) for (const v of ["values", "wishes", "found"]) { const b = make("button"); b.type = "button"; b.dataset.side = v; b.setAttribute("role", "radio"); b.addEventListener("click", () => memo.side(v)); $("sides").append(b); }
    for (const b of $("sides").children) {
      const v = b.dataset.side, n = v === "wishes" ? all : 0, on = v === memo.at;
      b.replaceChildren(T.sides[v], ...(n ? [make("b", ready ? "ready" : "", String(n))] : v === "values" && dirty || v === "found" && found.news ? [make("b", "dot" + (v === "found" ? " ready" : ""))] : []));
      b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1;
    }
    $("values").hidden = memo.at !== "values"; $("wishes").hidden = memo.at !== "wishes"; $("found").hidden = memo.at !== "found"; $("sides").lastChild.hidden = !found.data?.last && !found.data?.busy;
  },
  side(v) { memo.at = v; if (v === "found") found.read(); memo.sides(); },
  title() { const n = memo.live().filter(x => x.status === "replied").length; document.title = (n ? `(${n}) ` : "") + state.title + " – Studio"; },

  show() {                                                      // the form for a new request
    const d = memo.draft;
    $("memo").hidden = !(d && look.on); if (look.on && S()?.head) marks();
    if (d) {
      $("memolead").hidden = !d.box; $("memolead").textContent = d.parts.length ? T.memoLead : T.memoEmpty;
      $("memoparts").hidden = !d.parts.length;
      $("memoparts").replaceChildren(...d.parts.map(p => {
        const g = S().head.groups[p.g], li = make("li"), l = make("label"), c = make("input");
        c.type = "checkbox"; c.checked = p.on; c.addEventListener("change", () => { p.on = c.checked; outline(); });
        l.append(c, make("span", "", g.label), make("small", "", T.share(p.objects.length, g.count))); li.append(l); return li;
      }));
      $("memosend").textContent = memo.busy === "send" ? T.sending : T.send; $("memosend").disabled = !!memo.busy || !$("memotext").value.trim();
    }
    memo.list();
  },

  list() {
    const live = memo.live(), done = memo.items.filter(n => !live.includes(n)).reverse(), waiting = live.some(n => n.status !== "replied"), working = live.some(n => n.status === "working" || n.status === "read");
    const deaf = waiting && !working && !memo.listening;
    $("wishhint").hidden = !!memo.draft && !live.length; $("wishhint").classList.toggle("bad", deaf);
    $("wishhint").textContent = deaf ? T.deaf : memo.fresh ? T.hintSent : live.length ? "" : T.hintNone; if (!$("wishhint").textContent) $("wishhint").hidden = true;
    $("wishlist").replaceChildren(...live.map(memo.row));
    $("wishdone").hidden = !done.length; $("wishdone").firstElementChild.textContent = T.doneHead(done.length); $("wishdone").lastElementChild.replaceChildren(...done.map(memo.row));
    const can = live.filter(n => n.apply), on = can.filter(n => memo.checked.has(n.id));
    $("wishbar").hidden = can.length < 2 && !on.length || !!memo.draft;
    $("wishall").textContent = on.length === can.length && can.length ? T.pickNone : T.pickAll; $("wishapply").disabled = !on.length || !!memo.busy;
    $("wishapply").textContent = memo.busy === "applied" ? T.applying : on.length ? T.keepAll(on.length) : T.keepNone;
    memo.sides(); if (state) memo.title(); memo.compare();
  },

  row(n) {
    const li = make("li", "wish " + n.status + (memo.open === n.id ? " open" : "")), top = make("div", "wishtop"), head = make("button", "wishhead"), live = memo.live().includes(n);
    head.type = "button"; head.setAttribute("aria-expanded", memo.open === n.id); head.dataset.id = n.id;
    head.append(make("i", "", String(n.id)), make("span", "", n.text), make("em", "", T.status[n.status === "replied" && !n.changed ? "answered" : n.status]));
    head.addEventListener("click", () => memo.pick(memo.open === n.id ? null : n.id));
    if (n.apply && live) { const c = make("input"); c.type = "checkbox"; c.checked = memo.checked.has(n.id); c.setAttribute("aria-label", T.pickOne(n.id)); c.addEventListener("change", () => { c.checked ? memo.checked.add(n.id) : memo.checked.delete(n.id); memo.list(); }); top.append(c); }
    top.append(head); li.append(top);
    const last = n.steps.at(-1); if (n.status === "working" && last && memo.open !== n.id) li.append(make("p", "wishnow", last.text));
    if (memo.open === n.id) li.append(memo.body(n));
    return li;
  },

  body(n) {                                                     // one opened request: how it went, the answer, what to do with it
    const el = make("div", "wishbody"), acts = make("div", "acts"), add = (text, act, go) => { const b = make("button", go ? "go" : "", text); b.type = "button"; b.disabled = !!memo.busy; b.addEventListener("click", act); acts.append(b); return b; };
    if (n.again && ["sent", "read", "working"].includes(n.status)) el.append(make("p", "again", T.again));
    if (n.reply) el.append(make("p", "reply", n.reply));
    const i = memo.info[memo.key(n)], pc = v => (v * 100).toFixed(v < .1 ? 1 : 0);
    if (n.changed && i && i.outside !== null) el.append(make("p", "", i.picked || n.box ? i.outside < .0005 ? T.outsideNone : T.outside(pc(i.outside)) : T.whole(pc(i.inside))));
    if (n.apply) add(memo.busy === "applied" ? T.applying : T.keep, () => memo.judge([n.id], "applied"), true);
    if (n.status === "replied") n.changed ? add(T.decline, () => memo.judge([n.id], "declined")) : add(T.okay, () => memo.judge([n.id], "closed"), true);
    if (n.undo) add(T.takeOut, () => memo.judge([n.id], "undone"));
    if (n.apply) {
      if (i && i.outside !== null && memo.trial !== n.id) add(memo.diff ? T.diffOff : T.diffOn, () => { memo.diff = !memo.diff; memo.step = null; memo.list(); });
      if (state.live) add(memo.trial === n.id ? T.compare : T.walk, () => memo.trial === n.id ? memo.leave() : memo.walk(n));
    }
    if (["sent", "read", "working"].includes(n.status)) add(T.withdraw, () => memo.judge([n.id], "withdrawn"));
    if (acts.firstChild) el.append(acts);
    if (n.steps.length) {
      const ol = make("ol", "steps"); el.append(make("h3", "", T.steps), ol);
      n.steps.forEach((s, k) => {
        const li = make("li", s.old ? "old" : ""), words = make("span", "", s.text); li.append(make("time", "", new Date(s.at * 1000).toTimeString().slice(0, 5)), words);
        if (s.picture) {
          const b = make("button"), img = make("img"); b.type = "button"; b.setAttribute("aria-label", s.text); b.setAttribute("aria-pressed", memo.step === k); img.alt = "";
          memo.pic(n, "step", k + 1).then(u => { if (u) img.src = u; }); b.append(img); b.addEventListener("click", () => { memo.leave(); memo.step = memo.step === k ? null : k; memo.list(); }); li.append(b);
        }
        ol.append(li);
      });
    }
    return el;
  },

  /* ---- what the user does ---- */

  async send() {
    const d = memo.draft, text = $("memotext").value.trim(); if (!d || !text || memo.busy) return;
    memo.busy = "send"; memo.show();
    try {
      const s = await api("/api/note", { text, values: changed(), frame: d.frame, view: d.view, box: d.box, picks: d.parts.filter(p => p.on).flatMap(p => p.objects) });
      $("memotext").value = ""; memo.draft = null; memo.fresh = true; note("memo", ""); pickTool("orbit"); memo.busy = ""; memo.told(s.notes, s.listening); outline();
    } catch (e) { note("memo", say(e)); }
    memo.busy = ""; memo.show();
  },
  async judge(ids, verdict) {
    if (memo.busy) return;
    memo.busy = verdict; memo.list();
    try {
      const s = await api("/api/verdict", { ids, verdict }), bad = s.overlaps, went = ids.length - bad.length;
      memo.busy = ""; ids.forEach(i => memo.checked.delete(i)); memo.fresh = false;
      if (ids.includes(memo.trial)) memo.leave(false); if (ids.includes(memo.open)) memo.close(true);
      memo.told(s.notes, s.listening); if (s.revision !== state.revision) load(s);
      $("after").textContent = [verdict === "applied" && went ? T.kept(went) : "", bad.length ? T.overlaps(bad.join(", ")) : "", verdict === "undone" ? T.tookOut : verdict === "declined" ? T.declined : ""].filter(Boolean).join(" "); note("memo", "");
      if (look.on) { look.sceneKey = null; fetchSpace().then(() => ascii(0)); }
    } catch (e) { note("memo", say(e)); setTimeout(() => note("memo", ""), 8000); }
    memo.busy = ""; memo.show();
  },
  told(items, listening) {                                      // from every look at the server's state
    if (JSON.stringify([items, listening]) === JSON.stringify([memo.items, memo.listening])) return;
    const news = items.filter(n => n.status === "replied" && memo.get(n.id) && memo.get(n.id).status !== "replied"), first = !memo.told1;
    memo.items = items; memo.listening = listening; memo.told1 = true;
    if (memo.trial && !memo.get(memo.trial)?.apply) memo.leave();
    if (memo.open && !memo.get(memo.open)) memo.close(true);
    for (const i of [...memo.checked]) if (!memo.get(i)?.apply) memo.checked.delete(i);
    if (items.every(n => n.status !== "sent" || memo.items.length > 1 && listening)) memo.fresh = memo.fresh && items.some(n => n.status === "sent");
    if (first && memo.live().length) memo.at = "wishes";
    if (news.length === 1 && memo.live().length === 1 && !memo.draft && memo.open === null) { memo.at = "wishes"; return memo.pick(news[0].id); }     // the only one: show it right away
    if (news.some(n => n.id === memo.open)) return memo.pick(memo.open);
    memo.list();
  },

  /* ---- before and after, from where the request was made ---- */

  key: n => `${n.id}|${n.replied || ""}|${n.again || ""}`,
  async pic(n, kind, step) {                                    // object urls, kept
    const key = `${kind === "step" ? n.id : memo.key(n)}|${kind}|${step || ""}`;
    if (!memo.pics.has(key)) memo.pics.set(key, api("/api/note-picture", { id: n.id, kind, step }).then(b => URL.createObjectURL(b)).catch(() => { memo.pics.delete(key); return ""; }));
    return memo.pics.get(key);
  },
  pick(id) {
    memo.open = id; memo.step = null; memo.diff = false; memo.zoom(1); memo.failed = ""; if (memo.trial) memo.leave();
    const n = memo.get(id);
    if (n && n.changed && !memo.info[memo.key(n)]) api("/api/review", { id }).then(i => { memo.info[memo.key(n)] = i; }).catch(e => { memo.failed = say(e); }).finally(() => memo.list());
    memo.list();
  },
  close(quiet) { if (memo.open === null) return; memo.open = memo.step = null; memo.diff = false; if (!quiet) memo.list(); },
  async compare() {
    const n = memo.get(memo.open), ready = n && n.changed, k = n ? memo.step ?? (ready ? null : n.steps.findLastIndex(s => s.picture && !s.old)) : null, step = n && k !== null && k >= 0 ? n.steps[k] : null;
    const on = !!n && !memo.trial && !memo.draft && !!(step?.picture || ready && n.status !== "applied"), mine = memo.shown = {};
    $("review").hidden = !on; $("dock").hidden = look.on || on; if (!on) return;
    $("wastag").textContent = `${T.wasTag} (${T.zoomHint})`; $("istag").textContent = step ? memo.step === null ? `${T.soFar}: ${step.text}` : step.text : memo.diff ? T.diffTag : T.isTag;
    const known = step || memo.info[memo.key(n)], put = async (img, url) => { const u = await url; if (mine === memo.shown && u && img.src !== u) img.src = u; return u; };
    $("wait").hidden = !!known; $("wait").textContent = memo.failed || T.reviewing; if (!known) $("is").removeAttribute("src");
    put($("was"), memo.pic(n, "before")); if (known) put($("is"), step ? memo.pic(n, "step", k + 1) : memo.pic(n, memo.diff ? "changed" : "after"));
  },

  zoom(k, x = .5, y = .5, dx = 0, dy = 0) {                     // both pictures together; x, y: the point that stays, as a share of one of them
    const z = memo.z || { k: 1, x: 0, y: 0 }, to = Math.min(8, Math.max(1, k)), m = (to - 1) / 2, f = to / z.k, fit = v => Math.min(m, Math.max(-m, v));
    memo.z = { k: to, x: fit((z.x - (x - .5)) * f + (x - .5) + dx), y: fit((z.y - (y - .5)) * f + (y - .5) + dy) };
    for (const i of ["was", "is"]) $(i).style.transform = to === 1 ? "" : `translate(${memo.z.x * 100}%, ${memo.z.y * 100}%) scale(${to})`;
    $("review").classList.toggle("near", to > 1);
  },

  /* ---- walking round in a draft ---- */

  async walk(n) {
    memo.trial = n.id; $("trial").hidden = false; $("trialtext").textContent = T.trial(n.id); memo.list();
    if (!look.on) await tab(true, true); else await fetchSpace();
    if (memo.trial !== n.id) return;
    look.when = Math.min(n.frame, state.frames); clock(look.when); await fetchSpace(); if (memo.trial !== n.id || !S()?.head) return;
    stand(n.view); show3d(); ascii(0);
  },
  leave(again = true) {
    if (!memo.trial) return;
    memo.trial = null; $("trial").hidden = true; if (again) memo.list(); if (look.on) fetchSpace().then(() => ascii(0));
  },
};

/* the camera of a comment, enough to stand there again */
const pose = () => JSON.stringify([look.own, look.when, S().eye, S().yaw, S().pitch, S().tan, $("gl").clientWidth, $("gl").clientHeight]);
function posed() {
  const s = S(), names = s.head.groups.map(g => g.label);
  return { ...viewNow(), eye: s.eye, quat: s.quat(), tan: s.tan, shift: s.shift || [0, 0], dist: s.dist, hidden: [...s.hidden].map(g => names[g]), through: s.through };
}
function stand(v) {
  const s = S(), names = s.head.groups.map(g => g.label); gliding++;
  s.hidden = new Set((v.hidden || []).map(n => names.indexOf(n)).filter(g => g >= 0)); s.through = v.through !== false; $("walls").setAttribute("aria-pressed", s.through);
  if (v.own) ownCamera(); else { look.own = false; s.aim(v.eye, V.turn(v.quat, [0, 0, -1]), v.dist || 5); s.tan = v.tan; }
  s.flags(); marks();
}
function unpick() { if (S()) S().chosen = null; if (memo.draft) { memo.draft = null; memo.show(); } }
function boxed() {                                              // the box stays only while the camera stands where it was drawn
  const d = memo.draft, on = !!d?.box && d.key === pose(); if (memo.line) return;
  $("frame").hidden = !on; if (!on) return;
  const [x, y, w, h] = rect(), b = d.box;
  Object.assign($("frame").style, { transform: `translate(${x + b[0] * w}px, ${y + b[1] * h}px)`, width: (b[2] - b[0]) * w + "px", height: (b[3] - b[1]) * h + "px" });
}
function outline() {
  if (!S()) return;
  S().chosen = memo.draft ? new Set(memo.draft.parts.filter(p => p.on).flatMap(p => p.objects)) : null;
  $("space").classList.toggle("picking", !!memo.draft); paint();
}

for (const [id, act] of [["memosend", () => memo.send()], ["memodrop", () => memo.drop()], ["pickmend", () => memo.part()], ["trialend", () => memo.leave()], ["reviewend", () => memo.close()],
  ["wishall", () => { const can = memo.live().filter(n => n.apply), all = can.every(n => memo.checked.has(n.id)); memo.checked = new Set(all ? [] : can.map(n => n.id)); memo.list(); }], ["wishapply", () => memo.judge(memo.live().filter(n => n.apply && memo.checked.has(n.id)).map(n => n.id), "applied")],
  ["mend", async () => { memo.close(true); await tab(true); if (!S()?.head) return; home(); modeOf("ascii"); pickTool("box"); }]]) $(id).addEventListener("click", act);
$("memohead").textContent = T.memoHead; $("memodrop").textContent = T.drop; $("trialend").textContent = T.trialEnd; $("pickmend").textContent = T.mendHere;
(() => {                                                        // wheel and drag on before and after
  const r = $("review"), at = e => { const f = (e.target.closest("figure") || $("is").parentNode).getBoundingClientRect(); return [f, (e.clientX - f.left) / f.width, (e.clientY - f.top) / f.height]; }; let held = null;
  r.addEventListener("wheel", e => { e.preventDefault(); const [, x, y] = at(e); memo.zoom((memo.z?.k || 1) * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .003), x, y); }, { passive: false });
  r.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; held = e; r.setPointerCapture(e.pointerId); });
  r.addEventListener("pointermove", e => { if (!held) return; const [f] = [$("is").parentNode.getBoundingClientRect()]; memo.zoom(memo.z?.k || 1, .5, .5, (e.clientX - held.clientX) / f.width, (e.clientY - held.clientY) / f.height); held = e; });
  r.addEventListener("lostpointercapture", () => { held = null; }); r.addEventListener("dblclick", () => memo.zoom(1));
})();
$("reviewend").title = T.closeReview; $("reviewend").setAttribute("aria-label", T.closeReview);
$("memotext").placeholder = T.memoAsk; $("memotext").setAttribute("aria-label", T.memoAsk);
$("memotext").addEventListener("input", () => { $("memosend").disabled = !!memo.busy || !$("memotext").value.trim(); });
$("memotext").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") memo.send(); else if (e.key === "Escape") { e.stopPropagation(); $("space").focus({ preventScroll: true }); } });
