"use strict";
/* a new project: the photo and what should happen in the video, and then what became of it until there is a scene to open */
const F = ko ? {
  name: "새 프로젝트", ask: "영상에서 무슨 일이 일어나면 좋을까요?", tip: "비워 두면 AI가 움직임을 몇 가지 제안해요.", ideas: ["천천히, 조용하게", "날씨가 바뀌게", "불이 하나씩 켜지게"], field: "원하는 장면을 적어 주세요",
  keeps: "사진은 이 컴퓨터에만 저장되고, 위치 정보는 지워요. 장면을 만들 때 Claude Code가 사진을 읽어요.", other: "다른 사진", start: "시작", starting: "시작하는 중…",
  sent: "사진을 보냈어요", said: "답을 보냈어요", waits: "Claude Code가 받기를 기다리는 중", reading: "사진을 읽고 움직임을 구상하는 중", building: "장면 만들기", changing: "장면 고치기", comparing: "사진과 비교하기", drawing: "첫 화면 그리기", part: d => `${d.of}장 중 ${d.done}장`, opening: "스튜디오를 준비하는 중", behind: { previz: "뒤에서 움직임 미리보기를 만드는 중", test: "뒤에서 첫 화면을 그리는 중" },
  soFar: { color: "지금까지의 장면", clay: "지금까지의 장면, 색 없이", frame: "시험 화면" }, addField: "만드는 동안 보탤 말을 적어 주세요", earlier: n => `앞선 작업 ${n}개`, way: "고른 움직임, 대략의 길",
  nextPlan: "움직임 고르기", nextFrames: "첫 화면 확인하기", nextStudio: "여기에 스튜디오가 열려요", where: "물어볼 것이 생기면 여기에 나와요. 권한과 설치는 Claude Code에서 물어요.",
  auto: "알아서 정하기", or: "사진에서 눌러도 돼요.", heroField: "사진 속 다른 것이면 적어 주세요", use: "이대로 하기", useNote: "이대로, 적은 내용도 함께", mine: w => `추천: ${w}`, motionField: "계획에 덧붙일 말이나 다른 움직임을 적어 주세요", sendOwn: "다른 움직임으로 보내기", beats: { start: "시작", move: "이동", event: "사건" },
  form: { shape: "비율", seconds: "길이", loop: "반복" }, off: "끔", on: "켬", s: n => `${Math.round(n * 10) / 10}초`, made: "사진에 없어서 지어낸 것:", right: "이 방향이 맞나요?", ok: "좋아요", okNote: "좋아요, 적은 내용도 함께", change: "바꿀 게 있어요", framesField: "무엇이 달라야 하나요?", framesNext: t => `이제 스튜디오에서 다듬거나 영상을 만들 수 있어요${t ? ` (영상은 ${t})` : ""}. 영상은 따로 시작하기 전에는 만들지 않아요.`,
  photo: "원본 사진", version: "첫 버전", send: "보내기", sendingIt: "보내는 중…", again: "질문이 그사이 바뀌었어요. 새 질문을 확인해 주세요.", time: (h, m) => h ? `약 ${h}시간${m ? ` ${m}분` : ""}` : `약 ${m}분`, deaf: "연결된 Claude Code가 없어요. Claude Code에서 “스튜디오에서 새 프로젝트 확인해 줘”라고 말하면 이 사진을 받아요.",
  silent: "Claude Code가 한동안 조용해요. 답을 기다리고 있을 수 있으니 그 창을 확인해 주세요.",
  gone: "이 사진은 이제 없어요", goneWhy: "이미 시작했거나, 하루가 지나 지워졌어요. 사진을 다시 골라 주세요.", offline: "스튜디오에 연결되지 않아요. 닫혔다면 Claude Code에서 다시 열어 달라고 하세요.", restart: "스튜디오가 업데이트됐어요. Claude Code에서 다시 시작해 주세요.",
  failed: "보내지 못했어요: ", help: "이 화면에 대해", about: "시작을 누르면 이 폴더에 새 프로젝트가 생기고, 연결된 Claude Code가 사진을 받아 장면을 만들어요. Enter로도 시작할 수 있어요. 줄바꿈은 Shift+Enter.",
} : {
  name: "New project", ask: "What should happen in the video?", tip: "Leave it empty and the AI suggests a few motions.", ideas: ["Slow and quiet", "Weather changes", "Lights come on"], field: "Describe what you want to see",
  keeps: "The photo stays on this computer, without its location data. Claude Code reads it to build the scene.", other: "Other photo", start: "Start", starting: "Starting…",
  sent: "Photo sent", said: "Answer sent", waits: "Waiting for Claude Code to take it", reading: "Reading the photo and planning motions", building: "Build the scene", changing: "Change the scene", comparing: "Compare with the photo", drawing: "Draw the first frames", part: d => `${d.done} of ${d.of}`, opening: "Getting the studio ready", behind: { previz: "Making the motion preview in the background", test: "Drawing the first frames in the background" },
  soFar: { color: "The scene so far", clay: "The scene so far, without colors", frame: "Test frame" }, addField: "Add something while it is being made", earlier: n => `${n} earlier ${n === 1 ? "step" : "steps"}`, way: "The motion you chose, roughly",
  nextPlan: "Choose the motion", nextFrames: "Review the first frames", nextStudio: "The studio opens here", where: "Questions show up here. Permissions and setup are asked in Claude Code.",
  auto: "Just decide", or: "Or click it in the photo.", heroField: "Something else in the photo?", use: "Use this plan", useNote: "Use this plan, with your note", mine: w => `My pick: ${w}`, motionField: "Add a note to the plan, or describe another motion", sendOwn: "Send as another motion", beats: { start: "Start", move: "Move", event: "Event" },
  form: { shape: "Shape", seconds: "Length", loop: "Loop" }, off: "Off", on: "On", s: n => `${Math.round(n * 10) / 10} s`, made: "The photo does not show these, so I made them up:", right: "Is this the right direction?", ok: "Looks right", okNote: "Looks right, with your note", change: "Change something", framesField: "What should be different?", framesNext: t => `Next you can adjust it or make the video${t ? ` (${t})` : ""}. The video only starts when you say so.`,
  photo: "Your photo", version: "First version", send: "Send", sendingIt: "Sending…", again: "The question changed meanwhile. Look at the new one.", time: (h, m) => h ? `about ${h} h${m ? ` ${m} min` : ""}` : `about ${m} min`, deaf: "Claude Code is not connected. Tell it “check the new project in the studio” and it takes this photo.",
  silent: "Claude Code has been quiet for a while. Look at its window: it may be waiting for your answer.",
  gone: "This photo is no longer here", goneWhy: "It was started already, or removed after a day. Choose the photo again.", offline: "The studio does not answer. If it was closed, ask Claude Code to open it again.", restart: "The studio was updated. Ask Claude Code to start it again.",
  failed: "It could not be sent: ", help: "About this page", about: "Start makes a new project in this folder, and the connected Claude Code takes the photo and builds the scene. Enter starts too; Shift+Enter makes a new line.",
};
const chosen = location.pathname.match(/^\/new\/([^/]+)/)?.[1], KEY = "studio-wish";      // chosen, not started yet
const pic = $("pic");                                            // the photo; out of the page while something else stands there
let sending = false, was = "";
shelf.tell = (text, busy) => note(busy ? "" : text);

