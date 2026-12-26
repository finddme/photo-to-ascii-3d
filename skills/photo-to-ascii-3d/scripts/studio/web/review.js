"use strict";
/* What the agent found in the scene that was saved: remarks about moments, which play when clicked, and suggestions.
   Trying a suggestion only moves the page's values, so it can be played, undone and saved like any other change. */

const found = {
  data: null, news: false, drawn: "",

  told(d) {                                                     // from every look at the server's state
    if (JSON.stringify(d) === JSON.stringify(found.data)) return;
    const at = found.data?.last?.at, first = !found.data; found.data = d;
    if (d?.last && !d.last.old && d.last.at !== at) { if (memo.at !== "found" && localStorage.getItem("studio-read") !== String(d.last.at)) { found.news = true; if (!first) $("after").textContent = T.foundNew; } }
    memo.sides(); found.show(); talk.draw();
  },
  read() { found.news = false; if (found.data?.last) localStorage.setItem("studio-read", found.data.last.at); found.show(); },

  open: tip => Object.keys(tip.values).every(id => id === "@camera" ? !state.camera_lock : state.knobs.some(k => k.id === id && !k.locked)),
  saved: id => id === "@camera" ? state.camera : state.knobs.find(k => k.id === id).value,
  is: (tip, of) => Object.entries(tip.values).every(([id, v]) => JSON.stringify(of(id)) === JSON.stringify(v)),
  set(to) {                                                     // one step of undo, like a value moved by hand
    values = { ...values, ...structuredClone(to) }; $("after").textContent = ""; settle(); rows(); refresh(false);
  },
  async ask() {
    if (found.asking) return; found.asking = true; found.show();
    try { const s = await api("/api/ask-review", {}); note("found", ""); found.told(s.review); } catch (e) { note("found", say(e)); setTimeout(() => note("found", ""), 8000); }
    found.asking = false; found.show();
  },
  work() {                                                      // what the agent does for the review, as in the talk
    const d = found.data; $("foundwork").hidden = !d?.busy; if (d?.busy) $("foundwork").replaceChildren(...talk.work(talk.live(0).filter(s => s.at >= d.since), { id: 0 }, true)); else $("foundwork").replaceChildren();
  },
  play(a, b) { const f = way.frameOf(a); watch(f, Math.min(state.frames, Math.max(f + 1, way.frameOf(b)))); },

  show() {
    const d = found.data; if (!d || !state) return;
    const now = JSON.stringify([d, values, state.camera, state.knobs, saving, found.asking, memo.listening, memo.live().some(talk.at)]); if (now === found.drawn) return; found.drawn = now;
    const r = d.last, button = (cls, text, act) => { const b = make("button", cls, text); b.type = "button"; b.addEventListener("click", act); return b; };
    const waits = d.waiting || found.asking, helping = memo.live().some(talk.at) || memo.listening === "busy", deaf = d.waiting && !memo.listening && !helping, tell = waits ? deaf ? T.deaf : helping ? T.foundQueue : "" : dirty() && !d.busy ? T.foundDirty : "";
    tip("foundlead", d.busy ? T.foundBusy : r?.old ? T.foundOld : T.foundLead, d.busy || r?.old); $("foundlead").classList.toggle("bad", !!r?.old && !d.busy);
    $("foundask").textContent = d.busy ? T.foundAsks[2] : waits ? T.foundAsks[1] : T.foundAsks[0]; $("foundask").disabled = d.busy || waits; $("foundoff").hidden = !(d.busy || d.waiting);
    $("foundnote").textContent = tell; $("foundnote").hidden = !tell; $("foundnote").classList.toggle("bad", !!deaf); found.work();
    for (const id of ["foundtext", "founditems", "foundtips"]) $(id).hidden = !r; $("foundhead").hidden = !r?.suggest.length; if (!r) return;
    $("foundhead").textContent = T.foundHead; $("foundtext").textContent = r.text; $("found").classList.toggle("old", r.old || d.busy);
    $("founditems").replaceChildren(...r.items.map(x => {
      const li = make("li", x.warn ? "warn" : ""); if (x.from !== null) { const b = button("when", T.span(x.from, x.to), () => found.play(Math.max(0, x.from - (x.from === x.to ? 1 : 0)), Math.min(state.frames / state.fps, x.to + (x.from === x.to ? 1 : 0)))); b.disabled = !state.live; li.append(b); }
      li.append(make("p", "", x.text)); return li;
    }));
    $("foundtips").replaceChildren(...r.suggest.map(tip => {
      const li = make("li", "tip"), acts = make("div", "acts"), ok = found.open(tip), saved = ok && found.is(tip, found.saved), on = ok && !saved && found.is(tip, id => values[id]);
      li.append(make("h3", "", tip.label), make("p", "", tip.why)); if (ok && !saved && !on && tip.values["@camera"]) { const n = Math.max(way.differ(tip.values["@camera"], values["@camera"]), way.differ(values["@camera"], tip.values["@camera"])); if (n) li.append(make("p", "with", T.tipMoves(n))); } if (!ok || saved || on) li.append(make("p", "state", ok ? saved ? T.tipSaved : T.tipOn : T.tipLocked));
      const play = button("", T.tipPlay, () => found.play(tip.from, tip.to)); play.disabled = !state.live;
      if (on) { const b = button("go", saving ? T.saving : T.save, save); b.disabled = saving; acts.append(b, play, button("", T.tipBack, () => found.set(Object.fromEntries(Object.keys(tip.values).map(id => [id, found.saved(id)]))))); }
      else if (saved) acts.append(play);
      else if (ok) acts.append(button("go", T.tipTry, () => { found.set(tip.values); if (state.live) found.play(tip.from, tip.to); }));
      li.append(acts); return li;
    }));
  },
};
$("foundask").addEventListener("click", () => found.ask());
$("foundoff").textContent = T.foundOff; $("foundoff").addEventListener("click", async () => { try { found.told((await api("/api/cancel", { what: "review" })).review); $("foundask").focus(); } catch (e) { note("found", say(e)); setTimeout(() => note("found", ""), 8000); } });
