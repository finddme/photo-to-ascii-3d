"use strict";
/* What the agent found in the scene that was saved, as part of the talk (chat.js draws it): remarks about moments, which
   play when clicked, and suggestions. The newest review is open, the ones before it are one line each. Trying a suggestion
   only moves the page's values, so it can be played, undone and saved like any other change. */

const found = {
  data: null, news: false, drawn: "", fresh: null, loose: null, opened: new Map(), kept: new Map(),

  told(d) {                                                     // from every look at the server's state
    if (JSON.stringify(d) === JSON.stringify(found.data)) return;
    const r = d?.last, first = !found.data, news = r && r.id !== found.data?.last?.id; found.data = d;
    if (news && !first) { found.fresh = r.id; if ($("memotext").value.trim()) found.loose = r.id; }      // what is being written was meant for something else
    if (news && memo.at === "wishes") found.read(); else if (news && !r.old && localStorage.getItem("studio-read") !== String(r.at)) { found.news = true; if (!first) $("after").textContent = T.foundNew; }
    memo.list();
  },
  read() { found.news = false; if (found.data?.last) localStorage.setItem("studio-read", found.data.last.at); },

  open: tip => Object.keys(tip.values).every(id => id === "@camera" ? !state.camera_lock : state.knobs.some(k => k.id === id && !k.locked)),
  saved: id => id === "@camera" ? state.camera : state.knobs.find(k => k.id === id).value,
  is: (tip, of) => Object.entries(tip.values).every(([id, v]) => JSON.stringify(of(id)) === JSON.stringify(v)),
  set(to) {                                                     // one step of undo, like a value moved by hand
    values = { ...values, ...structuredClone(to) }; $("after").textContent = ""; settle(); rows(); refresh(false);
  },
  async send(path, body) { try { found.told((await api(path, body)).review); note("memo", ""); } catch (e) { note("memo", say(e)); setTimeout(() => note("memo", ""), 8000); } },
  async ask() {
    if (found.asking) return; found.asking = true; talk.jump = true; found.show();
    await found.send("/api/ask-review", {}); found.asking = false; talk.jump = true; found.show();
  },
  play(a, b) {                                                  // as characters: brightness and colour do not show in 3D
    const f = way.frameOf(a), to = Math.min(state.frames, Math.max(f + 1, way.frameOf(b))); if (look.on) return watch(f, to); memo.close(); reel.start(f, to, true);
  },
  follow() {                                                    // the review the next message goes on with: the last thing in the talk, unless something else was picked
    const r = found.data?.last; if (!r || found.loose === r.id || memo.draft || memo.open !== null || memo.aim() !== null || found.data.busy || found.data.waiting) return null;
    return memo.items.some(n => n.talk.at(-1).at > r.at) ? null : r;
  },

  /* ---- in the talk ---- */

  button() { const d = found.data; $("foundask").disabled = !d || d.busy || d.waiting || !!found.asking; },
  mark: () => JSON.stringify([values, state.camera, state.knobs, saving, state.live]),
  show() {                                                      // the values were moved: a suggestion may be on, or not any more
    if (!found.data || !state) return; const now = found.mark() + dirty() + !!found.asking; if (now === found.drawn) return; found.drawn = now; talk.draw();
  },
  lines() {                                                     // [{at, el}] for the talk
    const d = found.data; if (!d) return []; const out = [], now = found.mark(), ask = () => { const b = make("div", "mine first"); b.append(make("p", "", T.foundWaits)); return b; }, li = (cls, id, ...what) => { const e = make("li", cls); e.dataset.id = id; e.append(...what.filter(Boolean)); return e; };
    for (const r of d.list) {
      const on = found.opened.get(r.id) ?? r.id === d.last.id, key = JSON.stringify([r, on]) + (on ? now : ""); let k = found.kept.get(r.id);
      if (k?.key !== key) { k = { key, el: li("rev", "r" + r.id, on ? found.card(r) : found.shut(r)), ask: li("revask", "a" + r.id, ask()) }; found.kept.set(r.id, k); }
      if (r.asked && on) out.push({ at: r.asked, el: k.ask }); out.push({ at: r.at, el: k.el });
    }
    if (d.busy || d.waiting || found.asking) {
      const helping = memo.live().some(talk.at) || memo.listening === "busy", deaf = d.waiting && !memo.listening && !helping, tell = d.busy ? T.foundBusy : deaf ? T.deaf : helping ? T.foundQueue : "", acts = make("div", "acts"), b = make("button", "", T.foundOff); b.type = "button"; b.dataset.f = "off"; b.addEventListener("click", () => found.send("/api/cancel", { what: "review" })); if (!found.asking) acts.append(b);
      out.push({ at: Infinity, el: li("revask", "ask", (d.asked || !d.busy) && ask(), tell && make("p", deaf ? "deaf" : "soft", tell), !d.busy && dirty() && make("p", "soft", T.foundDirty), ...(d.busy ? talk.work(talk.live(0).filter(s => s.at >= d.since), { id: 0 }, true) : []), acts) });
    }
    return out;
  },
  turn(r, on) { found.opened.set(r.id, on); if (on) talk.see = "r" + r.id; talk.draw(); },
  shut(r) { const b = make("button", "shut"); b.type = "button"; b.dataset.f = "h"; b.setAttribute("aria-expanded", false); b.append(make("b", "", T.foundTag), make("span", "", r.text)); b.addEventListener("click", () => found.turn(r, true)); return b; },
  card(r) {
    const card = make("div", "card"), head = make("header"), button = (cls, text, act, f) => { const b = make("button", cls, text); b.type = "button"; b.dataset.f = f; b.addEventListener("click", act); return b; };
    head.append(make("em", "", T.foundTag), button("link", T.fold, () => found.turn(r, false), "h")); head.lastChild.setAttribute("aria-expanded", true); card.append(head, make("p", "reply", r.text)); if (r.old) card.append(make("p", "with", T.foundOld));
    if (r.items.length) { const ol = make("ol", "points"); card.append(ol); ol.append(...r.items.map((x, i) => {
      const li = make("li", x.warn ? "warn" : ""); if (x.from !== null) { const one = x.from === x.to ? 1 : 0, b = button("when", T.span(x.from, x.to), () => found.play(Math.max(0, x.from - one), Math.min(state.frames / state.fps, x.to + one)), "i" + i); b.disabled = !state.live; li.append(b); }
      li.append(make("p", "", x.text)); return li;
    })); }
    if (r.suggest.length) { const ol = make("ol"); card.append(make("h2", "", T.foundHead), ol); ol.append(...r.suggest.map((tip, i) => {
      const li = make("li", "tip"), acts = make("div", "acts"), ok = found.open(tip), saved = ok && found.is(tip, found.saved), on = ok && !saved && found.is(tip, id => values[id]);
      li.append(make("h3", "", tip.label), make("p", "", tip.why)); if (ok && !saved && !on && tip.values["@camera"]) { const n = Math.max(way.differ(tip.values["@camera"], values["@camera"]), way.differ(values["@camera"], tip.values["@camera"])); if (n) li.append(make("p", "with", T.tipMoves(n))); } if (!ok || saved || on) li.append(make("p", "state", ok ? saved ? T.tipSaved : T.tipOn : T.tipLocked));
      const play = button("", T.tipPlay, () => found.play(tip.from, tip.to), "p" + i); play.disabled = !state.live;
      if (on) { const b = button("go", saving ? T.saving : T.save, save, "t" + i); b.disabled = saving; acts.append(b, play, button("", T.tipBack, () => found.set(Object.fromEntries(Object.keys(tip.values).map(id => [id, found.saved(id)]))), "b" + i)); }
      else if (saved) acts.append(play);
      else if (ok) acts.append(button("go", T.tipTry, () => { found.set(tip.values); if (state.live) found.play(tip.from, tip.to); }, "t" + i));
      li.append(acts); return li;
    })); }
    return card;
  },
};
$("foundask").innerHTML = icon("M2.500 10S5.500 5 10 5s7.500 5 7.500 5-3 5-7.500 5-7.500-5-7.500-5ZM10 7.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400"); $("foundask").append(make("span", "", T.foundAsk)); $("foundask").title = T.foundLead;
$("foundask").addEventListener("click", () => found.ask());
