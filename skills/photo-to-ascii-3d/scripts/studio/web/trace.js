"use strict";
/* What the agent says and does while it does it, as the hook tells it (mirror.py): for the chat of the studio, and for the page of a first version */
const L = ko ? {
  sec: "초", min: "분", thinking: "생각하는 중", didAll: n => `작업 내역 ${n}`,
  behind: { previz: "뒤에서 움직임 미리보기를 만드는 중", test: "뒤에서 시험 화면을 그리는 중", look: "뒤에서 미리보기를 그리는 중", render: "뒤에서 영상을 만드는 중" }, part: b => `, ${b.of}장 중 ${b.done}장`,
  asks: "Claude Code에서 허락을 기다리고 있어요. 그 창에서 확인해 주세요.", stopped: "에이전트가 답을 보내지 않고 멈췄어요. Claude Code에서 이어서 해 달라고 말해 주세요.",
  doCode: "장면 코드", doList: "조절값 목록", doEdit: f => `${f} 수정`, doRead: f => `${f} 읽기`, doPicture: "이미지 확인", doLook: "미리보기 만들기", doReview: "리뷰 전달", doFind: "코드 검색", doWeb: "웹 검색", doRun: "명령 실행", doHelper: "도우미에게 위임",
} : {
  sec: "s", min: "m", thinking: "Thinking", didAll: n => `${n} ${n === 1 ? "step" : "steps"}`,
  behind: { previz: "Making the motion preview in the background", test: "Drawing test frames in the background", look: "Drawing a preview in the background", render: "Making the video in the background" }, part: b => `, ${b.done} of ${b.of}`,
  asks: "Waiting for your permission in Claude Code. Please look there.", stopped: "The agent stopped without an answer. Tell it to continue in Claude Code.",
  doCode: "the scene", doList: "the list of values", doEdit: f => `Change ${f}`, doRead: f => `Read ${f}`, doPicture: "Look at a picture", doLook: "Drawing it", doReview: "Send the review", doFind: "Search the code", doWeb: "Search the web", doRun: "Run a command", doHelper: "Ask a helper",
};
const trace = {
  ahead: 0, unfolded: new Set(),                                // ahead: the clock of the server, against the one here
  tick() {                                                      // the seconds that run
    const now = Date.now() / 1000 + trace.ahead, gap = ko ? "" : " ";
    for (const e of document.querySelectorAll("aside [data-since]")) { const s = Math.max(0, Math.round(now - e.dataset.since)); e.textContent = s < 2 ? "" : s < 60 ? s + gap + L.sec : `${Math.floor(s / 60)}${gap}${L.min} ${s % 60}${gap}${L.sec}`; }
  },
  behind: b => b ? L.behind[b.kind] + (b.of ? L.part(b) : "") : "",      // what goes on by itself, in words
  join(steps) {                                                 // words put together again, a step and its end made one
    const out = [], by = new Map();
    for (const s of steps) {
      if (s.kind === "text") { const old = by.get("t" + s.id); if (old) old.parts.push(s); else { const t = { kind: "text", at: s.at, parts: [s] }; by.set("t" + s.id, t); out.push(t); } }
      else if (s.kind === "do") { const d = { ...s, done: by.get("e" + s.id) }; by.set("d" + s.id, d); out.push(d); }
      else if (s.kind === "done") { const d = by.get("d" + s.id); if (d) d.done = s; else by.set("e" + s.id, s); }
      else out.push(s);
    }
    for (const t of out) if (t.parts) t.text = t.parts.sort((a, b) => a.part - b.part).map(p => p.text).join("");
    return out;
  },
  doing(s, code) {                                              // a tool, in words
    const f = s.file || "", known = f === code ? L.doCode : f === "studio.json" ? L.doList : f;
    if (/^(Edit|Write|MultiEdit)$/.test(s.tool)) return L.doEdit(known);
    if (s.tool === "Read") return /\.(png|jpe?g|webp)$/i.test(f) ? L.doPicture : L.doRead(known);
    if (s.tool === "studio-look") return L.doLook; if (s.tool === "studio-review") return L.doReview;
    if (/^(Grep|Glob)$/.test(s.tool)) return L.doFind; if (/^Web/.test(s.tool)) return L.doWeb;
    return s.say || (s.tool === "Bash" ? L.doRun : /^(Agent|Task)$/.test(s.tool) ? L.doHelper : s.tool);
  },
  lines(old, now) {                                             // what differs: without the lines both begin and end with
    const a = old ? old.split("\n") : [], b = now ? now.split("\n") : []; while (a.length && b.length && a[0] === b[0]) { a.shift(); b.shift(); } while (a.length && b.length && a.at(-1) === b.at(-1)) { a.pop(); b.pop(); } return { a, b };
  },
  fold(e, key) { e.open = trace.unfolded.has(key); e.addEventListener("toggle", () => { e.open ? trace.unfolded.add(key) : trace.unfolded.delete(key); }); },
  /* the steps as they stand on the page. going: it is still at it; behind: what goes on by itself although it ended its turn; empty: what to say before the first step */
  work(items, { key, going, code, empty, step, behind }) {
    const last = items.at(-1), out = [];
    for (const s of items) {
      if (s.kind === "text") { if (s.text.trim()) out.push(make("p", "saying", s.text.trim())); }
      else if (s.kind === "step") out.push(step(s));
      else if (s.kind === "do") {
        if (s.tool === "studio-look" && s.done) continue;         // its picture stands there instead
        const run = going && !s.done && s === items.findLast(x => x.kind === "do"), li = make(s.new !== undefined ? "details" : "div", "did" + (run ? " run" : s.done && s.done.ok === false ? " bad" : "")), head = make(s.new !== undefined ? "summary" : "div", "", "");
        head.append(make("i"), make("span", "", trace.doing(s, code))); if (run) { const t = make("time"); t.dataset.since = s.at; head.append(t); }
        li.append(head);
        if (s.new !== undefined) {
          const { a, b } = trace.lines(s.old || "", s.new); head.append(make("small", "", `+${b.length} −${a.length}`)); const pre = make("pre"); pre.append(...a.map(x => make("del", "", x || " ")), ...b.map(x => make("ins", "", x || " "))); li.append(pre); trace.fold(li, key + s.id);
        }
        out.push(li);
      }
    }
    if (going) {
      if (last?.kind === "ask") out.push(make("p", "asks", L.asks));
      else if (last?.kind === "stop" && behind) { const d = make("div", "did run"), h = make("div"); h.append(make("i"), make("span", "", behind)); d.append(h); out.push(d); }
      else if (last?.kind === "stop") out.push(make("p", "asks", L.stopped));
      else if (!(last?.kind === "do" && !last.done)) { const d = make("div", "did run"), h = make("div"), t = make("time"); t.dataset.since = last ? last.done?.at || last.at : 0; h.append(make("i"), make("span", "", last ? L.thinking : empty)); if (last) h.append(t); d.append(h); out.push(d); }
    }
    return out;
  },
};
