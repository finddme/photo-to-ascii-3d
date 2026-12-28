"use strict";
/* The talk with the agent: what the user asked, and below it what the agent says and does while it does it (trace.js), its pictures, its answer and what can be done with it. Uses memo.js for everything that acts. */

const talk = {
  steps: [], seq: 0, kept: new Map(), src: new Map(), sys: "", behind: "",

  /* ---- what the agent is doing ---- */

  at: n => ["read", "working"].includes(n.status),
  async poll() {
    try {
      const r = await api("/api/live?after=" + talk.seq); trace.ahead = r.now - Date.now() / 1000;
      if (r.seq < talk.seq) { talk.steps = []; talk.seq = 0; } else { talk.seq = r.seq; if (r.steps.length) { talk.steps.push(...r.steps); talk.draw(); } }
    } catch (e) { /* the other poll says it */ }
    trace.tick(); setTimeout(talk.poll, memo.all.some(talk.at) || found.data?.busy ? 400 : 2000);
  },
  live: id => trace.join(talk.steps.filter(s => s.note === id)),
  work: (items, n, going) => trace.work(items, { key: n.id, going, code: state.file, empty: T.status.read, behind: talk.behind, step: s => talk.step(s, n) }),

  step(s, n) {
    const d = make("div", "shown"); d.append(make("p", "saying", s.text)); if (!s.picture) return d;
    const b = make("button"), img = make("img"), key = n.id + "/" + s.k; b.type = "button"; b.setAttribute("aria-label", s.text); b.setAttribute("aria-pressed", memo.open === n.id && memo.step === s.k); img.alt = ""; b.dataset.f = "p" + s.k;
    if (talk.src.has(key)) img.src = talk.src.get(key); else memo.pic(n, "step", s.k + 1).then(u => { if (u) { talk.src.set(key, u); img.src = u; } });
    b.append(img); b.addEventListener("click", () => { memo.leave(); const on = memo.open === n.id && memo.step === s.k; if (memo.open !== n.id) memo.pick(n.id); memo.step = on ? null : s.k; if (on && !n.changed) memo.close(true); memo.list(); }); d.append(b); return d;
  },

  /* ---- a request with all that was said about it ---- */

  body(n) {
    const all = [...n.talk.map(t => ({ kind: t.who, ...t })), ...n.steps.map((s, k) => ({ ...s, kind: "step", k })), ...talk.live(n.id)].map((s, i) => [s, i]).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]).map(x => x[0]), out = []; let work = [], first = true, round = 0;
    const flush = going => { if (!work.length && !going) return; const made = talk.work(work, n, going); work = []; if (going) return out.push(...made); const real = made.filter(e => e.textContent || e.querySelector("img")); if (!real.length) return; const d = make("details", "past"); d.append(make("summary", "", L.didAll(real.length)), ...real); trace.fold(d, n.id + "r" + round); out.push(d); };
    for (const s of all) {
      if (s.kind === "me") { flush(false); const b = make("div", "mine" + (first ? " first" : "")); b.append(make("p", "", s.text)); if (first) b.append(make("small", "", T.request(n.id) + ", " + T.sentWith(seconds(n.frame), !!n.box, [...new Set(n.parts)].join(", ")))); first = false; out.push(b); }
      else if (s.kind === "agent") { flush(false); round++; out.push(make("p", "reply", s.text)); }
      else work.push(s);
    }
    if (n.again && ["sent", "read", "working"].includes(n.status)) out.push(make("p", "again", T.again));
    flush(talk.at(n));
    if (n.status === "sent") out.push(make("p", "queued", T.status.sent));
    return out;
  },
  acts(n, few) {
    const el = make("div", "acts"), add = (text, act, go) => { const b = make("button", go ? "go" : "", text); b.type = "button"; b.disabled = !!memo.busy; b.dataset.f = text; b.addEventListener("click", act); el.append(b); };
    if (n.apply) add(memo.busy === "applied" ? T.applying : T.keep, () => memo.judge([n.id], "applied"), true);
    if (n.status === "replied" && n.changed && !few) add(memo.busy === "declined" ? T.judging : T.decline, () => memo.judge([n.id], "declined"));
    if (n.undo) add(memo.busy === "undone" ? T.judging : T.takeOut, () => memo.judge([n.id], "undone"));
    if (n.apply) {
      const i = memo.info[memo.key(n)], on = memo.open === n.id && memo.trial !== n.id && memo.step === null; add(on ? T.closeReview : T.compare, () => on ? memo.pick(null) : memo.pick(n.id));
      if (on && i && i.outside !== null) add(memo.diff ? T.diffOff : T.diffOn, () => { memo.diff = !memo.diff; memo.list(); });
      if (state.live && memo.trial !== n.id && !few) add(T.walk, () => memo.walk(n));
    }
    if (["sent", "read", "working"].includes(n.status)) add(T.withdraw, () => memo.judge([n.id], "withdrawn"));
    else if (!memo.live().includes(n)) add(T.removeOne, () => { memo.checked = new Set([n.id]); memo.remove(); });
    return el;
  },
  /* the result as a picture, cut to where it changed */
  shot(n) {
    const box = make("div", "shot"), key = memo.key(n) + n.status, put = got => { if (!got) return box.remove(); const i = make("img"); i.alt = ""; i.src = got.url; i.style.objectPosition = `50% ${got.y}%`; box.replaceChildren(i); };
    if (talk.shots.has(key)) { const got = talk.shots.get(key); if (got === null) return null; if (got.url) { put(got); return box; } }
    if (!talk.shots.has(key)) talk.shots.set(key, Promise.all([memo.pic(n, "before"), memo.pic(n, "after")]).then(async ([a, b]) => { const got = b ? { url: b, y: a ? await talk.where(a, b) : 50 } : null; talk.shots.set(key, got); return got; }).catch(() => { talk.shots.set(key, null); return null; }));
    talk.shots.get(key).then(put); return box;
  },
  shots: new Map(),
  async where(a, b) {                                           // the height of the change, as object-position wants it
    const read = async u => { const i = new Image(); i.src = u; await i.decode(); const c = make("canvas"); c.width = 40; c.height = 80; const x = c.getContext("2d"); x.drawImage(i, 0, 0, 40, 80); return [x.getImageData(0, 0, 40, 80).data, i.naturalHeight / i.naturalWidth]; };
    const [[p, tall], [q]] = await Promise.all([read(a), read(b)]); let sum = 0, at = 0; for (let k = 0; k < p.length; k += 4) { const d = (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2])) ** 2; sum += d; at += d * Math.floor(k / 160); }
    const seen = .44 / tall; if (!sum || seen >= 1) return 50; return Math.min(100, Math.max(0, ((at / sum + .5) / 80 - seen / 2) / (1 - seen) * 100));
  },
  short(n) {                                                    // one answer at a time is open; the others wait in two lines
    return n.status === "replied" && n.changed && memo.open !== n.id && memo.items.filter(x => x.status === "replied" && x.changed).length > 1;
  },
  thread(n) {                                                   // what was asked, what is done for it, and a card with the result
    const live = memo.live().includes(n), chat = live || n.status === "replied", full = chat && !talk.short(n) || memo.open === n.id, li = make("li", "wish " + n.status + (full ? " open" : "")), col = make("div", "wishbody");
    if (memo.picking) { const c = make("input"); c.type = "checkbox"; c.checked = memo.checked.has(n.id); c.dataset.f = "c"; c.setAttribute("aria-label", T.pickOne(n.id)); c.addEventListener("change", () => { c.checked ? memo.checked.add(n.id) : memo.checked.delete(n.id); memo.asking = false; memo.list(); }); li.classList.add("picks"); li.append(c); }
    li.append(col);
    if (!full) {
      const b = make("button", "brief"); b.type = "button"; b.dataset.f = "h"; b.setAttribute("aria-expanded", false); b.append(make("span", "mine", n.text), ...(talk.short(n) ? [] : [n.changed && talk.shot(n), make("em", "", T.status[n.status])].filter(Boolean))); b.addEventListener("click", () => memo.pick(n.id)); col.append(b);
      if (talk.short(n)) { const c = make("div", "card small"), t = make("p", "reply", n.talk.findLast(t => t.who === "agent")?.text || ""); c.append(...[memo.info[memo.key(n)] && talk.shot(n), t, talk.acts(n, true)].filter(Boolean)); col.append(c); } return li;
    }
    const body = talk.body(n), reply = body.at(-1)?.classList.contains("reply") ? body.pop() : null, acts = talk.acts(n), i = memo.info[memo.key(n)], pc = v => (v * 100).toFixed(v < .1 ? 1 : 0); col.append(...body);
    if (!chat) { const b = make("button", "", T.fold); b.type = "button"; b.dataset.f = "h"; b.setAttribute("aria-expanded", true); b.addEventListener("click", () => memo.pick(null)); acts.append(b); }
    const with_ = memo.open === n.id && n.changed && i && i.outside !== null ? make("p", "with", i.picked || n.box ? i.outside < .0005 ? T.outsideNone : T.outside(pc(i.outside)) : i.inside < .0005 ? "" : T.whole(pc(i.inside))) : null;      // steam and the like are not counted: no "0.0%" for them
    if (!reply) { if (acts.firstChild) col.append(acts); return li; }
    const card = make("div", "card"); if (n.changed || !chat) card.append(make("em", "", T.status[n.status])); card.append(reply); if (with_) card.append(with_); if (acts.firstChild) card.append(acts); col.append(card); return li;
  },
  system() {                                                    // what is not about one request: the look at a saved scene
    const d = found.data, out = [], line = (at, ...what) => { const li = make("li", "sys"); li.append(...what); out.push({ at, el: li }); };
    if (d?.last && !d.last.old) { const b = make("button", "link", T.foundOpen); b.type = "button"; b.addEventListener("click", () => memo.side("found")); line(d.last.at, make("p", "", T.foundChat), b); }
    if (d?.busy) line(Infinity, make("p", "", T.foundBusy), ...talk.work(talk.live(0).filter(s => s.at >= d.since), { id: 0 }, true));
    if (d?.waiting) line(Infinity, make("p", "", memo.listening === "busy" ? T.foundQueue : T.foundWaits));
    const v = video.data; if (v && video.going(v)) line(Infinity, ...video.lines(v).filter(Boolean).map(t => make("p", "", t))); else if (v?.state === "done" && v.at) line(v.at, make("p", "", T.makeDone(v.file)));
    const s = memo.sending; if (s) { const b = make("div", "mine"); b.append(make("p", "", s.text), make("small", "", T.sending)); const li = make("li", "sendline"); li.append(b); out.push({ at: Infinity, el: li }); }
    return out;
  },

  draw() {
    if (!state) return;
    found.work(); const box = $("wishscroll"), low = box.scrollHeight - box.scrollTop - box.clientHeight < 60, act = document.activeElement, li0 = act?.closest?.("#wishlist li"), f = li0 && act.dataset.f, id0 = li0?.dataset.id, was = $("wishlist").childElementCount;
    const threads = memo.items.map(n => {
      const seen = talk.steps.findLast(s => s.note === n.id)?.seq, key = JSON.stringify([n, seen, talk.at(n) && talk.behind, memo.open === n.id && [memo.step, memo.diff, memo.info[memo.key(n)]], memo.trial === n.id, memo.busy, memo.picking, memo.checked.has(n.id), talk.short(n), talk.short(n) && !!memo.info[memo.key(n)]]);
      let k = talk.kept.get(n.id); if (k?.key !== key) { const el = talk.thread(n); el.dataset.id = n.id; k = { key, el }; talk.kept.set(n.id, k); }
      return { at: n.talk.findLast(t => t.who === "me").at, el: k.el };
    });
    const list = [...threads, ...talk.system()].sort((a, b) => a.at - b.at).map(t => t.el), now = [...$("wishlist").children];
    if (list.length !== now.length || list.some((e, i) => e !== now[i])) $("wishlist").replaceChildren(...list);
    trace.tick(); if (f) $("wishlist").querySelector(`li[data-id="${id0}"] [data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
    if (low || talk.jump || !was) { box.scrollTop = box.scrollHeight; talk.jump = false; }
    if (talk.see) {                                              // the one that was opened: its buttons are at its end
      const li = $("wishlist").querySelector(`li[data-id="${talk.see}"]`), a = li?.getBoundingClientRect(), b = box.getBoundingClientRect(); talk.see = null;
      if (a && a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom + 8; else if (a && a.top < b.top) box.scrollTop += a.top - b.top - 4;
    }
  },
};
addEventListener("DOMContentLoaded", () => talk.poll());
