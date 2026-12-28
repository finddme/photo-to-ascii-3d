"use strict";
/* Requests about a part of the scene. Pick an area with a box, say what should change, send it: any number of them.
   The agent works on a copy for each one, so the list shows how far each is, and any of them can be applied, or not.
   Uses app.js, look.js and space.js. */

const memo = {
  draft: null, items: [], listening: false, open: null, checked: new Set(), trial: null, diff: false, step: null, busy: "", pics: new Map(), info: {}, at: "wishes", loose: "", told1: false, all: [], trash: null, drawing: false, asking: false, picking: false, bad: new Set(), last: new Map(), warming: false, touched: 0,

  of: () => memo.trial ? { values: {}, draft: memo.trial } : { values: { ...changed(), ...(way.guest ? { "@camera": way.guest } : {}) } },     // what the server should draw
  get: id => memo.items.find(n => n.id === id),
  aim: () => !memo.draft && !memo.trial && look.on && S()?.head ? S().selected : null,      // the object that is selected: a message is about it
  about: g => ({ g, on: true, objects: S().head.members.flatMap((m, i) => m === g ? [i] : []) }),
  live: () => memo.items.filter(n => ["sent", "read", "working"].includes(n.status) || n.status === "replied" && n.changed),

  /* ---- the box ---- */

  stretch(from, e) {                                            // while drawing, in pixels of the view
    const r = $("gl").getBoundingClientRect(), [x, y, w, h] = rect(), clip = (v, a, b) => Math.min(b, Math.max(a, v));
    const xs = [from.x, e.clientX].map(v => clip(v - r.left, x, x + w)).sort((a, b) => a - b), ys = [from.y, e.clientY].map(v => clip(v - r.top, y, y + h)).sort((a, b) => a - b);
    memo.line = [xs[0], ys[0], xs[1], ys[1]];
    Object.assign($("frame").style, { transform: `translate(${xs[0]}px, ${ys[0]}px)`, width: xs[1] - xs[0] + "px", height: ys[1] - ys[0] + "px" }); $("frame").hidden = false;
  },
  release() {
    const [x0, y0, x1, y1] = memo.line || [0, 0, 0, 0]; memo.line = null;
    if (x1 - x0 < 6 || y1 - y0 < 6 ) { boxed(); hint(look.own ? T.boxMiss : T.boxHint); return; }
    const s = S(), [x, y, w, h] = rect(), { found, seen, area, empty } = s.within(x0, y0, x1, y1), by = new Map();
    for (const [i, [here, all]] of found) {
      const g = s.head.members[i]; if (!by.has(g)) by.set(g, { g, objects: [], px: 0, on: false });
      const p = by.get(g); p.px += here; if (here >= all * .6) p.objects.push(i); (p.all ??= []).push(i);
    }
    const parts = [...by.values()].sort((a, b) => b.px - a.px).filter(p => p.objects.length || p.px > area * .02).slice(0, 12);
    for (const p of parts) { p.on = p.objects.length > 0 && (p.px > seen.get(p.g) * .3 || p.objects.some(i => found.get(i)[0] > area * .05)); if (!p.objects.length) p.objects = p.all; }     // a part that stands mostly inside, or a single thing that fills a good piece of the box
    if (parts.length && !parts.some(p => p.on) && empty < .5) parts[0].on = true;
    pickTool("orbit"); memo.start({ box: [(x0 - x) / w, (y0 - y) / h, (x1 - x) / w, (y1 - y) / h].map(v => Math.min(1, Math.max(0, v))), parts, empty });
  },
  start(d) {
    S().selected = null; memo.pickMode(false); marks();
    memo.draft = { ...d, frame: look.when, view: posed(), key: pose() }; outline(); memo.close(true); memo.side("wishes"); memo.show(); $("memotext").focus({ preventScroll: innerWidth > 820 });
  },
  part() {                                                      // a comment on the part that was clicked, without a box
    const g = S().selected; if (g === null || memo.trial) return;
    memo.start({ box: null, empty: 0, parts: [memo.about(g)] });
  },
  add(g) {                                                       // a click while writing: that part belongs to the request too
    const d = memo.draft, p = d.parts.find(p => p.g === g); if (p) p.on = !p.on; else d.parts.unshift(memo.about(g));
    outline(); memo.side("wishes"); memo.show(); $("memoparts").children[d.parts.findIndex(p => p.g === g)]?.scrollIntoView({ block: "nearest" });
  },
  remap(before) {                                                // the scene was built again while a request is being written
    S().chosen = null; const d = memo.draft; if (!d || !before) return; const names = S().head.groups.map(g => g.label), of = (h, g) => h.members.flatMap((m, i) => m === g ? [i] : []);
    d.parts = d.parts.flatMap(p => { const g = names.indexOf(before.groups[p.g].label); if (g < 0) return []; const was = of(before, p.g), now = of(S().head, g); return [{ ...p, g, objects: was.length === now.length ? p.objects.map(i => now[was.indexOf(i)]) : now }]; });
    outline(); memo.show();
  },
  drop() { if (memo.draft) { memo.draft = null; note("memo", ""); outline(); memo.show(); unbox(); } },

  /* ---- the side panel ---- */

  sides(dirty = $("diff").hidden ? 0 : 1) {
    const ready = memo.live().filter(n => n.status === "replied").length, doing = memo.live().some(n => n.status !== "replied");
    if (!$("sides").firstChild) for (const v of ["wishes", "values", "camera", "versions"]) { const b = make("button"); b.type = "button"; b.dataset.side = v; b.setAttribute("role", "radio"); b.addEventListener("click", () => memo.side(v)); $("sides").append(b); }
    for (const b of $("sides").children) {
      const v = b.dataset.side, n = v === "wishes" ? ready : 0, path = v === "camera" && state && bent(), on = v === memo.at;
      b.replaceChildren(T.sides[v], ...(n ? [make("b", "ready", String(n))] : v === "values" && dirty > (state && bent() ? 1 : 0) || path || v === "wishes" && (found.news || doing) ? [make("b", "dot" + (v === "wishes" && found.news ? " ready" : ""))] : []));
      b.title = v !== "wishes" ? "" : ready ? T.tabWants(ready) : doing ? T.tabWork : "";
      b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1;
    }
    $("values").hidden = memo.at !== "values"; $("camera").hidden = memo.at !== "camera"; $("foot").hidden = memo.at !== "values" && memo.at !== "camera"; $("pending").hidden = !memo.draft && !$("memotext").value.trim() || memo.at === "wishes"; $("wishes").hidden = memo.at !== "wishes"; $("versions").hidden = memo.at !== "versions";
  },
  async side(v) {
    const was = memo.at; memo.at = v; if (v !== was) $("after").textContent = ""; if (v !== was && v !== "wishes") memo.close(); if (v === "wishes") found.read(); if (v === "versions") vers.show(); memo.sides(); memo.warm(); if (v === was) return;
    if (was === "camera") await way.exit(); if (v === "camera" && memo.at === v) await way.enter();
  },
  title() { const n = memo.live().filter(x => x.status === "replied").length; document.title = (n ? `(${n}) ` : "") + state.title + " – Studio"; },

  show() {                                                      // the form for a new request
    const d = memo.draft;
    $("memotop").hidden = !d; if (look.on && S()?.head) marks();
    if (d) {
      $("memolead").hidden = !d.box; $("memolead").textContent = d.parts.length ? T.memoLead : T.memoEmpty;
      $("memoparts").hidden = !d.parts.length;
      $("memoparts").replaceChildren(...d.parts.map(p => {
        const g = S().head.groups[p.g], li = make("li"), l = make("label"), c = make("input");
        c.type = "checkbox"; c.checked = p.on; c.addEventListener("change", () => { p.on = c.checked; outline(); });
        l.append(c, make("span", "", g.label), make("small", "", T.share(p.objects.length, g.count))); li.append(l); return li;
      }));
    }
    $("memosend").textContent = memo.busy === "send" ? T.sending : T.send; $("memosend").disabled = !memo.can();
    memo.list();
  },

  list() {
    const live = memo.live(), waiting = live.some(n => n.status === "sent"), working = live.some(talk.at), deaf = waiting && !working && !memo.listening;
    $("wishhint").textContent = deaf ? T.deaf : memo.items.length || found.data?.last ? "" : T.hintNone; $("wishhint").hidden = !$("wishhint").textContent; $("wishhint").classList.toggle("bad", deaf);
    const some = memo.items.filter(n => memo.checked.has(n.id)), on = some.filter(n => n.apply), can = memo.items.filter(n => n.apply && n.status === "replied"), all = memo.items.length && some.length === memo.items.length;
    if (!memo.items.length) memo.picking = false; $("chathead").hidden = !memo.items.length; $("chatcount").textContent = T.chatHead(memo.items.length); $("picking").textContent = memo.picking ? T.pickEnd : T.picking;
    const wants = live.filter(n => n.status === "replied"); $("wants").hidden = !wants.length || memo.picking; $("wantstext").textContent = T.wants(wants.length); $("wantssee").textContent = T.wantsSee;
    $("wishbar").hidden = !memo.picking || memo.asking; $("wishask").hidden = !memo.asking; $("memo").hidden = memo.picking;
    $("wishall").textContent = all ? T.pickNone : T.pickAll; $("wishapply").disabled = !on.length || !!memo.busy; $("wishapply").hidden = !can.length;
    $("wishdrop").disabled = !!memo.busy || !some.length; $("wishdrop").textContent = T.remove(some.length); $("wishapply").textContent = memo.busy === "applied" ? T.applying : T.keepAll(on.length);
    const r = found.follow(), f = memo.follow(); $("follow").hidden = !r && !f; if (r || f) $("followtext").textContent = r ? T.followReview : T.follow(f.id);
    const g = memo.aim(); $("aim").hidden = g === null; if (g !== null) $("aimtext").textContent = S().head.groups[g].label; $("memotext").placeholder = given.list.length ? T.givenAsk : memo.draft || g !== null ? T.memoAsk : T.talkAsk;
    talk.draw(); memo.sides(); if (state) memo.title(); memo.compare(); video.show(); memo.warm();
  },
  want() {                                                      // to the change that waits for a yes or no; pressed again: to the next one
    const all = memo.live().filter(n => n.status === "replied").map(n => n.id), id = all[(all.indexOf(memo.wanted) + 1) % all.length]; if (!all.length) return;
    memo.wanted = talk.see = id; talk.draw(); const li = $("wishlist").querySelector(`li[data-id="${id}"]`); li?.classList.remove("here"); void li?.offsetWidth; li?.classList.add("here"); li?.querySelector(".acts button")?.focus({ preventScroll: true });
  },
  follow() {                                                    // which answered request the next message goes on with
    if (memo.draft || memo.aim() !== null || found.follow()) return null; const can = n => n && ["replied", "declined"].includes(n.status), when = n => n.talk.findLast(t => t.who === "me").at, open = memo.get(memo.open), last = memo.items.reduce((a, b) => !a || when(b) > when(a) ? b : a, null);
    const f = can(open) ? open : can(last) && last.status === "replied" ? last : null; return f && memo.loose !== f.id + "|" + f.replied ? f : null;
  },

  /* ---- what the user does ---- */

  can: () => !memo.busy && !!$("memotext").value.trim() && !given.busy(),
  async send() {
    const g = memo.aim(), d = memo.draft || (g === null ? null : { box: null, parts: [memo.about(g)], frame: look.when, view: posed() }), r = found.follow(), f = memo.follow(), text = $("memotext").value.trim(), here = look.on && S()?.head, pics = given.list; if (!memo.can()) return;
    memo.busy = "send"; memo.sending = { text, to: f?.id, pics }; given.set([]); $("memotext").value = ""; memo.grow(); talk.jump = true; memo.show();
    try {
      const had = memo.all.map(n => n.id), s = f ? await api("/api/more", { id: f.id, text, given: pics.map(p => p.id) }) : await api("/api/note", { text, given: pics.map(p => p.id), values: changed(), frame: d ? d.frame : here ? look.when : frame, review: r?.id, view: d ? d.view : here ? posed() : { own: true, hide: [], hidden: [] }, box: d?.box || null, picks: d ? d.parts.filter(p => p.on).flatMap(p => p.objects) : [] });
      memo.sending = null; memo.sent = f ? f.id : s.notes.findLast(n => !had.includes(n.id))?.id; memo.draft = null; if (g !== null) S().selected = null; talk.jump = true; note("memo", ""); if (d) pickTool("orbit"); memo.busy = ""; if (memo.trial) memo.leave(); memo.told(s.notes, s.listening); outline(); unbox();
    } catch (e) { note("memo", say(e)); memo.sending = null; if (!$("memotext").value) $("memotext").value = text; given.set([...pics, ...given.list].slice(0, given.MOST)); memo.grow(); }
    memo.busy = ""; memo.show();
  },
  grow() { const t = $("memotext"); t.style.height = ""; t.style.height = Math.min(180, t.scrollHeight + 2) + "px"; },
  pickMode(on) { memo.picking = on; memo.asking = false; memo.checked.clear(); memo.list(); },
  /* a deletion is kept by the studio at once; for a few seconds it can be taken back */
  async remove(sure) {
    const ids = memo.items.filter(n => memo.checked.has(n.id)), kept = ids.filter(n => n.status === "applied").length; if (!ids.length) return; $("after").textContent = "";
    if (kept && !sure) { memo.asking = true; $("wishwarn").textContent = T.removeWarn(kept); memo.list(); $("wishyes").focus(); return; }
    const t = { ids: ids.map(n => n.id) }; memo.asking = false; memo.picking = false; clearTimeout(memo.trash?.timer); memo.trash = t; memo.checked.clear(); note("memo", "");
    if (t.ids.includes(memo.open)) memo.close(true); if (t.ids.includes(memo.trial)) memo.leave();
    $("gone").hidden = true; memo.sift(); memo.list(); if (!await memo.tell(t.ids, "deleted")) { if (memo.trash === t) memo.trash = null; memo.sift(); return memo.list(); }
    if (memo.trash !== t) return; $("gonetext").textContent = T.removed(ids.length); $("gone").hidden = false; $("goneback").focus(); t.timer = setTimeout(() => { if (memo.trash === t) { memo.trash = null; $("gone").hidden = true; } }, 7000);
  },
  sift() { const away = memo.trash?.ids || []; memo.items = memo.all.filter(n => !away.includes(n.id)); },
  async back() { const t = memo.trash; if (!t) return; clearTimeout(t.timer); memo.trash = null; $("gone").hidden = true; await memo.tell(t.ids, "restored"); },
  async tell(ids, verdict) { try { const s = await api("/api/verdict", { ids, verdict }); memo.told(s.notes, s.listening); return true; } catch (e) { note("memo", say(e)); setTimeout(() => note("memo", ""), 12000); return false; } },
  async judge(ids, verdict) {
    if (memo.busy) return;
    const after = ids.length === 1 && ["applied", "declined"].includes(verdict) ? ids[0] : null;
    memo.busy = verdict; memo.list();
    try {
      const s = await api("/api/verdict", { ids, verdict }), bad = s.overlaps, went = ids.length - bad.length;
      memo.busy = ""; ids.forEach(i => memo.checked.delete(i));
      if (ids.includes(memo.trial)) memo.leave(false); if (ids.includes(memo.open)) memo.close(true);
      memo.told(s.notes, s.listening); if (s.revision !== state.revision) load(s);
      $("after").textContent = [verdict === "applied" && went ? T.kept(went) : "", bad.length ? T.overlaps(bad.join(", ")) : "", verdict === "undone" ? T.tookOut : verdict === "declined" ? T.declined : ""].filter(Boolean).join(" "); note("memo", "");
      const left = after === null || bad.length || memo.draft || $("memotext").value.trim() ? [] : memo.items.filter(n => n.status === "replied" && n.changed), next = left.find(n => n.id > after) || left[0]; if (next) memo.pick(next.id);
      if (look.on) { look.sceneKey = null; fetchSpace().then(() => ascii(0)); }
    } catch (e) { note("memo", say(e)); setTimeout(() => note("memo", ""), 8000); }
    memo.busy = ""; memo.show();
  },
  told(items, listening) {                                      // from every look at the server's state
    if (JSON.stringify([items, listening]) === JSON.stringify([memo.all, memo.listening])) return;
    const news = items.filter(n => n.status === "replied" && memo.get(n.id) && memo.get(n.id).status !== "replied"), first = !memo.told1;
    memo.all = items; memo.sift(); memo.listening = listening; memo.told1 = true;
    if (memo.trial && !memo.get(memo.trial)?.apply) memo.leave();
    if (memo.open && !memo.get(memo.open)) memo.close(true);
    for (const i of [...memo.checked]) if (!memo.get(i)) memo.checked.delete(i);
    if (news.length === 1 && (memo.live().length === 1 || memo.sent === news[0].id) && !memo.draft && memo.open === null && !look.playing && memo.at === "wishes") return memo.pick(news[0].id);     // the one that was waited for: show it right away
    if (news.some(n => n.id === memo.open)) return memo.pick(memo.open);
    memo.list();
  },

  /* ---- before and after, from where the request was made ---- */

  key: n => `${n.id}|${n.replied || ""}|${n.again || ""}|${["replied", "declined", "undone"].includes(n.status) ? state.revision + look.saves : ""}`,
  async pic(n, kind, step) {                                    // object urls, kept
    const key = `${["step", "given"].includes(kind) ? n.id : memo.key(n)}|${kind}|${step || ""}`;
    if (!memo.pics.has(key)) memo.pics.set(key, api("/api/note-picture", { id: n.id, kind, step }).then(b => URL.createObjectURL(b)).catch(() => { memo.pics.delete(key); return ""; }));
    return memo.pics.get(key);
  },
  pick(id) {
    memo.open = id; talk.see = id; memo.step = null; memo.diff = false; memo.zoom(1); memo.failed = ""; if (memo.trial) memo.leave();
    const n = memo.get(id);
    if (n && n.changed && n.status !== "applied") memo.look(n);
    memo.list();
  },
  /* What will probably be wanted next is made ahead, one thing at a time and only while nobody waits for Blender: the
     comparisons of the answers there are, then the scene for the 3D view. Only beside the chat, where both are used: on
     the other tabs the next thing is a slider or the camera, and that must not find Blender at work */
  quiet: () => !(reel.playing || reel.resting || busy || look.busy || look.shooting || look.playing || way.drag || saving || memo.busy || memo.trial || memo.drawing || Object.keys(sceneValues()).length),
  idle: ms => memo.quiet() && performance.now() - memo.touched > ms,
  next: () => state.live && memo.at === "wishes" ? memo.items.find(n => n.status === "replied" && n.changed && !memo.info[memo.key(n)] && !memo.bad.has(memo.key(n))) : null,
  async warm() {
    if (memo.warming || !state) return; memo.warming = true;
    for (let n; (n = memo.next()) || sceneAhead();) {
      if (!url.now) memo.touched = performance.now();
      if (!url.now || !memo.idle(n ? 700 : 3000)) { await new Promise(r => setTimeout(r, 250)); continue; }
      if (!n) { await openAhead(); continue; }
      await memo.look(n); if (memo.info[memo.key(n)]) await Promise.all([memo.pic(n, "before"), memo.pic(n, "after")]);
    }
    memo.warming = false;
  },
  async look(n) {                                                // what changed: ready at once, or drawn anew when the scene has moved on since
    const key = memo.key(n); if (memo.info[key] || memo.drawing === key) return; memo.drawing = key;
    try { memo.info[key] = await api("/api/review", { id: n.id, ahead: memo.open !== n.id }); memo.last.set(n.id, key); } catch (e) { if (e.code !== "interrupted") { memo.bad.add(key); if (memo.open === n.id) memo.failed = say(e); } }
    if (memo.drawing === key) memo.drawing = false; memo.list();
  },
  close(quiet) { if (memo.open === null) return; memo.open = memo.step = null; memo.diff = false; if (!quiet) memo.list(); },
  async compare() {
    const n = memo.get(memo.open), ready = n && n.changed, k = n ? memo.step ?? (ready ? null : n.steps.findLastIndex(s => s.picture && !s.old)) : null, step = n && k !== null && k >= 0 ? n.steps[k] : null;
    if (reel.on && reel.what[0] === "r") { if (n && memo.step === null && !memo.diff && !memo.trial && !memo.draft && reel.what === "r" + memo.key(n)) return; return reel.end(); }
    const on = !!n && !memo.trial && !memo.draft && !!(step?.picture || ready && n.status !== "applied"), mine = memo.shown = {};
    if (on && reel.on) reel.end(); if (!reel.on && !look.on && (on || !$("review").hidden)) setTimeout(() => !reel.on && !look.on && clock(on ? n.frame : frame)); $("review").hidden = !on; $("dock").hidden = look.on || on; if (!on) return void (reel.mode === "solid" && !reel.on && reel.sync());
    memo.stack();
    const known = step || memo.info[memo.key(n)], was = !known && memo.pics.has(memo.last.get(n.id) + "|after|") ? memo.last.get(n.id) : null, at = " " + seconds(n.frame); $("wastag").textContent = `${T.wasTag}${at} (${known ? T.zoomHint : was ? T.redrawing : T.wasEarly})`; $("istag").textContent = step ? memo.step === null ? `${T.soFar}: ${step.text}` : step.text : (memo.diff ? T.diffTag : T.isTag) + at + (was ? ` (${T.redrawing})` : "");
    const put = async (img, url) => { const u = await url; if (mine === memo.shown && u && img.src !== u) img.src = u; return u; };
    $("review").classList.toggle("again", !!was); $("wait").hidden = !!known || !!was && !memo.failed; $("wait").textContent = memo.failed || T.reviewing;
    if (was) { if (!memo.failed) memo.look(n); for (const [i, k] of [["was", "before"], ["is", "after"]]) put($(i), memo.pics.get(`${was}|${k}|`)); return; }
    if (!known) $("is").removeAttribute("src");
    if (ready && !known && !memo.failed) memo.look(n);
    put($("was"), known && !step ? memo.pic(n, "before") : memo.pic({ ...n, again: "early" + n.again }, "before")); if (known) put($("is"), step ? memo.pic(n, "step", k + 1) : memo.pic(n, memo.diff ? "changed" : "after"));
    if (reel.mode === "solid" && !step && !memo.diff) reel.sync();
  },

  stack() {                                                      // side by side or one above the other: whichever shows the two pictures larger
    const w = $("port").clientWidth - 32, h = $("port").clientHeight - 32, i = $("is").naturalWidth ? $("is") : $("was"), a = i.naturalWidth ? i.naturalWidth / i.naturalHeight : state.size[0] / state.size[1];      // of a free view: the shape of the window it was made in
    $("review").classList.toggle("stack", Math.min(w / a, (h - 16) / 2) > Math.min((w - 16) / 2 / a, h));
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
const pose = () => JSON.stringify([look.own, look.when, S().eye, S().yaw, S().pitch, ...(look.own ? [] : [S().tan, $("gl").clientWidth, $("gl").clientHeight])]);      // the picture of the video only changes its size with the view
function posed() {
  const s = S(), names = s.head.groups.map(g => g.label);
  return { ...viewNow(), eye: s.eye, quat: s.quat(), tan: s.tan, wide: s.wide, shift: s.shift || [0, 0], dist: s.dist, hidden: [...s.hidden].map(g => names[g]), through: s.through };
}
function stand(v) {
  const s = S(), names = s.head.groups.map(g => g.label); gliding++;
  s.hidden = new Set((v.hidden || []).map(n => names.indexOf(n)).filter(g => g >= 0)); s.through = v.through !== false; $("walls").setAttribute("aria-pressed", s.through);
  if (v.own) ownCamera(); else { look.own = false; s.aim(v.eye, V.turn(v.quat, [0, 0, -1]), v.dist || 5); s.tan = v.tan; }
  s.flags(); marks();
}
function boxed() {                                              // the box stays only while the camera stands where it was drawn
  const d = memo.draft, on = !!d?.box && d.key === pose(); if (memo.line) return;
  $("frame").hidden = !on; if (!on) return;
  const [x, y, w, h] = rect(), b = d.box;
  Object.assign($("frame").style, { transform: `translate(${x + b[0] * w}px, ${y + b[1] * h}px)`, width: (b[2] - b[0]) * w + "px", height: (b[3] - b[1]) * h + "px" });
}
function outline() {
  if (!S()) return;
  S().chosen = memo.draft ? new Set(memo.draft.parts.filter(p => p.on).flatMap(p => p.objects)) : null;
  marks(); paint();
}

for (const [id, act] of [["memosend", () => memo.send()], ["memodrop", () => memo.drop()], ["pickmend", () => memo.part()], ["trialend", () => memo.leave()], ["reviewend", () => memo.close()],
  ["wishall", () => { memo.checked = new Set(memo.items.every(n => memo.checked.has(n.id)) ? [] : memo.items.map(n => n.id)); memo.list(); }], ["wishapply", async () => { await memo.judge(memo.items.filter(n => n.apply && memo.checked.has(n.id)).map(n => n.id), "applied"); memo.pickMode(false); }], ["picking", () => memo.pickMode(!memo.picking)], ["aimoff", () => { select(null); $("memotext").focus(); }],
  ["wishdrop", () => memo.remove()], ["wishyes", () => memo.remove(true)], ["wishno", () => { memo.asking = false; if (!memo.picking) memo.checked.clear(); memo.list(); }], ["goneback", () => memo.back()], ["pending", () => { memo.side("wishes"); $("memotext").focus(); }]]) $(id).addEventListener("click", act);
$("memohead").textContent = T.memoHead; $("wishyes").textContent = T.removeYes; $("wishno").textContent = T.drop; $("goneback").textContent = T.removeUndo; $("pending").textContent = T.pending; $("memodrop").textContent = T.unpick; $("trialend").textContent = T.trialEnd; $("pickmend").textContent = T.mendHere;
(() => {                                                        // wheel and drag on before and after
  const r = $("review"), at = e => { const f = (e.target.closest("figure") || $("is").parentNode).getBoundingClientRect(); return [f, (e.clientX - f.left) / f.width, (e.clientY - f.top) / f.height]; }; let held = null;
  r.addEventListener("wheel", e => { e.preventDefault(); const [, x, y] = at(e); memo.zoom((memo.z?.k || 1) * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .003), x, y); }, { passive: false });
  r.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; held = e; r.setPointerCapture(e.pointerId); });
  r.addEventListener("pointermove", e => { if (!held) return; const [f] = [$("is").parentNode.getBoundingClientRect()]; memo.zoom(memo.z?.k || 1, .5, .5, (e.clientX - held.clientX) / f.width, (e.clientY - held.clientY) / f.height); held = e; });
  r.addEventListener("lostpointercapture", () => { held = null; }); r.addEventListener("dblclick", () => memo.zoom(1));
})();
for (const i of ["was", "is"]) $(i).addEventListener("load", () => memo.stack());
new ResizeObserver(() => $("review").hidden || memo.stack()).observe($("port"));
$("reviewend").title = T.closeReview; $("reviewend").setAttribute("aria-label", T.closeReview);
$("memotext").setAttribute("aria-label", T.memoAsk); $("aimoff").title = T.unpick; $("aimoff").setAttribute("aria-label", T.unpick);
$("followoff").addEventListener("click", () => { found.loose = found.data?.last?.id; const f = memo.follow(); if (f) memo.loose = f.id + "|" + f.replied; memo.close(true); memo.list(); $("memotext").focus(); }); $("followoff").textContent = T.followOff;
$("memotext").addEventListener("input", () => { memo.grow(); $("memosend").disabled = !memo.can(); });
$("memotext").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); memo.send(); } else if (e.key === "Escape") { e.stopPropagation(); if (!$("memotext").value.trim()) { if (memo.draft) memo.drop(); else if (memo.aim() !== null) select(null); } $("memotext").blur(); $("space").focus({ preventScroll: true }); } });
for (const t of ["pointerdown", "keydown", "wheel"]) addEventListener(t, () => { memo.touched = performance.now(); }, { capture: true, passive: true });
