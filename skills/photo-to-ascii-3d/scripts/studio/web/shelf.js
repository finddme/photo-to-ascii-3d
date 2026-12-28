"use strict";
/* the projects of a folder: one line about each, their pictures, and the menu at the name of the open one */
const SAY = ko ? {
  answers: n => `결정할 수정 ${n}개`, making: p => p === null ? "영상 만드는 중" : `영상 만드는 중 ${p}%`, ready: d => `영상 완성, ${d}`, edited: d => `${d} 수정`, done: d => `${d} 완료`, home: "프로젝트 목록",
  untitled: "새 프로젝트", asks: { hero: "주인공을 골라 주세요", motion: "움직임을 골라 주세요", frames: "첫 화면을 확인해 주세요" }, sent: "Claude Code를 기다리는 중", started: "첫 버전 만드는 중", create: "사진으로 새로 만들기", choose: "사진 고르기", reading: "사진을 읽는 중…",
  "photo-bad": "사진으로 읽을 수 없는 파일이에요. JPEG, PNG, WebP를 쓸 수 있어요.", "photo-large": "사진이 너무 커요. 40MB까지 쓸 수 있어요.", "photo-small": "사진이 너무 작아요. 짧은 쪽이 200픽셀은 되어야 해요.", unsent: "사진을 넣지 못했어요. 스튜디오가 열려 있는지 확인해 주세요.",
  empty: "아직 테스트 화면이 없음", broken: "열 수 없음", today: "오늘", open: "지금 열려 있음", all: "모든 프로젝트", menu: "프로젝트 바꾸기", opening: "프로젝트를 여는 중…",
  room: b => `작업 파일 ${shelf.bytes(b)}`, tidy: "정리", tidySure: b => `작업 파일 ${shelf.bytes(b)}를 지울까요?`, tidyWhat: "영상, 버전, 요청 기록은 남아요. 나중에 밝기나 색만 바꿔도 영상을 처음부터 다시 만들어야 해요.", tidyGo: "지우기", tidyNo: "취소", tidying: "지우는 중…",
  "room-busy": "지금 만들고 있는 것이 있어서 지울 수 없어요. 끝나면 다시 해 주세요.", "room-stuck": "일부 파일을 지우지 못했어요. 폴더에서 확인해 주세요.",
  elsewhere: t => `다른 창에서 “${t}”을(를) 열었어요`, elsewhereWhy: "프로젝트는 한 번에 하나만 열 수 있어요. 이 창에서 저장하지 않은 값은 남아 있어요.", here: "여기서 열기",
  failed: "이 프로젝트를 열 수 없어요", fix: t => `${t}\nClaude Code에 고쳐 달라고 하세요. 고치면 여기에 바로 열려요.`, "no-passes": "아직 테스트 화면이 없어요. 생기면 여기에 바로 열려요.", "no-project": "이 폴더에 그 이름의 프로젝트가 없어요.",
} : {
  answers: n => n === 1 ? "1 change to decide on" : `${n} changes to decide on`, making: p => p === null ? "Making video" : `Making video ${p}%`, ready: d => `Video ready, ${d}`, edited: d => `Edited ${d}`, done: d => `Finished ${d}`, home: "Projects",
  untitled: "New project", asks: { hero: "Choose the subject", motion: "Choose the motion", frames: "Review the first frames" }, sent: "Waiting for Claude Code", started: "Making the first version", create: "New from a photo", choose: "Choose photo", reading: "Reading the photo…",
  "photo-bad": "This file cannot be read as a photo. JPEG, PNG and WebP work.", "photo-large": "This photo is too large. Up to 40 MB works.", "photo-small": "This photo is too small. The shorter side needs 200 pixels.", unsent: "The photo could not be added. Check that the studio is still open.",
  empty: "No test frames yet", broken: "Cannot be opened", today: "today", open: "Open now", all: "All projects", menu: "Switch project", opening: "Opening the project…",
  room: b => `Working files ${shelf.bytes(b)}`, tidy: "Clean up", tidySure: b => `Delete ${shelf.bytes(b)} of working files?`, tidyWhat: "Videos, versions and requests stay. Changing even the brightness or a color later then needs a full new render.", tidyGo: "Delete", tidyNo: "Cancel", tidying: "Deleting…",
  "room-busy": "Something is still being made here. Try again when it is done.", "room-stuck": "Some files could not be deleted. Check the folder.",
  elsewhere: t => `“${t}” was opened in another window`, elsewhereWhy: "Only one project can be open at a time. Unsaved values on this page are kept.", here: "Open here",
  failed: "This project cannot be opened", fix: t => `${t}\nAsk Claude Code to fix it. The project opens here as soon as it can.`, "no-passes": "There are no test frames yet. The project opens here as soon as there are.", "no-project": "There is no project of that name in this folder.",
};

