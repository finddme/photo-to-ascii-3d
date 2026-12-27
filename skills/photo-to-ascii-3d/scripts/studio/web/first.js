"use strict";
/* a new project: the photo and what should happen in the video, and then what became of it until there is a scene to open */
const F = ko ? {
  name: "새 프로젝트", ask: "영상에서 무슨 일이 일어나면 좋을까요?", tip: "비워 두면 AI가 움직임을 몇 가지 제안해요.", ideas: ["천천히, 조용하게", "날씨가 바뀌게", "불이 하나씩 켜지게"], field: "원하는 장면을 적어 주세요",
  keeps: "사진은 이 컴퓨터에만 저장되고, 위치 정보는 지워요. 장면을 만들 때 Claude Code가 사진을 읽어요.", other: "다른 사진", start: "시작", starting: "시작하는 중…",
  none: "적은 내용이 없어서 AI가 움직임을 제안해요.", sent: "사진을 보냈어요", reading: "Claude Code가 첫 버전을 만드는 중", waits: "Claude Code가 받기를 기다리는 중", scene: "첫 장면이 되면 여기에 스튜디오가 열려요",
  where: "움직임과 첫 장면에 대한 질문은 Claude Code에서 해요.", deaf: "연결된 Claude Code가 없어요. Claude Code에서 “스튜디오에서 새 프로젝트 확인해 줘”라고 말하면 이 사진을 받아요.",
  silent: "Claude Code가 한동안 조용해요. 답을 기다리고 있을 수 있으니 그 창을 확인해 주세요.",
  gone: "이 사진은 이제 없어요", goneWhy: "이미 시작했거나, 하루가 지나 지워졌어요. 사진을 다시 골라 주세요.", offline: "스튜디오에 연결되지 않아요. 닫혔다면 Claude Code에서 다시 열어 달라고 하세요.", restart: "스튜디오가 업데이트됐어요. Claude Code에서 다시 시작해 주세요.",
  failed: "시작하지 못했어요: ", help: "이 화면에 대해", about: "시작을 누르면 이 폴더에 새 프로젝트가 생기고, 연결된 Claude Code가 사진을 받아 장면을 만들어요. Enter로도 시작할 수 있어요. 줄바꿈은 Shift+Enter.",
} : {
  name: "New project", ask: "What should happen in the video?", tip: "Leave it empty and the AI suggests a few motions.", ideas: ["Slow and quiet", "Weather changes", "Lights come on"], field: "Describe what you want to see",
  keeps: "The photo stays on this computer, without its location data. Claude Code reads it to build the scene.", other: "Other photo", start: "Start", starting: "Starting…",
  none: "No wishes, so the AI suggests a motion.", sent: "Photo sent", reading: "Claude Code is making the first version", waits: "Waiting for Claude Code to take it", scene: "The studio opens here once there is a scene",
  where: "Questions about the motion and the first frames are asked in Claude Code.", deaf: "Claude Code is not connected. Tell it “check the new project in the studio” and it takes this photo.",
  silent: "Claude Code has been quiet for a while. Look at its window: it may be waiting for your answer.",
  gone: "This photo is no longer here", goneWhy: "It was started already, or removed after a day. Choose the photo again.", offline: "The studio does not answer. If it was closed, ask Claude Code to open it again.", restart: "The studio was updated. Ask Claude Code to start it again.",
  failed: "It could not be started: ", help: "About this page", about: "Start makes a new project in this folder, and the connected Claude Code takes the photo and builds the scene. Enter starts too; Shift+Enter makes a new line.",
};
const chosen = location.pathname.match(/^\/new\/([^/]+)/)?.[1], KEY = "studio-wish";      // chosen, not started yet
let sending = false, was = "";
shelf.tell = (text, busy) => note(busy ? "" : text);

function note(text) { $("notice").hidden = !text; $("notice").textContent = text; }
function gone() { $("away").hidden = false; $("awayhead").textContent = F.gone; $("awaywhy").textContent = F.goneWhy; $("awayhere").hidden = true; $("awayall").textContent = SAY.all; }
async function shot(blob) {
  const img = $("shot"); img.src = URL.createObjectURL(blob); await img.decode().catch(() => {});
  if (img.naturalWidth) $("glow").getContext("2d").drawImage(img, 0, 0, 24, 15);
}

/* ---- before "Start" ---- */

const wish = $("wish");
function grow() { wish.style.height = ""; wish.style.height = Math.min(220, wish.scrollHeight + 2) + "px"; }
function typed() { sessionStorage.setItem(KEY, wish.value); grow(); }
async function start() {
  if (sending) return;
  sending = true; $("start").disabled = true; $("start").textContent = F.starting; note("");
  try {
    const r = await api("/api/start", { photo: chosen, wish: wish.value });
    sessionStorage.removeItem(KEY); location.replace("/p/" + encodeURIComponent(r.project) + "/");
  } catch (e) {
    sending = false; $("start").disabled = false; $("start").textContent = F.start;
    if (e.code === "no-photo") gone(); else note(e.code ? F.failed + (e.detail || e.code) : F.offline);
  }
}
async function before() {
  $("wishing").hidden = $("wishline").hidden = false;
  $("wishq").textContent = F.ask; $("wishtip").textContent = F.tip; $("keeps").textContent = F.keeps; $("other").textContent = F.other; $("start").textContent = F.start;
  wish.placeholder = F.field; wish.setAttribute("aria-label", F.ask); wish.value = sessionStorage.getItem(KEY) || ""; grow();
  for (const t of F.ideas) {
    const b = make("button", "", t); b.type = "button"; $("ideas").append(b);
    b.addEventListener("click", () => { const v = wish.value.trim(); if (!v.includes(t)) wish.value = v ? v + (/[.,!?]$/.test(v) ? " " : ", ") + t : t; typed(); wish.focus(); });
  }
  wish.addEventListener("input", typed);
  wish.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); start(); } });
  $("start").addEventListener("click", start); $("other").addEventListener("click", () => shelf.pick());
  shelf.drops(shelf.tell);
  try { await shot(await api("/api/chosen", { photo: chosen })); wish.focus(); } catch (e) { if (e.code === "no-photo") gone(); else note(F.offline); }
}

/* ---- after it ---- */

function after(s) {
  const first = s.entries.find(e => e.kind === "photo") || {}, now = JSON.stringify([s.entries, s.read, s.listening]);
  if (now === was) return; was = now;
  $("going").hidden = false; $("wished").textContent = first.wish || F.none; $("wished").classList.toggle("none", !first.wish);
  $("stages").replaceChildren(make("li", "ok", F.sent), make("li", "on", s.read ? F.reading : F.waits), make("li", "", F.scene));
  const deaf = !s.listening; $("where").textContent = deaf ? s.read ? F.silent : F.deaf : F.where; $("where").classList.toggle("bad", deaf);
}
async function poll() {
  let text = "";
  try {
    const s = await api("/api/first", { project });
    if (!s.going) return location.reload();                      // there is a scene: the studio comes up at this address
    after(s);
    if (s.updated) text = F.restart; else if (s.version !== document.querySelector('meta[name="studio-version"]').content) return location.reload();
  } catch (e) { if (e.code === "no-project") return shelf.away(e); text = F.offline; }
  note(text); setTimeout(poll, 1500);
}

document.title = F.name + " – Studio"; $("firsthead").textContent = $("projname").textContent = F.name; $("shelfhelp").textContent = F.about; helpBox(F.help);
addEventListener("keydown", e => { if (e.key === "Escape") help(false); });
if (chosen) before(); else { poll(); api("/api/chosen", { project }).then(shot).catch(() => {}); shelf.drops(null); }
