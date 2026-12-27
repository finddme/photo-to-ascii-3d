"use strict";
/* what was decided for the first version: the wish, the answers, what the AI was left to decide. In the page of the first version and at the top of the chat */
const R = ko ? {
  head: "첫 버전", count: n => `결정 ${n}개`, photo: "사진과 바람", wish: "덧붙인 말", hero: "주인공", motion: "움직임", frames: "첫 화면", none: "적은 내용 없음", of: n => `${n}개 중에서 고름`, own: "직접 적음", auto: "AI에게 맡김",
  ok: "승인함", change: "바꿔 달라고 함", old: "나중에 바뀜", loop: "반복", seconds: s => `${s}초`,
} : {
  head: "First version", count: n => n === 1 ? "1 decision" : `${n} decisions`, photo: "Photo and wishes", wish: "Added", hero: "Subject", motion: "Motion", frames: "First frames", none: "No wishes", of: n => `chosen from ${n}`, own: "in your words", auto: "left to the AI",
  ok: "Approved", change: "Change requested", old: "changed later", loop: "loop", seconds: s => `${s} s`,
};
const record = {
  seen: "",
  form: r => [r.shape, r.seconds && R.seconds(r.seconds), r.loop && R.loop].filter(Boolean).join(", "),
  short: r => r.kind === "photo" || r.kind === "wish" ? r.text || R.none : r.kind === "frames" ? r.ok ? R.ok : R.change : r.chosen || r.text,
  how: r => [r.kind === "hero" || r.kind === "motion" ? r.auto ? R.auto : r.chosen ? R.of(r.of) : R.own : "", r.old ? R.old : ""].filter(Boolean).join(", "),
  body(r) {                                                      // the lines under the name of one decision
    const main = r.kind === "photo" || r.kind === "wish" ? r.text || R.none : r.kind === "frames" ? r.ok ? R.ok : R.change : [r.chosen || r.text, record.form(r)].filter(Boolean).join(", ");
    return [make("p", "main", main), r.kind !== "photo" && r.kind !== "wish" && r.text && r.text !== main && (r.chosen || r.kind === "frames") ? make("p", "", `“${r.text}”`) : null, r.why ? make("p", "", r.why) : null].filter(Boolean);
  },
  folds(rows) {                                                  // one closed line each
    return rows.map(r => { const d = make("details", "fold" + (r.old ? " old" : "")), s = make("summary"); s.append(make("b", "", R[r.kind]), make("span", "", record.short(r))); const how = record.how(r); d.append(s, ...record.body(r), ...(how ? [make("p", "", how)] : [])); return d; });
  },
  box(rows) {                                                    // all in one, in the studio
    const now = JSON.stringify(rows || []); if (now === record.seen) return; record.seen = now;
    const d = $("firstrec"); d.hidden = !rows?.length; if (d.hidden) return;
    const s = make("summary"); s.append(make("b", "", R.head), make("span", "", R.count(rows.length)));
    d.replaceChildren(s, ...rows.map(r => { const n = make("div", r.old ? "old" : ""), how = record.how(r); n.append(make("h3", "", R[r.kind] + (how ? ", " + how : "")), ...record.body(r)); return n; }));
  },
};