const shelf = {
  listed: "", pictures: {},                                                // name -> { key, url }
  much: 100e6,                                                   // less than that is not worth a question
  bytes: b => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : Math.round(b / 1e6) + " MB",
  href: p => "/p/" + encodeURIComponent(p.name) + "/",
  day(at) {
    const d = new Date(at * 1000), now = new Date();
    if (d.toDateString() === now.toDateString()) return SAY.today;
    return d.toLocaleDateString(ko ? "ko-KR" : "en-US", { month: ko ? "long" : "short", day: "numeric", ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
  },
  line(p) { const s = p.status; return s.kind === "asks" ? SAY.asks[s.about] : s.kind === "answers" ? SAY.answers(s.count) : s.kind === "making" ? SAY.making(s.percent) : s.at ? SAY[s.kind](shelf.day(s.at)) : SAY[s.kind]; },
  title: p => p.title || SAY.untitled,
  about(p) { return [make("b", "", shelf.title(p)), ...(p.twin ? [make("span", "", p.name)] : []), make("span", ["answers", "asks"].includes(p.status.kind) ? "wants" : "", shelf.line(p))]; },
  async picture(p) {                                             // its address, or null
    const old = shelf.pictures[p.name];
    if (!p.cover || old?.key === p.cover) return old?.url || null;
    const b = await api("/api/cover", { project: p.name }).catch(() => null);
    if (!b) return old?.url || null;
    shelf.pictures[p.name] = { key: p.cover, url: URL.createObjectURL(b) };
    if (old) setTimeout(() => URL.revokeObjectURL(old.url), 5000);
    return shelf.pictures[p.name].url;
  },

  /* ---- a photo for a new project ---- */
  tell: null,                                                    // where the page says what went wrong with it
  say(text, busy = false) { if (shelf.tell) shelf.tell(text, busy); else if (typeof work === "function" && project) { work("photo", busy ? text : ""); note("photo", busy ? "" : text); } },
  pick() {
    const f = shelf.input = make("input"); f.type = "file"; f.accept = "image/jpeg,image/png,image/webp";
    f.addEventListener("change", () => f.files[0] && shelf.take(f.files[0])); f.click();
  },
  async take(file) {
    if (file.size > 40 * 1024 * 1024) return shelf.say(SAY["photo-large"]);
    shelf.say(SAY.reading, true);
    try { const r = await api("/api/photo", file); shelf.say(""); if (!location.pathname.startsWith("/new/")) sessionStorage.removeItem("studio-wish"); location.href = "/new/" + r.photo + "/"; } catch (e) { shelf.say(SAY[e.code] || SAY.unsent); }
  },
  drops(tell, put = tell && (all => shelf.take(all.find(f => f.type.startsWith("image/")) || all[0]))) {                                                  // a photo let go anywhere on the page. put: what becomes of the files. Without it: not here, but they must not replace the page either
    if (tell) shelf.tell = tell;
    const files = e => e.dataTransfer?.types.includes("Files"), over = on => document.body.classList.toggle("over", on && !!put);
    let left; 
    addEventListener("dragover", e => { if (!files(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = put ? "copy" : "none"; over(true); clearTimeout(left); left = setTimeout(over, 200, false); });
    addEventListener("drop", e => { if (!files(e)) return; e.preventDefault(); over(false); const all = [...e.dataTransfer.files]; if (put && all.length) put(all); });
  },

  /* ---- in a project ---- */
  async menu(on = $("projmenu").hidden) {
    $("projmenu").hidden = !on; $("proj").setAttribute("aria-expanded", on);
    if (!on) return;
    const d = await api("/api/projects").catch(() => null);
    if (!d) return;
    const now = JSON.stringify(d.projects); if (now === shelf.listed) return; shelf.listed = now;      // the same rows stay: one may be under a finger
    const mine = d.projects.find(p => p.name === project), rows = [...(mine ? [mine] : []), ...d.projects.filter(p => p !== mine).slice(0, 6)].map(p => {
      const a = make(p === mine ? "div" : "a", p === mine ? "row now" : "row"), img = make("img"), t = make("span", "words");
      if (p !== mine) a.href = shelf.href(p); else a.setAttribute("aria-current", "page");
      img.alt = ""; t.append(...(p === mine ? [make("b", "", shelf.title(p)), make("span", "", SAY.open)] : shelf.about(p))); a.append(img, t);
      shelf.picture(p).then(u => { if (u) img.src = u; });
      return a;
    });
    const all = make("a", "row plain", SAY.all); all.href = "/";
    const add = make("button", "row plain", SAY.create); add.type = "button"; add.addEventListener("click", () => { shelf.menu(false); shelf.pick(); });
    $("projmenu").replaceChildren(...rows, ...(rows.length ? [make("hr")] : []), all, add);
  },
  away(e) {                                                      // instead of the project: why it does not show. null: it does
    $("away").hidden = !e; document.body.classList.toggle("away", !!e);
    if (!e) return;
    const other = e.code === "other-project";
    $("awayhead").textContent = other ? SAY.elsewhere(e.detail) : SAY.failed;
    $("awaywhy").textContent = other ? SAY.elsewhereWhy : SAY[e.code] || SAY.fix(e.detail || e.code);
    $("awayhere").hidden = !other; $("awayhere").textContent = SAY.here; $("awayall").textContent = SAY.all;
  },
};

if (project || $("proj") && location.pathname.startsWith("/new/")) {
  $("home").hidden = false; $("home").title = SAY.home; $("home").setAttribute("aria-label", SAY.home);
  $("proj").hidden = false; $("projname").textContent = project; $("proj").title = SAY.menu;
  $("proj").addEventListener("click", () => shelf.menu());
  addEventListener("pointerdown", e => { if (!e.target.closest("#proj, #projmenu")) shelf.menu(false); }, true);
  addEventListener("keydown", e => {
    if ($("projmenu").hidden) return;
    const rows = [...document.querySelectorAll("#projmenu :is(a, button)")], i = rows.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === "Escape") { shelf.menu(false); $("proj").focus(); } else if (d) rows.at((i + d + (i < 0 && d < 0 ? 1 : 0)) % rows.length)?.focus(); else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
}