function note(text) { $("notice").hidden = !text; $("notice").textContent = text; }
function gone() { $("away").hidden = false; $("awayhead").textContent = F.gone; $("awaywhy").textContent = F.goneWhy; $("awayhere").hidden = true; $("awayall").textContent = SAY.all; }
async function shot(blob) {
  const img = pic.querySelector("img"); img.src = URL.createObjectURL(blob); await img.decode().catch(() => {});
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
  shelf.drops(shelf.tell); wish.focus();
  try { await shot(await api("/api/chosen", { photo: chosen })); } catch (e) { if (e.code === "no-photo") gone(); else note(F.offline); }
}

/* ---- after it: what the agent is at, or its question ---- */

let now = null, asked = null, mine = {}, shots = {};               // the state shown, the open question, what is chosen but not sent, pictures of frames
const store = () => sessionStorage.setItem("studio-ask", JSON.stringify([project, asked.id, mine]));
const fig = (img, tag) => { const f = make("figure"); f.append(img, make("figcaption", "", tag)); return f; };
const press = (text, go, main) => { const b = make("button", main ? "go" : "", text); b.type = "button"; b.disabled = sending; b.addEventListener("click", go); return b; };

function after(s) {
  hear(s.live); const key = JSON.stringify([s.record, s.ask, s.read, s.listening, s.title, s.making]); now = s; if (key === was) return doing(); was = key;
  const name = s.title || F.name; $("firsthead").textContent = $("projname").textContent = name; document.title = (s.ask ? "(1) " : "") + name + " – Studio";
  $("going").hidden = false; const open = [...$("folds").children].map(d => d.open); $("folds").replaceChildren(...record.folds(s.record)); open.forEach((o, i) => { if ($("folds").children[i]) $("folds").children[i].open = o; });
  if (s.ask?.id !== asked?.id) {
    asked = s.ask; mine = {}; const typed = wish.value; wish.value = ""; seenId = ""; clip.drop(); $("stage").replaceChildren(); $("low").replaceChildren();
    if (asked) { const kept = JSON.parse(sessionStorage.getItem("studio-ask") || "[]"); mine = kept[0] === project && kept[1] === asked.id ? kept[2] : { choice: asked.pick, shape: asked.shape, seconds: asked.seconds, loop: asked.loop, frame: asked.show, text: typed }; wish.value = mine.text || ""; }
    $("stage").className = asked?.kind || "making"; if (!asked) $("stage").append(pic);
  }
  last = s.record.findLast(r => r.kind !== "wish") || {};
  $("stages").hidden = !!asked; if (!asked) $("stages").replaceChildren(...stages(s));
  const deaf = !s.listening; $("where").textContent = deaf ? s.read ? F.silent : F.deaf : F.where; $("where").classList.toggle("bad", deaf); $("where").hidden = !!asked || !deaf && steps.length > 0;
  $("asking").hidden = !asked; $("wishline").hidden = !asked && !(s.read && !(last.kind === "frames" && last.ok)); $("low").hidden = !!asked && asked.kind === "hero"; const tag = pic.querySelector("figcaption"); tag.hidden = asked?.kind !== "frames"; tag.textContent = F.photo; if (asked) pic.querySelector("svg")?.remove(); for (const b of asked?.kind === "hero" ? [] : pic.querySelectorAll(".spot")) b.remove();
  if (asked) question(); else making(); grow(); doing(); fit();
}

