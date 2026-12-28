"use strict";
/* The motion of a first version, played in the place of the large picture: the rough video of run.py previz */
const C = ko ? { play: "움직임 재생", pause: "멈춤", at: "재생 위치", rough: "거친 미리보기", failed: "영상을 열지 못했어요" }
             : { play: "Play the motion", pause: "Pause", at: "Position", rough: "Rough preview", failed: "The video could not be opened" };
const SIGN = { play: "M6.500 4l9.500 6-9.500 6z", pause: "M6 4.500h2.500v11H6zM11.500 4.500H14v11h-2.500z" };
const clip = {
  key: "", body: null, second: 0, loading: false, video: null, big: null, bar: null, moved: () => {},

  /* figure: the one with the large picture. key: which video, empty for none. second: the moment of the picture that is shown */
  set(figure, key, body, second) {
    if (key !== clip.key || clip.bar && clip.bar.parentNode !== figure) { clip.drop(); clip.key = key; if (key) clip.build(figure, body); }
    if (key && !clip.showing()) { clip.second = second; clip.draw(); }
  },
  showing: () => !!clip.video && !clip.video.hidden,
  sign(b, name) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 20 20"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", SIGN[name]); s.append(p); b.replaceChildren(s); b.title = C[name]; b.setAttribute("aria-label", C[name]); },
  build(figure, body) {
    const v = make("video"), big = make("button", "playbig"), bar = make("div", "playbar"), small = make("button", "icon"), at = make("input"), time = make("span");
    v.hidden = true; v.muted = v.playsInline = true; big.type = small.type = "button"; at.type = "range"; at.min = 0; at.max = 1; at.step = "any"; at.value = 0; at.setAttribute("aria-label", C.at); at.disabled = true;
    clip.sign(big, "play"); bar.append(small, at, time); figure.classList.add("moves"); figure.append(v, big, bar); Object.assign(clip, { body, video: v, big, bar });
    for (const b of [big, small, v]) b.addEventListener("click", clip.toggle);
    at.addEventListener("input", () => { v.currentTime = +at.value; });
    for (const e of ["play", "pause", "timeupdate", "seeked", "loadedmetadata", "ended"]) v.addEventListener(e, clip.draw);
    v.addEventListener("error", () => { if (clip.video === v && v.src) clip.fail(); });
  },
  drop() {
    if (clip.video) { clip.video.pause(); if (clip.video.src) URL.revokeObjectURL(clip.video.src); clip.video.parentNode?.classList.remove("moves"); for (const e of [clip.video, clip.big, clip.bar]) e.remove(); }
    Object.assign(clip, { key: "", video: null, big: null, bar: null, loading: false, second: 0 });
  },
  fail() { clip.loading = false; clip.still(); note(C.failed); setTimeout(() => note(""), 8000); },
  async toggle() {
    const v = clip.video; if (!v || clip.loading) return;
    if (!v.src) {
      clip.loading = true; clip.draw();
      try { const b = await api("/api/clip", clip.body); if (clip.video !== v) return; v.src = URL.createObjectURL(b); await new Promise((ok, no) => { v.addEventListener("loadeddata", ok, { once: true }); v.addEventListener("error", no, { once: true }); }); } catch { if (clip.video === v) { v.removeAttribute("src"); clip.fail(); } return; }
      if (clip.video !== v) return; clip.loading = false;
    }
    if (v.hidden) { v.currentTime = clip.started ? Math.min(clip.second, v.duration - .1) : 0; clip.started = true; v.hidden = false; clip.moved(); }      // from the start the first time, later from the picture that was chosen
    else if (v.ended) v.currentTime = 0;
    if (v.paused) v.play().catch(() => {}); else v.pause();
    clip.draw();
  },
  still() { if (clip.video) { clip.video.pause(); clip.video.hidden = true; clip.draw(); } },      // back to the sharp picture
  draw() {
    const v = clip.video; if (!v) return; const on = !v.hidden, going = on && !v.paused && !v.ended, [small, at, time] = clip.bar.children, t = on ? v.currentTime : clip.second, whole = v.duration || 0;
    if (small.dataset.is !== String(going)) { small.dataset.is = going; clip.sign(small, going ? "pause" : "play"); }
    clip.big.hidden = going; clip.big.classList.toggle("wait", clip.loading); at.disabled = !on; if (whole) at.max = whole; at.value = whole ? t : 0; at.style.setProperty("--p", whole ? t / whole * 100 + "%" : "0%");
    time.textContent = whole ? `${t.toFixed(1)} / ${F.s(whole)}` : F.s(t);
  },
};
addEventListener("keydown", e => { if (e.key === " " && clip.video && !e.target.closest("textarea, input, button, summary, a")) { e.preventDefault(); clip.toggle(); } });
