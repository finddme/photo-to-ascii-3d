"use strict";
/* the home page: every project of the folder, the one touched last first */
const H = ko ? {
  head: "프로젝트", going: "작업 중", done: "완료", help: "이 화면에 대해", about: f => `“${f}” 폴더 바로 아래에서 studio.json이 있거나 여기서 사진으로 시작한 폴더가 보여요. 이름을 바꾸거나 지우는 건 폴더에서 하세요.`,
  first: "사진 한 장으로 ASCII 영상 만들기", more: "사진으로 새로 만들기", how: "이 화면 아무 데나 끌어다 놓으세요", firstHow: "사진을 여기에 놓으세요. 장면을 3D로 다시 만들어서 카메라가 그 안을 지나갈 수 있어요.", works: "장소나 물건을 찍은 사진 한 장이면 돼요.",
  offline: "스튜디오에 연결되지 않아요. 닫혔다면 Claude Code에서 다시 열어 달라고 하세요.", restart: "스튜디오가 업데이트됐어요. Claude Code에서 다시 시작해 주세요.",
} : {
  head: "Projects", going: "In progress", done: "Finished", help: "About this page", about: f => `Every folder directly inside “${f}” that has a studio.json, or was started here from a photo, shows here. Rename or delete projects in the folder itself.`,
  first: "Turn a photo into an ASCII video", more: "New from a photo", how: "Drop it anywhere on this page", firstHow: "Drop a photo here. The scene is rebuilt in 3D, so the camera can move through it.", works: "Works with one photo of a place or a thing.",
  offline: "The studio does not answer. If it was closed, ask Claude Code to open it again.", restart: "The studio was updated. Ask Claude Code to start it again.",
};
let seen = "", wrong = "", net = "";
function tell() { const text = net || wrong; $("notice").hidden = !text; $("notice").textContent = text; }

function work(p) {
  const a = make("a", "work"), img = make("img"), t = make("p"), blank = make("div", "blank", p.status.why);
  a.href = shelf.href(p); a.title = p.name;
  if (p.size) { img.alt = ""; img.width = Math.round(278 * p.size[0] / p.size[1]); img.height = 278; shelf.picture(p).then(u => { if (u) img.src = u; }); }
  t.append(...shelf.about(p)); a.append(p.size ? img : blank, t);
  return a;
}

async function light(p) {                                       // the room takes the colours of the first picture
  const u = p && await shelf.picture(p); if (!u) return;
  const img = new Image(); img.src = u; await img.decode().catch(() => {}); if (img.width) $("glow").getContext("2d").drawImage(img, 0, 0, 24, 15);
}

function show(d) {
  const now = JSON.stringify([d.folder, d.projects]); if (now === seen) return; seen = now;
  const at = document.activeElement?.closest?.(".work")?.getAttribute("href"), none = !d.projects.length;
  document.body.classList.toggle("none", none);
  $("shelffolder").textContent = d.folder; $("shelfhelp").textContent = H.about(d.folder); $("newhead").textContent = none ? H.first : H.more; $("newtext").textContent = none ? H.firstHow : H.how; $("newnote").hidden = !none;
  const over = d.projects.filter(p => p.done), on = d.projects.filter(p => !p.done);
  $("wall").replaceChildren($("new"), ...on.map(work)); $("over").replaceChildren(...over.map(work));
  $("goinghead").hidden = $("donehead").hidden = $("over").hidden = !over.length; $("goinghead").textContent = H.going; $("donehead").textContent = H.done; $("wall").hidden = false;
  if (at) document.querySelector(`.work[href="${CSS.escape(at)}"]`)?.focus();
  light(d.projects.find(p => p.size));
}

async function poll() {
  let text = "";
  try { const d = await api("/api/projects"); show(d); if (d.updated) text = H.restart; else if (d.version !== document.querySelector('meta[name="studio-version"]').content) return location.reload(); }
  catch (e) { text = H.offline; }
  net = text; tell();
  setTimeout(poll, 2000);
}

$("wall").hidden = true;
document.title = H.head + " – Studio"; $("shelfhead").textContent = H.head; $("newgo").textContent = SAY.choose; $("newnote").textContent = H.works; helpBox(H.help);
$("newgo").addEventListener("click", () => shelf.pick()); shelf.drops((text, busy) => { wrong = busy ? "" : text; $("newgo").textContent = busy ? text : SAY.choose; $("newgo").disabled = busy; tell(); });
addEventListener("keydown", e => { if (e.key === "Escape") help(false); else if (e.key === "?") help(); });
poll();