/* ---- while it is being made: what the agent says and does, and the scene as it grows ---- */

let last = {}, steps = [], seq = 0, drawn = "", seenId = "", held = "", count = 0;      // the last decision; steps of the agent; what is drawn of them; the picture shown, and the one the user holds on to
function hear(r) {
  if (!r) return; trace.ahead = r.now - Date.now() / 1000;
  if (r.seq < seq) { steps = []; seq = 0; } else { seq = r.seq; steps.push(...r.steps); }
}
function stages(s) {
  const at = s.making?.pictures.filter(p => p.at > last.time) || [], li = (cls, text) => make("li", cls, text), first = li("ok", last.kind === "photo" ? F.sent : F.said), build = last.kind === "motion" || last.kind === "frames" && !last.ok;
  if (!s.read) return [first, li("on", F.waits), li("", build ? F.nextFrames : last.kind === "frames" ? F.nextStudio : F.nextPlan)];
  const names = build ? [last.kind === "motion" ? F.building : F.changing, F.comparing, F.drawing] : [last.kind === "frames" ? F.opening : F.reading], on = !build ? 0 : s.making?.drawing || at.some(p => p.kind === "frame") ? 2 : at.some(p => p.kind === "color") ? 1 : 0;
  return [first, ...names.map((n, i) => {
    const e = li(i < on ? "ok" : i === on ? "on" : "", ""), t = make("time"); e.append(make("span", "", n)); if (i !== on) return e;
    if (on === 2 && s.making.drawing) e.append(make("small", "", F.part(s.making.drawing))); else { t.dataset.since = last.time; e.append(t); } return e;
  }), li("", build ? F.nextFrames : last.kind === "frames" ? F.nextStudio : F.nextPlan)];
}
function doing() {
  const b = now.making?.behind, behind = b ? F.behind[b.kind] + (b.of ? ", " + F.part(b) : "") : "", said = (now.making?.stages || []).map((x, i) => ({ kind: "text", id: "s" + i, part: 0, at: x.at, text: x.text })), since = asked ? now.record.findLast(r => r.kind !== "wish")?.time || 0 : last.time || 0;
  const mineNow = [...steps, ...said].filter(x => x.at > since - 1).sort((a, b) => a.at - b.at), key = [seq, said.length, asked?.id, now.read, since, now.record.length, behind].join(); if (key === drawn) return trace.tick(); drawn = key;
  const items = trace.join(mineNow), box = $("told"), low = box.scrollHeight - box.scrollTop - box.clientHeight < 60, all = trace.work(items, { key: "f", going: !asked && now.read && items.length > 0, code: "scene.py", empty: "", behind });
  $("before").hidden = !asked || !all.length; $("doing").hidden = !!asked;
  if (asked) { $("before").firstElementChild.textContent = L.didAll(all.length); $("before").lastElementChild.replaceChildren(...all); return; }
  const old = all.length > 16 ? all.splice(0, all.length - 12) : [];
  if (old.length) { const d = make("details", "past"); d.append(make("summary", "", F.earlier(old.length)), ...old); trace.fold(d, "old"); all.unshift(d); }
  $("doing").replaceChildren(...all); trace.tick(); if (low) box.scrollTop = box.scrollHeight;
}
function best(list) { return list[Math.min(list.length - 1, Math.floor(list.length * .7))]; }
function making() {
  $("other").hidden = true; wish.placeholder = F.addField; wish.setAttribute("aria-label", F.addField); $("start").textContent = sending ? F.sendingIt : F.send; $("start").disabled = sending || !wish.value.trim();
  const all = now.making?.pictures || []; if (all.length !== count) { count = all.length; held = ""; }       // a new one comes to the front
  const runs = [...new Set(all.filter(p => p.run).map(p => p.run))], strip = all.filter(p => !p.run || p.run === runs.at(-1) || p === best(all.filter(q => q.run === p.run))), newest = all.at(-1), show = all.find(p => p.id === held) || (newest?.run ? best(all.filter(p => p.run === newest.run)) : newest);
  let svg = pic.querySelector("svg"); const alone = !show && !!now.path; if (alone && !svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); pic.append(svg); } else if (!alone) svg?.remove();
  const tag = pic.querySelector("figcaption"); tag.hidden = !show && !alone; tag.textContent = show ? F.photo : F.way;
  if (!show) { $("low").hidden = true; return; }
  let img = $("seen"); if (!img) { img = make("img"); img.id = "seen"; img.alt = ""; img.addEventListener("load", fit); $("stage").append(fig(img, "")); }
  const cut = now.making.clip > (last.time || 0) ? now.making.clip : 0; if (cut && clip.key !== "made" + cut) held = "";
  clip.moved = making; clip.set(img.parentNode, cut ? "made" + cut : "", { project }, show.second || 0);
  img.nextSibling.textContent = clip.showing() ? C.rough : show.kind === "stage" ? show.text : F.soFar[show.kind] + (show.second === undefined ? "" : ", " + F.s(show.second));
  if (seenId !== show.id) { seenId = show.id; madeOf(show.id, false).then(u => { if (!u || seenId !== show.id || asked) return; img.src = u; img.animate?.([{ opacity: .25 }, { opacity: 1 }], 500); }); }
  $("low").hidden = strip.length < 2; const key = strip.map(p => p.id).join();
  if ($("low").dataset.of !== key || !$("low").children.length) {
    $("low").className = "strip"; $("low").dataset.of = key; $("low").replaceChildren(...strip.map(p => { const b = make("button"), i = make("img"); b.type = "button"; b.dataset.id = p.id; i.alt = ""; b.title = p.text || F.soFar[p.kind]; madeOf(p.id, true).then(u => { if (u) i.src = u; }); i.addEventListener("load", inSight); b.append(i, make("span", "", p.second === undefined || p.run !== runs.at(-1) ? "" : F.s(p.second))); b.addEventListener("click", () => { held = p.id; clip.still(); making(); fit(); }); return b; }));
  }
  for (const b of $("low").children) b.setAttribute("aria-pressed", !clip.showing() && b.dataset.id === show.id);
  inSight();
}
function inSight() { const a = $("low").querySelector("[aria-pressed=true]"), l = $("low"); if (a) l.scrollLeft = Math.max(0, a.offsetLeft - l.offsetLeft - (l.clientWidth - a.offsetWidth) / 2); }
async function madeOf(id, small) { const k = "made" + id + small; return shots[k] ||= api("/api/made-picture", { project, id, small }).then(b => URL.createObjectURL(b)).catch(() => { delete shots[k]; return ""; }); }
async function add() {
  const text = wish.value.trim(); if (sending || !text) return; sending = true; making(); note("");
  try { const s = await api("/api/wish", { project, text, after: seq }); wish.value = ""; sending = false; was = ""; after(s); } catch (e) { sending = false; making(); note(e.code ? F.failed + (e.detail || e.code) : F.offline); }
}

