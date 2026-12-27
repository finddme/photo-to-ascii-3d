"use strict";
/* the projects of a folder: one line about each, their pictures, and the menu at the name of the open one */
const SAY = ko ? {
  answers: n => `확인할 답변 ${n}개`, making: p => p === null ? "영상 만드는 중" : `영상 만드는 중 ${p}%`, ready: d => `영상 완성, ${d}`, edited: d => `${d} 수정`,
  empty: "아직 테스트 화면이 없음", broken: "열 수 없음", today: "오늘", open: "지금 열려 있음", all: "모든 프로젝트", menu: "프로젝트 바꾸기", opening: "프로젝트를 여는 중…",
  elsewhere: t => `다른 창에서 “${t}”을(를) 열었어요`, elsewhereWhy: "프로젝트는 한 번에 하나만 열 수 있어요. 이 창에서 저장하지 않은 값은 남아 있어요.", here: "여기서 열기",
  failed: "이 프로젝트를 열 수 없어요", fix: t => `${t}\nClaude Code에 고쳐 달라고 하세요. 고치면 여기에 바로 열려요.`, "no-passes": "아직 테스트 화면이 없어요. 생기면 여기에 바로 열려요.", "no-project": "이 폴더에 그 이름의 프로젝트가 없어요.",
} : {
  answers: n => n === 1 ? "1 answer to review" : `${n} answers to review`, making: p => p === null ? "Making video" : `Making video ${p}%`, ready: d => `Video ready, ${d}`, edited: d => `Edited ${d}`,
  empty: "No test frames yet", broken: "Cannot be opened", today: "today", open: "Open now", all: "All projects", menu: "Switch project", opening: "Opening the project…",
  elsewhere: t => `“${t}” was opened in another window`, elsewhereWhy: "Only one project can be open at a time. Unsaved values on this page are kept.", here: "Open here",
  failed: "This project cannot be opened", fix: t => `${t}\nAsk Claude Code to fix it. The project opens here as soon as it can.`, "no-passes": "There are no test frames yet. The project opens here as soon as there are.", "no-project": "There is no project of that name in this folder.",
};

const shelf = {
  listed: "", pictures: {},                                                // name -> { key, url }
  href: p => "/p/" + encodeURIComponent(p.name) + "/",
  day(at) {
    const d = new Date(at * 1000), now = new Date();
    if (d.toDateString() === now.toDateString()) return SAY.today;
    return d.toLocaleDateString(ko ? "ko-KR" : "en-US", { month: ko ? "long" : "short", day: "numeric", ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
  },
  line(p) { const s = p.status; return s.kind === "answers" ? SAY.answers(s.count) : s.kind === "making" ? SAY.making(s.percent) : s.at ? SAY[s.kind](shelf.day(s.at)) : SAY[s.kind]; },
  about(p) { return [make("b", "", p.title), ...(p.twin ? [make("span", "", p.name)] : []), make("span", p.status.kind === "answers" ? "wants" : "", shelf.line(p))]; },
  async picture(p) {                                             // its address, or null
    const old = shelf.pictures[p.name];
    if (!p.cover || old?.key === p.cover) return old?.url || null;
    const b = await api("/api/cover", { project: p.name }).catch(() => null);
    if (!b) return old?.url || null;
    shelf.pictures[p.name] = { key: p.cover, url: URL.createObjectURL(b) };
    if (old) setTimeout(() => URL.revokeObjectURL(old.url), 5000);
    return shelf.pictures[p.name].url;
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
      img.alt = ""; t.append(...(p === mine ? [make("b", "", p.title), make("span", "", SAY.open)] : shelf.about(p))); a.append(img, t);
      shelf.picture(p).then(u => { if (u) img.src = u; });
      return a;
    });
    const all = make("a", "row plain", SAY.all); all.href = "/";
    $("projmenu").replaceChildren(...rows, make("hr"), all);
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

if (project) {
  $("proj").hidden = false; $("projname").textContent = project; $("proj").title = SAY.menu;
  $("proj").addEventListener("click", () => shelf.menu());
  addEventListener("pointerdown", e => { if (!e.target.closest("#proj, #projmenu")) shelf.menu(false); }, true);
  addEventListener("keydown", e => {
    if ($("projmenu").hidden) return;
    const rows = [...document.querySelectorAll("#projmenu a")], i = rows.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === "Escape") { shelf.menu(false); $("proj").focus(); } else if (d) rows.at((i + d + (i < 0 && d < 0 ? 1 : 0)) % rows.length)?.focus(); else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
}
