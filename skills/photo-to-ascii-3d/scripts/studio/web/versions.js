"use strict";
/* The tab "Versions": the scene saved under a name, any number of times. A version can be opened to go on from there, set
   beside the scene as it is now, renamed and deleted. Each change is also recorded by itself for a while, below. */

const vers = {
  data: null, drawn: "", busy: "", sure: null, naming: null, trash: null, pics: new Map(), fetching: false,

  get: id => vers.data?.list.find(v => v.id === id),
  name: v => v.auto ? vers.changed(v.auto) || T.verWhy[v.auto.why](vers.span(v.auto.ids)) : v.name || (v.first ? T.verFirst : T.verNo(v.no)),
  changed(a) { const n = x => typeof x === "number" ? String(+x.toFixed(2)) : null; return a.changes.map(c => c.id === "@camera" ? T.way : n(c.before) && n(c.after) ? `${c.label} ${n(c.before)} → ${n(c.after)}` : c.label).join(", "); },
  span(ids) {                                                   // 1, 2, 3, 5 -> 1–3, 5
    const runs = []; for (const n of [...ids].sort((a, b) => a - b)) { const r = runs.at(-1); if (r && n === r[1] + 1) r[1] = n; else runs.push([n, n]); }
    return runs.map(([a, b]) => a === b ? a : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(", ");
  },
  when(at) { const d = new Date(at * 1000), now = new Date(); return d.toLocaleString(ko ? "ko" : "en", { ...(d.toDateString() === now.toDateString() ? {} : { month: "short", day: "numeric" }), hour: "numeric", minute: "2-digit" }); },

  told(d) {                                                     // from every look at the server's state
    if (JSON.stringify(d) === JSON.stringify(vers.data)) return; vers.data = d;
    if (versus && !vers.get(versus)) { versus = null; viewAs("now"); } vers.show();
  },

  /* ---- what the user does ---- */

  async ask(what, body) {
    if (vers.busy) return null; vers.busy = what; vers.show(); let s = null;
    try { s = await api("/api/versions", body); note("versions", ""); } catch (e) { note("versions", say(e)); setTimeout(() => note("versions", ""), 10000); }
    vers.busy = ""; if (s) { vers.data = s.versions; memo.told(s.notes, s.listening); } vers.drawn = ""; vers.show(); return s;
  },
  async save() {
    if (vers.busy || saving) return; if (dirty()) { await save(); if (dirty()) return; }
    const s = await vers.ask("save", { do: "save", name: $("vername").value }); if (!s) return; $("vername").value = ""; $("after").textContent = T.verSaved(vers.name(vers.get(s.made)));
    $("versions").scrollTop = 0;
  },
  async open(v, sure) {
    if (dirty() && !sure) { vers.sure = v.id; vers.drawn = ""; vers.show(); $("verlist").querySelector(".sure .go")?.focus(); return; }
    vers.sure = null; memo.close(true); if (memo.trial) memo.leave(false); const name = vers.name(v), s = await vers.ask(v.id, { do: "open", id: v.id }); if (!s) return;
    versus = null; for (const k of open()) values[k.id] = k.value; values["@camera"] = state.camera;      // what was being tried belonged to the other one
    load(s); found.told(s.review); video.told(s.film); $("after").textContent = T.verOpened(name);
  },
  compare(v) {
    if (versus === v.id && view !== "now") { versus = null; viewAs("now"); return vers.show(); }
    memo.close(); hint(""); if (look.on) tab(false); versus = v.id; savedFor = null; put("saved", null); viewAs("side"); vers.drawn = ""; vers.show();
  },
  async rename(v, name) { vers.naming = null; if (name.trim() === v.name && !v.auto) { vers.drawn = ""; return vers.show(); } await vers.ask("rename", { do: "rename", id: v.id, name }); },
  async remove(v) {
    const name = vers.name(v); if (!await vers.ask("delete", { do: "delete", id: v.id })) return; const t = vers.trash = { id: v.id };
    $("vergonetext").textContent = v.film ? T.verGoneFilm(name) : T.verGone(name); $("vergone").hidden = false; $("vergoneback").focus(); setTimeout(() => { if (vers.trash === t) { vers.trash = null; $("vergone").hidden = true; } }, 7000);
  },
  async back() { const t = vers.trash; if (!t) return; vers.trash = null; $("vergone").hidden = true; await vers.ask("restore", { do: "restore", id: t.id }); },
  async film(v) {
    const b = await api("/api/version-film", { id: v.id }).catch(e => { note("versions", say(e)); setTimeout(() => note("versions", ""), 8000); }); if (!b) return;
    const a = make("a"), u = URL.createObjectURL(b); a.href = u; a.download = `${state.title} - ${vers.name(v)}.mp4`.replace(/[\\/:*?"<>|]/g, " "); a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  },

  /* ---- the list ---- */

  frame: () => state.moments[Math.floor(state.moments.length * .7)],
  async pictures() {                                            // one at a time, and only while nobody waits for Blender. Each is drawn once for good
    if (vers.fetching || !state?.live) return; vers.fetching = true; const tried = new Map();
    for (let v; memo.at === "versions" && (v = vers.data.list.find(v => !v.auto && !vers.pics.has(v.id) && (tried.get(v.id) || 0) < 3));) {
      if (!v.shots.includes(vers.frame()) && (!memo.quiet() || vers.busy)) { await new Promise(r => setTimeout(r, 300)); continue; }
      try { const b = await api("/api/version-picture", { id: v.id, frame: vers.frame(), small: true }); vers.pics.set(v.id, URL.createObjectURL(b)); vers.drawn = ""; vers.show(); }
      catch (e) { tried.set(v.id, (tried.get(v.id) || 0) + (e.code === "interrupted" ? .1 : 1)); await new Promise(r => setTimeout(r, 400)); }
    }
    vers.fetching = false;
  },
  card(v) {
    const li = make("li", "ver" + (v.same ? " same" : "")), side = make("div"), name = vers.name(v), off = !!vers.busy, link = (cls, text, act, label) => { const b = make("button", cls, text); b.type = "button"; b.disabled = off; b.dataset.f = v.id + text; if (label) b.setAttribute("aria-label", `${text}: ${label}`); b.addEventListener("click", act); return b; };
    if (!v.auto) { const pic = link("pic", "", () => vers.compare(v)), i = make("img"); pic.setAttribute("aria-label", `${T.verCompare}: ${name}`); i.alt = ""; i.style.aspectRatio = state.size.join("/"); if (vers.pics.has(v.id)) i.src = vers.pics.get(v.id); pic.append(i); pic.disabled = off || v.same || !state.live; li.append(pic); }
    if (vers.naming === v.id) {
      const f = make("input"); f.type = "text"; f.maxLength = 60; f.value = v.name; f.placeholder = v.auto ? T.verName : name; f.setAttribute("aria-label", T.verRename); let done = false; const end = keep => { if (done) return; done = true; if (keep && (f.value.trim() || !v.auto)) vers.rename(v, f.value); else { vers.naming = null; vers.drawn = ""; vers.show(); } };
      f.addEventListener("keydown", e => { if (e.isComposing) return; if (e.key === "Enter") end(true); else if (e.key === "Escape") { e.stopPropagation(); end(false); } }); f.addEventListener("blur", () => end(true)); side.append(f);
    } else { const h = make("h3", "", name); if (v.same) h.append(make("b", "", T.verHere)); side.append(h); }
    side.append(make("p", "", [v.notes.length ? T.verNotes(vers.span(v.notes)) : "", vers.when(v.at)].filter(Boolean).join(", ")));
    if (vers.sure === v.id) {
      const q = make("div", "sure"), acts = make("div", "acts"); q.append(make("p", "", T.verLose)); acts.append(link("go", T.verOpenYes, () => vers.open(v, true)), link("", T.drop, () => { vers.sure = null; vers.drawn = ""; vers.show(); })); q.append(acts); side.append(q);
    } else {
      const acts = make("div", "acts"), more = acts;
      if (!v.same) acts.append(link("", vers.busy === v.id ? T.verOpening : T.verOpen, () => vers.open(v), name)); if (!v.same && state.live) { const on = versus === v.id && view !== "now", b = link("", on ? T.verCompareEnd : T.verCompare, () => vers.compare(v), name); b.setAttribute("aria-pressed", on); acts.append(b); }
      if (v.film) more.append(link("link", T.verFilm, () => vers.film(v), name));
      /* a record that is the scene as it is: "Save this state" above does the very same */
      if (!v.auto || !v.same || dirty()) more.append(link("link", v.auto ? T.verKeep : T.verRename, () => { vers.naming = v.id; vers.drawn = ""; vers.show(); const f = $("versions").querySelector("li input"); f?.focus(); f?.select(); }, name)); if (v.auto || vers.data.list.filter(v => !v.auto).length > 1) more.append(link("link", T.removeYes, () => vers.remove(v), name));
      side.append(acts);
    }
    li.append(side); return li;
  },
  show() {
    const d = vers.data; if (!d || !state) return; if (memo.at === "versions") vers.pictures(); if (vers.naming && $("versions").contains(document.activeElement) && document.activeElement.tagName === "INPUT" && document.activeElement !== $("vername")) return;
    const lost = dirty(), now = JSON.stringify([d.at, d.list.map(v => ({ ...v, shots: 0 })), vers.busy, vers.sure, vers.naming, versus, view, saving, lost, state.live, state.size]); if (now === vers.drawn) return; vers.drawn = now;
    const at = vers.get(d.at), same = d.list.find(v => v.same && !v.auto) || d.list.find(v => v.same), at0 = document.activeElement?.closest?.("#versions")?.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    $("vernow").textContent = lost ? T.verDirty : same ? T.verSame(vers.name(d.at === same.id || !at?.same ? same : at)) : at ? T.verSince(vers.name(at)) : T.verNever;
    $("versave").disabled = !!vers.busy || saving; $("versave").textContent = vers.busy === "save" || saving ? T.saving : T.verSave;
    const named = d.list.filter(v => !v.auto), autos = d.list.filter(v => v.auto); $("verlist").replaceChildren(...named.map(vers.card)); $("verautos").hidden = !autos.length; $("verautohead").replaceChildren(make("b", "", T.verAutos), make("span", "", String(autos.length))); $("verautolist").replaceChildren(...autos.map(vers.card));
    if (at0) [...$("versions").querySelectorAll("[data-f]")].find(b => b.dataset.f === at0)?.focus({ preventScroll: true });
  },
};
tip("verlead", T.verLead); $("vername").placeholder = T.verName; $("vername").setAttribute("aria-label", T.verName); $("verautonote").textContent = T.verAutoNote; $("vergoneback").textContent = T.removeUndo;
$("vernew").addEventListener("submit", e => { e.preventDefault(); vers.save(); }); $("vergoneback").addEventListener("click", () => vers.back());