function question() {
  $("other").hidden = true; wish.placeholder = F[asked.kind + "Field"]; wish.setAttribute("aria-label", wish.placeholder); $("start").textContent = sending ? F.sendingIt : asked.kind === "motion" && wish.value.trim() ? F.sendOwn : F.send; $("start").disabled = sending || !wish.value.trim();
  $("asktext").textContent = asked.text; $("askmade").replaceChildren(...(asked.made_up || []).map(t => make("li", "ok", t))); $("askmade").hidden = !asked.made_up?.length; $("askdoubt").textContent = asked.doubt || ""; $("askdoubt").hidden = !asked.doubt;
  $("askform").hidden = asked.kind !== "motion"; ({ hero, motion, frames })[asked.kind]();
}

function hero() {
  $("askq").hidden = true; $("askhint").textContent = `${F.mine(asked.why)} ${F.or}`;
  $("askacts").replaceChildren(...asked.options.map((o, i) => press(o.label, () => answer({ choice: i }), i === asked.pick)), press(F.auto, () => answer({ auto: true })));
  if (!$("stage").children.length) $("stage").append(pic);
  for (const b of pic.querySelectorAll(".spot")) b.remove();
  pic.append(...asked.options.map((o, i) => {
    const b = make("button", "spot" + (i === asked.pick ? "" : " no")), [l, t, r, u] = o.box; b.type = "button"; b.disabled = sending; b.append(make("i", "", o.label)); b.setAttribute("aria-label", o.label);
    Object.assign(b.style, { left: l * 100 + "%", top: t * 100 + "%", width: (r - l) * 100 + "%", height: (u - t) * 100 + "%" }); b.addEventListener("click", () => answer({ choice: i })); return b;
  }).sort((a, b) => parseFloat(b.style.width) * parseFloat(b.style.height) - parseFloat(a.style.width) * parseFloat(a.style.height)));      // a small one inside a large one stays within reach
}

