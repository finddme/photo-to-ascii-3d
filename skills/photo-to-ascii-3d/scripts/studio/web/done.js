"use strict";
/* The button that ends the work on a project for now: says what is left, closes what is open, and goes back to the page with all projects.
   Only a mark (and, when the box is ticked, the large working files are deleted): saving something or asking for something takes it away again. */
const E = ko ? {
  end: "완료", ended: "완료됨", head: "이 작업을 완료할까요?", what: "첫 화면의 “완료”로 옮겨져요. 언제든 다시 열어 고칠 수 있어요.",
  open: (n, t) => n === 1 ? `결정하지 않은 요청 “${t}”은(는) 적용하지 않고 닫아요.` : `결정하지 않은 요청 ${n}개는 적용하지 않고 닫아요.`, none: "완성 영상을 아직 만들지 않았어요.", old: "완성 영상이 지금 장면보다 오래됐어요.", going: "만들고 있는 영상은 계속 만들어져요.",
  lost: "저장하지 않은 값이나 보내지 않은 글은 사라져요.", tidy: b => `작업 파일 ${b} 지우기`, tidyWhat: "영상, 버전, 요청 기록은 남아요. 나중에 밝기나 색만 바꿔도 영상을 처음부터 다시 만들어야 해요.", go: "완료", film: "영상 만들고 완료", no: "취소", busy: "완료하는 중…",
  endedHead: d => `${d} 완료한 작업이에요`, endedWhat: "값을 저장하거나 새로 요청하면 자동으로 다시 작업 중이 돼요.", back: "작업 중으로 되돌리기", close: "닫기",
} : {
  end: "Finish", ended: "Finished", head: "Finish this project?", what: "It moves to “Finished” on the projects page. You can open and change it again at any time.",
  open: (n, t) => n === 1 ? `The open request “${t}” will be closed without applying it.` : `${n} open requests will be closed without applying them.`, none: "The final video has not been made yet.", old: "The final video is older than the scene.", going: "The video being made goes on.",
  lost: "Unsaved values and unsent text will be lost.", tidy: b => `Delete ${b} of working files`, tidyWhat: "Videos, versions and requests stay. Changing even the brightness or a color later then needs a full new render.", go: "Finish", film: "Make video and finish", no: "Cancel", busy: "Finishing…",
  endedHead: d => `Finished ${d}`, endedWhat: "Saving a value or sending a request puts it back in progress.", back: "Back to in progress", close: "Close",
};

const ending = {
  at: null, busy: false, ticked: null,                         // ticked: null as long as the user has not touched the box leaving: false,
  told(at) { if (at === ending.at && !$("done").hidden) return; ending.at = at; ending.show(); },
  show() {
    if (!project || !state) return;
    $("done").hidden = false; $("done").textContent = ending.at ? E.ended : E.end; $("done").classList.toggle("ended", !!ending.at);
    if ($("ender").hidden) return;
    const open = memo.live(), v = video.data, going = v && video.going(v) || jobSeen === "running", cut = t => t.length > 42 ? t.slice(0, 40).trimEnd() + "…" : t, film = v && !v.fresh && !going;
    const lines = ending.at ? [E.endedWhat] : [E.what, open.length ? E.open(open.length, cut(open[0].text)) : "", going ? E.going : film ? v.at ? E.old : E.none : "", ending.loses() ? E.lost : ""];
    $("enderhead").textContent = ending.at ? E.endedHead(shelf.day(ending.at)) : E.head; $("endertext").replaceChildren(...lines.filter(Boolean).map(t => make("p", "", t)));
    const room = !ending.at && !going && state.room >= shelf.much; $("endroom").hidden = !room; $("endtidy").checked = room && (ending.ticked ?? !!v?.fresh); $("endroomhead").textContent = E.tidy(shelf.bytes(state.room || 0)); $("endroomwhat").textContent = E.tidyWhat;
    $("endgo").textContent = ending.busy ? E.busy : ending.at ? E.back : E.go; $("endfilm").textContent = E.film; $("endfilm").hidden = !!ending.at || !film; $("endno").textContent = ending.at ? E.close : E.no;
    for (const id of ["endgo", "endfilm", "endno"]) $(id).disabled = ending.busy; $("endtidy").disabled = ending.busy; if ($("endtidy").checked) $("endfilm").disabled = true;      // a new video needs that room
  },
  loses: () => dirty() || !!$("memotext").value.trim(),
  open(on = $("ender").hidden) { if (ending.busy) return; if (on) ending.ticked = null; $("ender").hidden = !on; $("done").setAttribute("aria-expanded", on); ending.show(); if (on) $("endgo").focus({ preventScroll: true }); },
  async go(film) {
    if (ending.busy) return; const back = !!ending.at, tidy = !film && !$("endroom").hidden && $("endtidy").checked; ending.busy = true; ending.show();
    try {
      if (film && state.restyle) await api("/api/restyle", {});      // only the characters changed: the studio makes that one itself
      const s = await api("/api/done", back ? { do: "reopen" } : { do: "done", film: film && !state.restyle, tidy });
      if (!back) { ending.leaving = true; location.href = "/"; return; }
      ending.busy = false; ending.at = s.done; ending.open(false); ending.show(); $("done").focus();
    } catch (e) { ending.busy = false; ending.open(false); ending.show(); note("make", SAY[e.code] || say(e)); setTimeout(() => note("make", ""), 8000); }
  },
};
$("done").addEventListener("click", () => ending.open()); $("endtidy").addEventListener("change", () => { ending.ticked = $("endtidy").checked; ending.show(); }); $("endgo").addEventListener("click", () => ending.go(false)); $("endfilm").addEventListener("click", () => ending.go(true)); $("endno").addEventListener("click", () => { ending.open(false); $("done").focus(); });
$("ender").addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); ending.open(false); $("done").focus(); } });
addEventListener("pointerdown", e => { if (!e.target.closest("#ender, #done")) ending.open(false); }, true);
$("wants").addEventListener("click", () => memo.want());
