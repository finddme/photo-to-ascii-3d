"use strict";
/* The button that makes the finished video: says how long it takes, asks the agent (or, when only the look of the characters
   changed, lets the studio do it), and then shows how far it is. */

const video = {
  data: null, asking: false,

  told(d) {                                                     // from every look at the server's state
    const was = video.data; video.data = d; if (JSON.stringify(d) === JSON.stringify(was)) return;
    if (was && ["waiting", "busy"].includes(was.state) && d.state === "done" && memo.at !== "wishes") $("after").textContent = T.makeDone(d.file);
    video.show(); talk.draw();
  },
  long(s) {                                                     // rounded: it is a guess
    const m = s / 60; if (m < 1.5) return T.makeMin(1); const r = m < 10 ? Math.round(m) : m < 60 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10; return r < 60 ? T.makeMin(r) : T.makeHour(Math.floor(r / 60), r % 60);
  },
  share: d => Math.min(99, Math.floor(d.ready / d.frames * 100)),
  going: d => d.state === "waiting" || d.state === "busy",

  lines(d) {
    const quick = state.restyle, open = memo.live().length;
    if (d.state === "waiting") return [memo.listening || memo.live().some(talk.at) ? T.makeWaits : T.deaf];
    if (d.state === "busy") return [d.ready ? d.ready < d.frames ? T.makeAt(d.ready, d.frames) : T.makeLast : T.makeBusy, d.left ? T.makeLeft(video.long(d.left)) : ""];
    return [d.state === "stopped" ? T.makeStopped : "", d.fresh ? T.makeFresh(d.file) : "", quick ? T.makeQuick : d.seconds ? T.makeTime(video.long(d.seconds)) : T.makeUnknown, dirty() ? T.makeDirty : "", open ? T.makeOpen(open) : ""];
  },
  show() {
    const d = video.data; if (!d || !state) return; const going = video.going(d), job = jobSeen === "running";
    $("make").textContent = d.state === "busy" && d.ready ? T.makeShare(video.share(d)) : d.state === "waiting" ? T.makeWait : going || job ? T.makeOn : T.make; $("make").classList.toggle("on", going || job);
    if ($("maker").hidden) return;
    $("makerhead").textContent = T.makeHead((state.frames / state.fps).toFixed(state.frames % state.fps ? 1 : 0), state.frames);
    $("makertext").replaceChildren(...(job ? [T.running] : video.lines(d)).filter(Boolean).map(t => make("p", "", t)));
    $("makego").hidden = $("makeno").hidden = going || job; $("makego").disabled = video.asking; $("makego").textContent = video.asking ? T.sending : T.makeGo;
  },
  open(on = $("maker").hidden) { $("maker").hidden = !on; $("make").setAttribute("aria-expanded", on); video.show(); if (on && !$("makego").hidden) $("makego").focus({ preventScroll: true }); },
  async go() {
    if (video.asking) return; video.asking = true; video.show();
    try {
      if (state.restyle) { await api("/api/restyle", {}); jobSeen = "running"; $("after").textContent = T.running; } else video.told((await api("/api/film", {})).film);
      note("make", "");
    } catch (e) { note("make", say(e)); setTimeout(() => note("make", ""), 8000); }
    video.asking = false; video.show();
  },
};
$("make").addEventListener("click", () => video.open()); $("makego").addEventListener("click", () => video.go()); $("makeno").addEventListener("click", () => { video.open(false); $("make").focus(); });
$("maker").addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); video.open(false); $("make").focus(); } });
addEventListener("pointerdown", e => { if (!e.target.closest("#maker, #make")) video.open(false); }, true);
$("make").textContent = T.make; $("makeno").textContent = T.drop;