function motion() {
  const o = asked.options[mine.choice] || asked.options[asked.pick], set = (k, v) => { mine[k] = v; store(); question(); fit(); };
  $("askq").hidden = false; $("askq").textContent = o.label; $("askform").textContent = record.form(mine); $("askhint").textContent = "";
  $("askacts").replaceChildren(press(wish.value.trim() ? F.useNote : F.use, () => answer({ choice: mine.choice }), true), press(F.auto, () => answer({ auto: true })));
  if (!$("stage").children.length) $("stage").append(...asked.options.map((o, i) => {
    const b = make("button", "plan"), map = make("div", "map"), img = make("img"), dl = make("dl"); b.type = "button"; b.setAttribute("role", "radio"); img.alt = ""; img.src = pic.querySelector("img").src;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); map.append(img, svg); dl.append(...["start", "move", "event"].flatMap(k => [make("dt", "", F.beats[k]), make("dd", "", o[k])]));
    b.append(map, make("h2", "", o.label), dl, make("p", "", i === asked.pick ? F.mine(asked.why) : o.note)); b.addEventListener("click", () => set("choice", i)); return b;
  }));
  $("stage").setAttribute("role", "radiogroup"); [...$("stage").children].forEach((b, i) => b.setAttribute("aria-checked", i === mine.choice));
  const row = (k, all) => { const l = make("div", "opt"), c = make("div", "choice"); c.setAttribute("role", "radiogroup"); c.setAttribute("aria-label", F.form[k]); c.append(...all.map(([v, t]) => { const b = make("button", "", t); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", mine[k] === v); b.addEventListener("click", () => { set(k, v); [...$("low").querySelectorAll("button")].find(x => x.textContent === t && x.getAttribute("aria-checked") === "true")?.focus(); }); return b; })); l.append(make("span", "", F.form[k]), c); return l; };
  $("low").className = "form"; $("low").replaceChildren(row("shape", ["9:16", "1:1", "16:9"].map(v => [v, v])), row("seconds", [8, 12, 16].map(v => [v, F.s(v)])), row("loop", [[false, F.off], [true, F.on]]));
}

async function shotOf(f, small) { const k = [asked.id, f, small].join(); return shots[k] ||= api("/api/ask-picture", { project, ask: asked.id, frame: f, small }).then(b => URL.createObjectURL(b)).catch(() => { delete shots[k]; return ""; }); }
function frames() {
  const m = asked.render && Math.round(asked.render / 60 / (asked.render > 5400 ? 10 : 1)) * (asked.render > 5400 ? 10 : 1), at = asked.frames.find(f => f.frame === mine.frame)?.at;
  $("asktext").textContent = asked.text + (asked.made_up.length ? "\n\n" + F.made : "");
  $("askq").hidden = false; $("askq").textContent = F.right; $("askhint").textContent = F.framesNext(m ? F.time(Math.floor(m / 60), m % 60) : "");
  $("askacts").replaceChildren(press(wish.value.trim() ? F.okNote : F.ok, () => answer({ ok: true }), true), press(F.change, () => wish.focus()));
  if (!$("stage").children.length) { const img = make("img"); img.id = "seen"; img.alt = ""; img.addEventListener("load", fit); $("stage").append(pic, fig(img, "")); }
  const img = $("seen"), id = asked.id, f = mine.frame, tag = img.nextSibling; clip.moved = frames; clip.set(img.parentNode, asked.clip ? "ask" + id : "", { project, ask: id }, at); tag.textContent = clip.showing() ? C.rough : `${F.version}, ${F.s(at)}`; shotOf(f, false).then(u => { if (u && asked?.id === id && mine.frame === f && img.src !== u) img.src = u; });
  if ($("low").className !== "strip" || !$("low").children.length || $("low").dataset.of) {
    $("low").className = "strip"; delete $("low").dataset.of; $("low").replaceChildren(...asked.frames.map(f => { const b = make("button"), i = make("img"); b.type = "button"; b.dataset.frame = f.frame; i.alt = ""; shotOf(f.frame, true).then(u => { if (u) i.src = u; }); b.append(i, make("span", "", F.s(f.at))); b.addEventListener("click", () => { mine.frame = f.frame; clip.still(); store(); question(); }); return b; }));
  }
  for (const b of $("low").children) b.setAttribute("aria-pressed", !clip.showing() && +b.dataset.frame === mine.frame);
}

function fit() {                                                 // pictures as large as the room allows, never cropped
  const W = $("port").clientWidth - 14, H = $("port").clientHeight - 74, own = pic.querySelector("img"), ratio = own.naturalWidth / own.naturalHeight || .75, size = (e, w, h) => { e.style.width = Math.floor(w) + "px"; e.style.height = Math.floor(h) + "px"; };
  if (chosen || !own.naturalWidth) return;
  if (asked?.kind === "motion") {
    const plans = [...$("stage").children]; if (!plans.length) return;
    const wide = plans[0].clientWidth - 28; for (const p of plans) p.firstChild.style.height = "0px";
    const words = Math.max(...plans.map(p => p.scrollHeight)), side = matchMedia("(max-width: 820px)").matches, h = side ? Math.min(150, 190 / ratio) : Math.min(wide / ratio, Math.max(120, H + 60 - words));      // side: the picture stands beside the words
    plans.forEach((p, i) => { size(p.firstChild, h * ratio, h); way(p.querySelector("svg"), asked.options[i].path, h * ratio, h); });
  } else if ($("seen")) {
    const b = $("seen"), r2 = b?.naturalWidth / b?.naturalHeight || 9 / 16, h = Math.min(H - (clip.bar ? 42 : 0), (W - 40) / (ratio + r2)); size(own, h * ratio, h); size(b, h * r2, h); if (clip.video) { size(clip.video, h * r2, h); clip.bar.style.width = Math.floor(h * r2) + "px"; }
  } else { const h = Math.min(H + 20, W / ratio); size(own, h * ratio, h); const svg = pic.querySelector("svg"); if (svg && now?.path) { size(svg, h * ratio, h); way(svg, now.path, h * ratio, h); } }
}
function way(svg, path, w, h) {                                  // a rough way over the photo, not a computed camera
  const p = path.map(([x, y]) => [x * w, y * h]), at = i => p[Math.max(0, Math.min(p.length - 1, i))], n = v => v.toFixed(1); svg.setAttribute("viewBox", `0 0 ${n(w)} ${n(h)}`);
  let d = `M${n(p[0][0])} ${n(p[0][1])}`; for (let i = 0; i < p.length - 1; i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
  const el = (t, a, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; return e; };
  const dots = [...new Set([0, ...(p.length > 2 ? [Math.floor(p.length / 2)] : []), p.length - 1])];
  svg.replaceChildren(el("path", { d, class: "under" }), el("path", { d }), ...dots.flatMap((i, k) => [el("circle", { cx: n(p[i][0]), cy: n(p[i][1]), r: 11 }), el("text", { x: n(p[i][0]), y: n(p[i][1] + 4.5) }, String(k + 1))]));
}
new ResizeObserver(fit).observe($("port")); new ResizeObserver(inSight).observe($("low"));
let atEnd = true;                                       // the newest step stays in sight when the window changes
$("told").addEventListener("scroll", () => { const b = $("told"); atEnd = b.scrollHeight - b.scrollTop - b.clientHeight < 60; });
new ResizeObserver(() => { if (atEnd && !now?.ask) $("told").scrollTop = 1e6; }).observe($("told"));

async function answer(what) {
  if (sending || !asked) return;
  sending = true; question(); note("");
  const more = asked.kind === "motion" ? { shape: mine.shape, seconds: mine.seconds, loop: mine.loop } : {}, body = { project, after: seq, ask: asked.id, text: wish.value.trim(), ...more, ...what };
  try { const s = await api("/api/answer", body); sending = false; sessionStorage.removeItem("studio-ask"); after(s); }
  catch (e) { sending = false; question(); note(e.code === "asked-again" ? F.again : e.code ? F.failed + (e.detail || e.code) : F.offline); }
}
if (!chosen) {
  wish.addEventListener("input", () => { grow(); if (!asked) return making(); mine.text = wish.value; store(); question(); });
  wish.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); say(); } });
  $("start").addEventListener("click", say);
}
function say() { if (!wish.value.trim()) return; if (asked) answer({}); else add(); }
async function poll() {
  let text = "";
  try {
    if (sending) return setTimeout(poll, 500);
    const s = await api("/api/first", { project, after: seq });
    if (sending) return setTimeout(poll, 500);
    if (!s.going) return location.reload();                      // there is a scene: the studio comes up at this address
    after(s);
    if (s.updated) text = F.restart; else if (s.version !== document.querySelector('meta[name="studio-version"]').content) return location.reload();
  } catch (e) { if (e.code === "no-project") return shelf.away(e); text = F.offline; }
  note(text); setTimeout(poll, now && now.read && !now.ask ? 700 : 1500);
}

document.title = F.name + " – Studio"; $("firsthead").textContent = $("projname").textContent = F.name; $("shelfhelp").textContent = F.about; helpBox(F.help);
addEventListener("keydown", e => { if (e.key === "Escape") help(false); });
if (chosen) before(); else { poll(); api("/api/chosen", { project }).then(shot).then(() => { for (const i of document.querySelectorAll(".map img")) i.src = pic.querySelector("img").src; fit(); }).catch(() => {}); shelf.drops(null); }
