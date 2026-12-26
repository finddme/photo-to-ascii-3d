"use strict";
const KO = {
  lead: "에이전트가 고른 값이에요. 움직이면 화면이 바로 바뀌어요.",
  views: { now: "안 함", photo: "사진", side: "저장본", wipe: "저장본 겹치기" }, view: "비교", cams: { video: "영상 화면", free: "자유 시점" }, camTip: { video: "영상에 나오는 그대로 (0)", free: "장면 안을 돌아다니며 보기 (0)" }, modes: { ascii: "ASCII", solid: "입체" },
  now: "내 값", saved: "저장본", photo: "원본 사진",
  undoAll: "모두 되돌리기", undo: "되돌리기", redo: "다시 하기", undoOne: "저장된 값으로", save: "저장", saving: "저장하는 중…", nothing: "바꾼 값이 없어요",
  count: n => `저장할 변경 ${n}개`, fit: "맞춤", zoomIn: "확대", zoomOut: "축소", real: "실제 크기로",
  restyle: "영상 다시 만들기", running: "영상을 만드는 중이에요. 몇 분 걸려요.", done: "영상을 새로 만들었어요. 이전 영상은 out/studio/history에 있어요.", failed: "영상을 만들지 못했어요: ",
  savedNone: "저장했어요. 완성 영상은 다음에 전체 렌더할 때 바뀌어요.", savedRestyle: "저장했어요. 영상에 반영하려면 다시 만들어 주세요.",
  reloaded: "에이전트가 새 장면을 올렸어요.", dropped: "없어진 값: ",
  "no-blender": "Blender를 찾지 못해 장면을 열 수 없어요.", "other-file": "다른 파일이 불러 쓰는 값이라 여기서는 바꿀 수 없어요: ", "needs-full": "잔상은 앞 장면들이 있어야 보여요. 전체 렌더를 하면 움직일 수 있어요.",
  blender: "Blender가 멈췄어요: ", slow: "놓으면 장면을 다시 만들어 보여 줘요. 몇 초 걸려요.", building: "Blender가 장면을 다시 만드는 중이에요…",
  zoomHint: "휠로 확대", tune: "조절", around: "둘러보기", solid: "입체", opening: "Blender로 장면을 여는 중이에요…", again: "다시 시도", noGL: "이 브라우저에서는 3D를 그릴 수 없어요. 하드웨어 가속을 켜 주세요.",
 
  sides: { values: "값", camera: "카메라", wishes: "대화", found: "AI 검토·제안" }, mend: "구역 고르기", mendHere: "여기 고치기", memoHead: "고른 것", memoLead: "상자 안에 주로 있는 것을 골랐어요. 화면이나 장면 목록에서 누르면 더해져요.", memoEmpty: "빈 곳이에요. 여기에 무엇을 만들지 적어 주세요.", memoAsk: "어떻게 고칠까요? 예: 선물을 더 크게, 빨간 상자는 빼 줘",
  send: "보내기", sending: "보내는 중…", drop: "그만두기", withdraw: "요청 취소", deaf: "지금 기다리는 에이전트가 없어요. Claude Code에 “스튜디오 이어서 봐 줘”라고 한 번 말하면 여기로 답이 와요.",
  hintNone: "바꾸고 싶은 것을 아래에 적어 보내세요. 예: “별을 더 크게”, “8초에서 조금 물러나 줘”. 한 부분만 고치려면 아래 [구역 고르기]로 묶거나 화면에서 물체를 먼저 누르세요.", hintSent: "보냈어요. 이어서 다른 곳도 고를 수 있어요.",
  status: { sent: "차례 기다림", read: "읽었어요", working: "고치는 중", replied: "확인해 주세요", answered: "답이 왔어요", applied: "적용함", declined: "적용 안 함", withdrawn: "취소함", closed: "답 확인함", undone: "되돌림" }, again: "먼저 적용한 수정과 같은 곳을 건드려서, 에이전트가 그 위에 다시 맞추고 있어요.",
  split: "화면과 패널의 너비 조절 (끌기, ← →, 두 번 누르면 처음 너비)", boxTip: "상자를 그려 고칠 곳을 골라요 (B)", boxHint: "고칠 곳을 끌어서 상자로 묶으세요. Esc를 누르면 그만둬요.", closerTool: "고른 물체 크게", allTool: "전체 보기", allTip: "장면 전체가 보이게 물러나요. 물체를 고르면 그 물체로 다가가요 (F)", wallsTool: "가리는 벽 숨기기", marksTool: "안 만든 곳 표시",
  wallsOn: n => `앞을 가리던 벽·천장 ${n}개를 숨겼어요. 영상에는 그대로 나와요.`, wallsNone: "켰어요. 지금 각도에서는 앞을 가리는 벽이 없어요.", wallsOff: "벽을 모두 보여요. 밖에서 보면 벽이 안을 가릴 수 있어요.", marksOn: "아무것도 만들지 않은 곳을 회색으로 칠해요. 영상에는 나오지 않아요.", marksOff: "회색 표시를 껐어요. 만들지 않은 곳은 검게 보여요.",
  why: "처음 고른 이유: ", range: (a, b) => `${a}부터 ${b}까지 쓸 수 있어서 가장 가까운 값으로 맞췄어요.`, badNumber: "숫자로 적어 주세요.", oldPic: "이전 장면", filmOld: "썸네일을 지금 장면으로 다시 그리는 중이에요. 흐린 것은 이전 장면이에요.", filmOff: "썸네일은 이전 장면이에요.",
  pending: "쓰던 말이 있어요. 이어 쓰기", remove: n => `${n}개 삭제`, removeWarn: n => `적용한 요청 ${n}개는 기록만 지워지고 장면은 그대로예요. 지운 뒤에는 그 요청만 따로 되돌릴 수 없어요.`, removeYes: "그래도 삭제", removed: n => `요청 ${n}개를 삭제했어요.`, removeUndo: "삭제 취소", inCode: "코드에서 보기",
  keep: "적용", decline: "적용 안 함", okay: "확인", takeOut: "되돌리기", keepAll: n => `고른 ${n}개 적용`, keepNone: "적용할 것을 고르세요", pickAll: "모두 고르기", pickNone: "모두 풀기", applying: "합쳐서 확인하는 중…", pickOne: n => `${n}번 고르기`, doneHead: n => `끝난 요청 ${n}개`, steps: "진행 과정",
  min: "분", talkAsk: "무엇을 바꿀까요?", unpick: "고른 것 빼기", follow: n => `${n}번에 이어서 말하기`, followOff: "새로 말하기", thinking: "생각하는 중", didAll: n => `한 일 ${n}개`,
  asks: "Claude Code에서 허락을 기다리고 있어요. 그 창에서 확인해 주세요.", stopped: "에이전트가 답을 보내지 않고 멈췄어요. Claude Code에서 이어서 해 달라고 말해 주세요.",
  doCode: "장면 코드", doList: "조절값 목록", doEdit: f => `${f} 고치기`, doRead: f => `${f} 읽기`, doPicture: "그림 확인", doLook: "그려 보는 중", doReview: "검토 올리기", doFind: "코드에서 찾기", doWeb: "웹에서 찾기", doRun: "명령 실행", doHelper: "도우미에게 맡기기",
  foundChat: "AI가 저장한 장면을 검토했어요.", foundOpen: "검토·제안 보기",
  reloadPage: "스튜디오가 새 버전으로 다시 켜졌어요. 이 창을 새로고침해 주세요.", restart: "스튜디오가 업데이트됐어요. 스튜디오를 껐다가 다시 켠 뒤 새로고침해 주세요.",
  loading: "불러오는 중", drawing1: "그리는 중", wasEarly: "요청할 때 화면", removeOne: "삭제", judging: "처리하는 중…", badColor: "색은 #ffcc00처럼 여섯 자리로 적어 주세요.", boxMiss: "영상 화면 안쪽을 끌어서 상자로 묶어 주세요.",
  sentWith: (t, box, parts) => [`${t} 화면`, box ? "구역 하나" : "", parts].filter(Boolean).join(", "), tipMoves: n => `지금 길에서 점 ${n}개가 바뀌어요.`,
  wasTag: "고치기 전", isTag: "고친 뒤", soFar: "지금까지", diffTag: "달라진 곳", diffOn: "달라진 곳 보기", diffOff: "그림으로 보기", walk: "둘러보기", compare: "비교", closeReview: "비교 닫기", trial: n => `${n}번 수정본을 보는 중이에요. 아직 적용하지 않았어요.`, trialEnd: "원래 장면으로",
  outside: p => `고르지 않은 곳에서 달라진 글자: ${p}%`, outsideNone: "고르지 않은 곳은 그대로예요.", whole: p => `화면에서 달라진 글자: ${p}%`, reviewing: "고친 장면을 그리는 중이에요…",
  kept: n => `${n}개를 적용했어요. 전체 영상은 다시 렌더해야 바뀌어요.`, overlaps: l => `${l}번은 먼저 적용한 수정과 겹쳐서 에이전트가 다시 맞춰요.`, tookOut: "그 요청만 되돌렸어요.", declined: "적용하지 않았어요. 대화에서 그 요청을 눌러 나중에 적용할 수 있어요.",
  "undo-overlaps": "나중에 바뀐 코드와 겹쳐서 이것만 되돌릴 수 없어요. 새 요청으로 “빼 달라”고 적어 주세요.", "too-many-notes": "요청은 한 번에 20개까지 보낼 수 있어요. 먼저 온 답을 확인해 주세요.", "note-gone": "이미 끝난 요청이에요.",
  share: (n, of) => n === of ? `${n.toLocaleString()}개` : `${of.toLocaleString()}개 중 ${n.toLocaleString()}개`,
  focus: "고른 물체로 다가가서 크게 봐요 (F)", walls: "앞을 가리는 벽과 천장 숨기기", marks: "아무것도 없는 곳을 회색으로 보기",
  partsHead: "장면 목록", showAll: "모두 보이기", hide: "숨기기", unhide: "보이기", closer: "가까이 보기", where: n => `물체 ${n}개`, line: (f, l) => `${f} ${l}째 줄`,
  play: "재생", pause: "멈춤", rough: "거친 미리보기", sharp: "선명하게 그렸어요", drawing: "글자로 그리는 중…", void: n => `(빈 곳 ${n}%)`, without: "이 각도에서 뺀 효과: ", effects: { steam: "김", pour: "붓기", lines: "전선" },
  way: "카메라 길", wayLead: "점을 끌면 옆 점까지만 부드럽게 휘어요. 내려다볼 때는 높이가 그대로예요. 높이는 점을 누르면 나오는 파란 화살표로 바꿔요.", wayHint: "길 위의 점을 누르세요. 왼쪽 아래 작은 화면이 영상에 나오는 모습이에요.", wayPoint: (n, t) => `${n}번 점, ${t}`,
  wayZoom: "확대", wayAdd: "지금 순간에 점 넣기", wayDrop: "점 빼기", wayCalm: "이 점 원래대로", ways: "길 버전", wayFirst: "처음 길", wayNow: "고치는 중", waySaved: t => `${t} 저장`, wayOther: "지금 저장된 길", wayInUse: "사용 중", wayUse: "이 길로 바꾸기", wayGuest: n => `‘${n}’을 보는 중이에요. 아직 바꾸지 않았어요.`, wayAim: "보는 곳", wayPeek: "영상 화면", wayBig: "영상 화면을 ASCII로 크게 보기", wayMoved: n => n ? `점 ${n}개 바꿈` : "처음 길로", wayNone: "카메라가 지나는 길을 다 읽지 못해서 여기서는 고칠 수 없어요.",
  wayPlay: "영상처럼 재생", wayBack: "길 고치기로 돌아가기",
  foundAsks: ["지금 검토받기", "검토를 기다리는 중…", "검토하는 중…"], foundWaits: "검토를 부탁했어요. AI가 곧 시작해요.", foundQueue: "하던 요청을 마치면 검토를 시작해요.", foundDirty: "저장하지 않은 변경은 검토에 들어가지 않아요. 먼저 저장하세요.",
  foundLead: "[지금 검토받기]를 누르거나 카메라나 장면을 바꿔 저장하면 AI가 영상 전체를 검토하고 더 나은 방법을 제안해요. 시간을 누르면 그 구간이 재생돼요.", foundOld: "이 검토 뒤에 장면이 바뀌었어요. 아래는 바뀌기 전 장면에 대한 내용이에요.", foundBusy: "AI가 저장한 장면을 검토하는 중이에요.", foundHead: "AI의 제안", foundNew: "AI의 검토가 왔어요. ‘AI 검토·제안’에서 볼 수 있어요.",
  tipTry: "적용해 보기", tipPlay: "재생", tipBack: "되돌리기", tipOn: "적용해 본 상태예요. 마음에 들면 저장하세요.", tipSaved: "저장돼 있어요.", tipLocked: "지금 장면에서는 바꿀 수 없는 값이에요.", span: (a, b) => a === b ? `${a}초` : `${a}~${b}초`,
  axis: { X: "오른쪽에서 보기", "-X": "왼쪽에서 보기", Y: "뒤에서 보기", "-Y": "앞에서 보기", Z: "위에서 보기", "-Z": "아래에서 보기" }, gridShort: (c, r) => `가로 ${c}자, 세로 ${r}자.`, trail: "미리보기에는 잔상 효과가 빠져 있어요.",
  savedRender: "저장했어요. 재생하면 바로 볼 수 있고, 완성 영상은 다음에 전체 렌더할 때 바뀌어요.", differs: "코드와 렌더된 값이 달라 잠갔어요: ",
  "not-writable": "코드에서 안전하게 바꿀 수 없어 잠갔어요: ", "not-a-knob": "조절할 수 없는 값이에요: ", "not-in-passes": "이 렌더에는 없는 값이에요: ",
  "code-changed": "에이전트가 장면을 고치는 중이에요. 끝나면 다시 저장해 주세요.", "frame-gone": "이 순간은 다시 렌더하는 중이에요.",
  "no-passes": "시험 프레임이 아직 없어요.", "bad-photo": "사진을 열 수 없어요: ", manifest: "studio.json을 읽지 못해 이전 상태를 보여 주고 있어요: ",
  token: "스튜디오에 연결하지 못했어요. 이 창을 새로고침해 주세요.", offline: "스튜디오가 꺼져 있어요. 다시 켜면 이 창에서 이어서 쓸 수 있고, 바꾸던 값도 남아 있어요.", other: "문제가 생겼어요: ",
  time: "시간", sec: "초", divider: "비교 경계",
  keys: [["휠", "확대"], ["끌기", "이동"], ["1–4", "비교 바꾸기"], [", .", "이전·다음 순간"], ["Ctrl Z", "되돌리기"], ["B", "구역 고르기"], ["Ctrl S", "저장"]],
  lookKeys: [["끌기", "돌기"], ["오른쪽 끌기", "이동"], ["Alt 끌기", "고개"], ["W A S D", "걷기"], ["1–6", "방향"], ["0", "영상·자유"], ["Z", "입체·ASCII"], ["B", "구역 고르기"]],
};
const EN = {
  lead: "Your agent picked these. Move one and the picture follows.",
  views: { now: "Off", photo: "Photo", side: "Saved", wipe: "Over saved" }, view: "Compare", cams: { video: "Video", free: "Free view" }, camTip: { video: "Exactly as in the video (0)", free: "Walk around in the scene (0)" }, modes: { ascii: "ASCII", solid: "Solid" },
  now: "My values", saved: "Saved", photo: "Original photo",
  undoAll: "Undo all", undo: "Undo", redo: "Redo", undoOne: "Back to the saved value", save: "Save", saving: "Saving…", nothing: "Nothing changed",
  count: n => `${n} unsaved ${n === 1 ? "change" : "changes"}`, fit: "Fit", zoomIn: "Zoom in", zoomOut: "Zoom out", real: "Show at actual size",
  restyle: "Make the video again", running: "Making the video. This takes a few minutes.", done: "New video ready. The previous one is in out/studio/history.", failed: "The video could not be made: ",
  savedNone: "Saved. The next full render will use it.", savedRestyle: "Saved. Make the video again to see it there.",
  reloaded: "Your agent loaded a new version of the scene.", dropped: "No longer here: ",
  "no-blender": "Blender was not found, so the scene cannot be opened.", "other-file": "Another file uses this value, so it cannot be changed here: ", "needs-full": "A trail needs the frames before it. It can be moved after a full render.",
  blender: "Blender stopped: ", slow: "Let go and the scene is built again. This takes a few seconds.", building: "Blender is building the scene again…",
  zoomHint: "Wheel to zoom", tune: "Tune", around: "Look around", solid: "Solid", opening: "Opening the scene in Blender…", again: "Try again", noGL: "This browser cannot draw 3D. Turn on hardware acceleration.",
 
  sides: { values: "Values", camera: "Camera", wishes: "Chat", found: "AI review" }, mend: "Pick an area", mendHere: "Change this", memoHead: "Picked", memoLead: "What stands mostly inside the box is picked. Click things in the picture or the list to add them.", memoEmpty: "Nothing is here. Say what should be built in this place.", memoAsk: "What should change? For example: make the presents bigger, leave out the red one",
  send: "Send", sending: "Sending…", drop: "Never mind", withdraw: "Withdraw", deaf: "No agent is waiting right now. Tell it in the chat: “look at my studio comments”.",
  hintNone: "Write below what should change, such as “a bigger star” or “step back a little at 8 s”. For one part only, draw a box with [Pick an area] below or click an object in the picture first.", hintSent: "Sent. You can pick the next place now.",
  status: { sent: "In line", read: "Read", working: "Working", replied: "Ready to check", answered: "Answered", applied: "Applied", declined: "Not applied", withdrawn: "Withdrawn", closed: "Read", undone: "Taken out" }, again: "This touches the same place as a change you applied first. Your agent is fitting it on top.",
  split: "Width of the picture and the panel (drag, ← →, double-click for the first width)", boxTip: "Draw a box round what should change (B)", boxHint: "Drag a box round what should change. Esc to stop.", closerTool: "Zoom to object", allTool: "See everything", allTip: "Steps back until the whole scene is seen. Select an object to go to that instead (F)", wallsTool: "Hide walls in the way", marksTool: "Mark unbuilt places",
  wallsOn: n => `Hid ${n} ${n === 1 ? "wall or ceiling" : "walls and ceilings"} in the way. The video still shows them.`, wallsNone: "On. No wall is in the way from here.", wallsOff: "Showing every wall. From outside they can cover the scene.", marksOn: "Places where nothing was built are grey. The video does not show this.", marksOff: "Grey is off. Places where nothing was built are black.",
  why: "First picked because: ", range: (a, b) => `Only ${a} to ${b} can be used, so the nearest value was taken.`, badNumber: "Type a number.", oldPic: "Earlier scene", filmOld: "Drawing the small pictures again. The faint ones show the earlier scene.", filmOff: "The small pictures show the earlier scene.",
  pending: "You are writing a request. Go on", remove: n => `Delete ${n}`, removeWarn: n => `${n} applied ${n === 1 ? "request" : "requests"}: only the record goes, the scene stays. It cannot be taken out alone afterwards.`, removeYes: "Delete anyway", removed: n => `Deleted ${n} ${n === 1 ? "request" : "requests"}.`, removeUndo: "Undo", inCode: "In the code",
  keep: "Apply", decline: "Don’t apply", okay: "OK", takeOut: "Take out", keepAll: n => `Apply ${n} selected`, keepNone: "Select what to apply", pickAll: "Select all", pickNone: "Select none", applying: "Merging and checking…", pickOne: n => `Select ${n}`, doneHead: n => `Finished requests (${n})`, steps: "Progress",
  min: "m", talkAsk: "What should change?", unpick: "Unpick", follow: n => `Going on with ${n}`, followOff: "Start anew", thinking: "Thinking", didAll: n => `${n} ${n === 1 ? "step" : "steps"}`,
  asks: "Waiting for your permission in Claude Code. Please look there.", stopped: "The agent stopped without an answer. Tell it in Claude Code to go on.",
  doCode: "the scene", doList: "the list of values", doEdit: f => `Change ${f}`, doRead: f => `Read ${f}`, doPicture: "Look at a picture", doLook: "Drawing it", doReview: "Send the review", doFind: "Search the code", doWeb: "Search the web", doRun: "Run a command", doHelper: "Ask a helper",
  foundChat: "I looked at the scene you saved.", foundOpen: "See the review",
  reloadPage: "The studio was started again in a new version. Reload this page.", restart: "The studio was updated. Close it, open it again, then reload this page.",
  loading: "loading", drawing1: "drawing", wasEarly: "as it was then", removeOne: "Delete", judging: "Working on it…", badColor: "Write a colour with six digits, such as #ffcc00.", boxMiss: "Draw the box inside the picture of the video.",
  sentWith: (t, box, parts) => [`At ${t}`, box ? "an area" : "", parts].filter(Boolean).join(", "), tipMoves: n => `Changes ${n} ${n === 1 ? "point" : "points"} of the present path.`,
  wasTag: "Before", isTag: "After", soFar: "So far", diffTag: "What changed", diffOn: "Show what changed", diffOff: "Show the picture", walk: "Look around", compare: "Before and after", closeReview: "Close the comparison", trial: n => `You are looking at the draft of request ${n}. It is not applied yet.`, trialEnd: "Back to the scene",
  outside: p => `Characters that changed outside your pick: ${p}%`, outsideNone: "Nothing changed outside your pick.", whole: p => `Characters that changed in the picture: ${p}%`, reviewing: "Drawing the changed scene…",
  kept: n => `Applied ${n}. The video changes after the next full render.`, overlaps: l => `Request ${l} overlaps with a change applied first. Your agent will fit it again.`, tookOut: "Only that request was taken out.", declined: "Not applied. You can still apply it under Finished requests.",
  "undo-overlaps": "Later changes touch the same code, so this one cannot be taken out alone. Send a request asking to remove it.", "too-many-notes": "Up to 20 requests can be open. Check the answers you have first.", "note-gone": "That request is finished already.",
  share: (n, of) => n === of ? n.toLocaleString() : `${n.toLocaleString()} of ${of.toLocaleString()}`,
  focus: "Goes to the selected object (F)", walls: "Hide walls and ceilings in the way", marks: "Show places where nothing was built in grey",
  partsHead: "Scene", showAll: "Show all", hide: "Hide", unhide: "Show", closer: "Go closer", where: n => `${n} ${n === "1" ? "object" : "objects"}`, line: (f, l) => `${f} line ${l}`,
  play: "Play", pause: "Pause", rough: "Rough preview", sharp: "Sharp picture", drawing: "Drawing the characters…", void: n => `(${n}% empty)`, without: "Left out from this side: ", effects: { steam: "steam", pour: "pouring", lines: "wires" },
  way: "Camera path", wayLead: "Drag a point: the way bends only up to the points next to it. Seen from above, its height stays; the blue arrow of a picked point changes the height.", wayHint: "Click a point on the path. The small picture at the bottom left is what the video shows.", wayPoint: (n, t) => `Point ${n}, ${t}`,
  wayZoom: "Zoom", wayAdd: "Add a point at this moment", wayDrop: "Remove point", wayCalm: "Put this point back", ways: "Versions", wayFirst: "First path", wayNow: "Being changed", waySaved: t => `Saved ${t}`, wayOther: "Path saved now", wayInUse: "in use", wayUse: "Use this path", wayGuest: n => `Showing “${n}”. Nothing is changed yet.`, wayAim: "Looks here", wayPeek: "Video", wayBig: "Show the video picture large, in ASCII", wayMoved: n => n ? `${n} ${n === 1 ? "point" : "points"} changed` : "back to the first path", wayNone: "The way of the camera could not be read in time, so it cannot be changed here.",
  wayPlay: "Play as in the video", wayBack: "Back to the path",
  foundAsks: ["Review now", "Waiting for the review…", "Reviewing…"], foundWaits: "You asked for a review. The AI starts soon.", foundQueue: "The review starts when the present request is done.", foundDirty: "Changes you have not saved are not part of the review. Save them first.",
  foundLead: "Press [Review now], or save a change to the camera or the scene: the AI looks at the whole video and suggests what would make it better. Click a time to play that part.", foundOld: "The scene has changed since. This is about the scene before that.", foundBusy: "The AI is reviewing the scene you saved.", foundHead: "What the AI suggests", foundNew: "The AI has reviewed the scene. See “AI review”.",
  tipTry: "Try it", tipPlay: "Play", tipBack: "Undo", tipOn: "You are trying this. Save it if you like it.", tipSaved: "This is saved.", tipLocked: "This value cannot be changed in the scene as it is.", span: (a, b) => a === b ? `${a} s` : `${a}–${b} s`,
  axis: { X: "From the right", "-X": "From the left", Y: "From behind", "-Y": "From the front", Z: "From above", "-Z": "From below" }, gridShort: (c, r) => `${c} by ${r} characters.`, trail: "The preview leaves out the motion trail.",
  savedRender: "Saved. Play it here right away; the finished video changes with the next full render.", differs: "Locked, the code and the render disagree: ",
  "not-writable": "Locked, it cannot be changed safely in the code: ", "not-a-knob": "Not an adjustable value: ", "not-in-passes": "Not part of this render: ",
  "code-changed": "Your agent is editing the scene. Save again when it is done.", "frame-gone": "This moment is being rendered again.",
  "no-passes": "There are no test frames yet.", "bad-photo": "The photo cannot be opened: ", manifest: "studio.json could not be read, showing the previous state: ",
  token: "Could not connect to the studio. Reload this window.", offline: "The studio is not running. Start it again and carry on in this window; your values are still here.", other: "Something went wrong: ",
  time: "Time", sec: " s", divider: "Comparison edge",
  keys: [["Wheel", "zoom"], ["Drag", "move"], ["1–4", "compare"], [", .", "previous, next moment"], ["Ctrl Z", "undo"], ["B", "pick an area"], ["Ctrl S", "save"]],
  lookKeys: [["Drag", "orbit"], ["Right drag", "move"], ["Alt drag", "turn"], ["W A S D", "walk"], ["1–6", "sides"], ["0", "video or free"], ["Z", "solid or ASCII"], ["B", "pick an area"]],
};
const ko = navigator.language.startsWith("ko"), T = ko ? KO : EN;
document.documentElement.lang = ko ? "ko" : "en";
const $ = id => document.getElementById(id);
const letter = e => /^[ -~]+$/.test(e.key) && e.key !== "Process" || !/^Key[A-Z]$/.test(e.code) ? e.key.toLowerCase() : e.code[3].toLowerCase();   // the same keys while typing Korean
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const BACK = $("undo").innerHTML, RAMP = ".,:;-~=+i*tcoezXdq0#%&8W@", FILM = 12;

let token = document.querySelector('meta[name="studio-token"]').content;
const version = document.querySelector('meta[name="studio-version"]').content;
let state = null, values = {}, frame = null, saving = false, view = "now";
let shown = 0, asked = 0, busy = false, again = false, jobSeen = "idle", notes = {};
let past = [], future = [], mark = "{}";                       // undo history; `mark` is the last settled set of values
let zoom = 0, panX = 0, panY = 0, cut = .5;                     // zoom 0 = fit
let url = {}, filmRun = 0;                                     // object urls by picture: now, saved, photo

/* ---- talking to the server ---- */

const KEEP = ["/api/save", "/api/note", "/api/more", "/api/verdict", "/api/restyle"];      // these change something: they go through even when the page is reloaded right after
async function api(path, body, retry = true) {
  const keep = KEEP.includes(path);
  return ask(path, body, retry, keep);
}
async function ask(path, body, retry, keep) {
  const text = body && JSON.stringify(body), r = await fetch(path, { method: body ? "POST" : "GET", headers: { "X-Studio-Token": token }, body: text, keepalive: keep && text.length < 20000 });
  if (r.status === 204) return null;
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    if (e.error === "token" && retry) {                         // the studio was restarted: its page has the new token
      const page = await (await fetch("/")).text();
      token = new DOMParser().parseFromString(page, "text/html").querySelector('meta[name="studio-token"]')?.content || "";
      return api(path, body, false);
    }
    throw Object.assign(new Error(e.error || "other"), { code: e.error || "other", detail: e.detail || "" });
  }
  if (r.headers.get("Content-Type").startsWith("application/json")) return r.json();
  const blob = await r.blob(), info = r.headers.get("X-Studio-Info");
  return Object.assign(blob, { info: info ? JSON.parse(info) : {} });
}
const say = e => !e.code ? T.offline : T[e.code] ? T[e.code] + (T[e.code].endsWith(": ") ? e.detail : "") : T.other + (e.detail || e.code);

/* one line for whatever needs attention; each source clears only its own message */
function note(source, text) {
  notes[source] = text;
  const all = [...new Set(Object.values(notes).filter(Boolean))];
  $("notice").hidden = !all.length;
  $("notice").textContent = all.join(" ");
}

/* what is going on right now, apart from what went wrong */
const works = {};
function work(source, text) { works[source] = text; const t = Object.values(works).filter(Boolean).at(-1); $("work").hidden = !t; $("work").textContent = t || ""; }
let hinting = 0;
function hint(text, ms = 0) { clearTimeout(hinting); $("hint").textContent = text; $("hint").hidden = !text; if (ms) hinting = setTimeout(() => hint(""), ms); }

/* ---- values ---- */

const open = () => state.knobs.filter(k => !k.locked);
const bent = () => JSON.stringify(values["@camera"]) !== JSON.stringify(state.camera);      // the camera path (way.js) differs from the saved one
const changed = () => Object.fromEntries([...open().filter(k => !same(k)).map(k => k.id), ...(bent() ? ["@camera"] : [])].map(id => [id, values[id]]));
const same = (k, v = values[k.id]) => k.type === "color" ? v.every((x, i) => x === k.value[i]) : v === k.value;
const dirty = () => state && Object.keys(changed()).length > 0;
const digits = k => Math.min(6, Math.max(...[k.step, k.min].map(n => (String(n).split(".")[1] || "").length)));
const HEX = { up: v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, down: v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 };
const hex = (k, v) => "#" + v.map(x => Math.round(255 * Math.min(1, Math.max(0, k.linear ? HEX.up(x) : x))).toString(16).padStart(2, "0")).join("");
const unhex = (k, h) => [1, 3, 5].map(i => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return +(k.linear ? HEX.down(x) : x).toFixed(4); });
const turn = (k, v) => k.invert ? k.min + k.max - v : v;            // the number a person sees grows to the right, like the slider
const show = (k, v) => k.type === "color" ? hex(k, v) : String(+turn(k, v).toFixed(digits(k)));
const low = k => Math.min(k.min, k.value), high = k => Math.max(k.max, k.value);

const inScene = v => JSON.stringify(open().filter(k => k.kind === "rebuild").map(k => v[k.id]));
function settle() {                                             // one finished move = one step of undo
  const now = JSON.stringify(values), before = mark;
  if (now === mark) return;
  past.push(mark); future = []; mark = now;
  buttons();
  if (inScene(values) !== inScene(JSON.parse(before))) refresh(true);     // the scene is built again only once the hand lets go
}
function refresh(scene) { memo.leave(); memo.close(); way.guest = null; look.on ? lookChanged(scene) : draw(); }
function step(from, to) {
  if (!from.length) return;
  const was = inScene(values); $("after").textContent = "";
  to.push(mark); mark = from.pop();
  values = { ...values, ...JSON.parse(mark) };
  rows(); refresh(was !== inScene(values));
}
const rows = () => { $("knobs").replaceChildren(...state.knobs.map(knob)); buttons(); };

function buttons() {
  const diff = open().filter(k => !same(k)), path = bent(), n = diff.length + path;
  $("undo").disabled = !past.length; $("redo").disabled = !future.length;
  $("diff").hidden = !n;
  $("count").textContent = T.count(n);
  $("list").replaceChildren(...diff.flatMap(k => [make("dt", "", k.label), told(k, "old", k.value), told(k, "now", values[k.id])]), ...(path ? [make("dt", "", T.way), make("dd"), make("dd", "now", T.wayMoved(way.differ(values["@camera"], state.camera)))] : []));
  memo.sides(n); found.show(); way.panel();
  $("save").disabled = !n || saving;
  $("save").textContent = saving ? T.saving : n ? T.save : T.nothing;
}

function told(k, cls, v) {
  const d = make("dd", cls, show(k, v));
  if (k.type === "color") { const b = make("b"); b.style.background = hex(k, v); d.prepend(b); }
  return d;
}

function knob(k) {
  const el = make("section", "knob" + (k.locked ? " locked" : "")), top = make("div", "top"), label = make("label", "", k.label);
  top.append(label);
  el.append(top, make("p", "why", (k.outdated ? T.why : "") + k.why));
  if (k.locked) {
    if (k.value !== null) top.append(make("span", "fixed", show(k, k.value)));
    el.append(make("p", "lock", say(k.locked)));
    return el;
  }
  const back = make("button", "icon back"), num = make("input", "num"), ramp = make("div", "ramp"), range = make("input"), glyphs = make("div", "glyphs"), hand = make("i", "hand"), was = make("i", "was");
  if (k.kind === "rebuild") el.append(make("p", "slow", T.slow));
  back.type = "button"; back.innerHTML = BACK; back.title = T.undoOne; back.setAttribute("aria-label", `${k.label}: ${T.undoOne}`);
  const say1 = text => { el.querySelector(".bound")?.remove(); if (text) { const p = make("p", "bound", text); p.setAttribute("role", "status"); el.append(p); setTimeout(() => p.remove(), 6000); } };
  num.addEventListener("blur", () => { if (!num.value.trim()) { num.value = show(k, values[k.id]); } });
  num.inputMode = "decimal"; num.setAttribute("aria-label", k.label);
  if (k.type === "color") {
    const tint = make("div", "tint"), pick = make("input"), was0 = hex(k, k.value);
    pick.type = "color"; pick.id = "k-" + k.id; label.htmlFor = pick.id; num.classList.add("hex"); num.inputMode = "text"; num.maxLength = 7;
    const paint = () => { const v = values[k.id]; pick.value = num.value = hex(k, v); el.classList.toggle("changed", !same(k)); buttons(); };
    const set = h => { values[k.id] = h === was0 ? [...k.value] : unhex(k, h); $("after").textContent = ""; if (k.kind !== "rebuild") refresh(false); paint(); };
    pick.addEventListener("input", () => set(pick.value)); pick.addEventListener("change", settle);
    num.addEventListener("change", () => { const h = "#" + num.value.replace("#", "").toLowerCase(); const ok = /^#[0-9a-f]{6}$/.test(h); ok ? set(h) : paint(); settle(); say1(ok ? "" : T.badColor); });
    back.addEventListener("click", () => { set(was0); settle(); });
    tint.append(pick); top.append(back, num); top.after(el.querySelector(".why"), tint); paint();
    return el;
  }
  const lo = low(k), hi = high(k), place = v => k.invert ? lo + hi - v : v, at = v => (place(v) - lo) / (hi - lo), left = p => `calc(9px + ${p} * (100% - 18px))`;
  Object.assign(range, { type: "range", id: "k-" + k.id, min: lo, max: hi, step: "any" });
  label.htmlFor = range.id;
  glyphs.setAttribute("aria-hidden", "true");
  glyphs.append(...[...RAMP].map(c => make("i", "", c)));
  was.style.left = left(at(k.value));
  ramp.append(glyphs, was, hand, range); top.append(back, num); el.querySelector(".why").after(ramp);
  const paint = () => {
    const v = values[k.id], p = at(v);
    range.value = place(v); num.value = show(k, v); hand.style.left = left(p);
    [...glyphs.children].forEach((g, i, all) => { const d = i / (all.length - 1) - p; g.className = Math.abs(d) < .028 ? "under" : d < 0 ? "on" : ""; });
    range.setAttribute("aria-valuetext", show(k, v));
    el.classList.toggle("changed", v !== k.value);
    buttons();
  };
  const set = v => {
    v = Math.min(hi, Math.max(lo, +(k.min + Math.round((v - k.min) / k.step) * k.step).toFixed(6)));
    if (Math.abs(v - k.value) < k.step / 2) v = k.value;          // the saved value is always reachable
    if (v !== values[k.id]) { values[k.id] = v; $("after").textContent = ""; if (k.kind !== "rebuild") refresh(false); }
    paint();
  };
  /* the pointer sets the value from the same 9px inset the ramp is drawn with, so the hand stays under it */
  const drag = e => { const r = ramp.getBoundingClientRect(); set(place(lo + (hi - lo) * Math.min(1, Math.max(0, (e.clientX - r.left - 9) / (r.width - 18))))); };
  range.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); range.focus({ focusVisible: false }); range.setPointerCapture(e.pointerId); drag(e); });
  range.addEventListener("pointermove", e => { if (range.hasPointerCapture(e.pointerId)) drag(e); });
  range.addEventListener("lostpointercapture", settle);
  range.addEventListener("input", () => set(place(+range.value)));
  range.addEventListener("change", settle);
  range.addEventListener("keydown", e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d) { e.preventDefault(); set(values[k.id] + (k.invert ? -d : d) * k.step); settle(); }
  });
  num.addEventListener("change", () => {
    const v = parseFloat(num.value.replace(",", ".")), [a, b] = [turn(k, lo), turn(k, hi)].sort((x, y) => x - y), n = x => +x.toFixed(digits(k)), told = !isFinite(v) ? T.badNumber : v < n(a) || v > n(b) ? T.range(n(a), n(b)) : "";
    isFinite(v) ? set(turn(k, v)) : paint(); settle(); say1(told);
  });
  back.addEventListener("click", () => { set(k.value); settle(); });
  paint();
  return el;
}

/* ---- pictures ---- */

function put(name, blob) {
  if (url[name]) URL.revokeObjectURL(url[name]);
  url[name] = blob ? URL.createObjectURL(blob) : "";
  return Promise.all([...document.querySelectorAll(`img[data-pic=${name}]`)].map(i => {
    if (!blob) { i.removeAttribute("src"); return null; }
    i.src = url[name];
    return i.decode().catch(() => {});
  })).then(layout);
}

/* one request at a time: while one is drawing, only the newest wish is remembered */
let sharpen = false, later = 0;
async function draw() {
  if (look.on) return;
  if (busy) { again = true; return; }
  busy = true;
  const slow = setTimeout(() => work("build", T.building), 900);     // until the newest wish is on the screen
  do {
    again = false;
    const mine = ++asked, fine = sharpen;
    sharpen = false;
    try {
      const blob = await api("/api/preview", { values: changed(), frame, fine });
      if (blob && mine > shown) {
        shown = mine; await put("now", blob); $("panes").classList.remove("stale"); note("draw", ""); clearTimeout(later); rough(blob.info.live && !blob.info.fine);
        const more = blob.info.live ? !blob.info.fine : !fine && state.full && state.folder === "passes";      // rough first; sharp, or with its trail, once the hand rests
        if (more && !again) later = setTimeout(() => { sharpen = true; draw(); }, 400);
      }
    } catch (e) {
      $("panes").classList.add("stale");
      note("draw", e.code ? say(e) : "");
    }
  } while (again);
  clearTimeout(slow); work("build", "");
  busy = false;
}

function late(name, why) {                                      // the picture still shows another moment: say so
  for (const p of document.querySelectorAll(`img[data-pic=${name}]`)) p.classList.toggle("late", !!why); for (const t of document.querySelectorAll(`[data-of=${name}]`)) t.textContent = T[name] + (why ? ` (${why})` : ""); layout();
}
function rough(on) { for (const p of document.querySelectorAll("img[data-pic=now]")) p.classList.remove("late"); for (const t of document.querySelectorAll("[data-of=now]")) t.textContent = T.now + (on ? ` (${T.rough})` : ""); layout(); }

let savedFor = null;
async function reference() {                                    // the picture to compare with, only when a view shows it
  try {
    if (view === "photo" && !url.photo) await put("photo", await api("/api/still", { kind: "photo" }));
    const want = frame;
    if ((view === "side" || view === "wipe") && savedFor !== want) {
      late("saved", T.loading);
      const blob = await api("/api/still", { kind: "saved", frame: want });
      if (want === frame) { savedFor = want; await put("saved", blob); late("saved"); }
    }
    note("ref", "");
  } catch (e) { note("ref", e.code ? say(e) : ""); }
}

function compare(next) { memo.close(); hint(""); if (look.on) tab(false); viewAs(next); }
function viewAs(next) {
  view = next;
  for (const b of $("views").children) { const on = b.dataset.view === view; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; }
  const pane = (...pics) => {
    const p = make("div", "pane");
    for (const name of pics) {
      const i = make("img", name === "now" ? "live" : ""); i.dataset.pic = name; i.alt = T[name]; i.draggable = false;
      if (url[name]) i.src = url[name];
      p.append(i);
    }
    for (const name of pics) { const t = make("span", "tag" + (name === "now" ? " new" : ""), T[name]); t.dataset.of = name; p.append(t); }
    return p;
  };
  const panes = { now: [["now"]], photo: [["photo"], ["now"]], side: [["saved"], ["now"]], wipe: [["now", "saved"]] }[view].map(p => pane(...p));
  if (view === "wipe") {
    const w = make("button", "wipe");
    w.type = "button"; w.setAttribute("aria-label", T.divider);
    w.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 6 3 10l4 4M13 6l4 4-4 4"/></svg>';
    w.addEventListener("pointerdown", e => { e.stopPropagation(); w.setPointerCapture(e.pointerId); });
    w.addEventListener("pointermove", e => {
      if (!w.hasPointerCapture(e.pointerId)) return;
      const r = w.parentNode.querySelector(".live").getBoundingClientRect();
      cut = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); layout();
    });
    w.addEventListener("keydown", e => { const d = { ArrowLeft: -.02, ArrowRight: .02 }[e.key]; if (d) { e.preventDefault(); cut = Math.min(1, Math.max(0, cut + d)); layout(); } });
    panes[0].append(w);
  }
  $("panes").replaceChildren(...panes);
  layout(); reference();
}

/* every pane shows the same part of the picture; the photo fills the same room. Two pictures stand close together. */
const EDGE = 14, DOCK = 62;
function room() { const p = $("panes").firstChild; return [Math.max(40, p.clientWidth - EDGE * 2), Math.max(40, p.clientHeight - EDGE - DOCK)]; }
const fitScale = () => { const [w, h] = room(); return Math.min(w / state.size[0], h / state.size[1]); };
const scale = () => zoom || fitScale();
const inward = (paneWidth, w) => $("panes").children.length < 2 ? 0 : Math.max(0, (paneWidth - w) / 2 - EDGE);
function layout() {
  if (!state || !$("panes").firstChild) return;
  const s = scale(), [W, H] = state.size, [rw, rh] = room(), w = W * s, h = H * s;
  const mx = Math.max(0, (w - rw) / 2), my = Math.max(0, (h - rh) / 2);
  panX = Math.min(mx, Math.max(-mx, panX)); panY = Math.min(my, Math.max(-my, panY));
  for (const [n, p] of [...$("panes").children].entries()) {
    p.classList.toggle("close", s > 1);
    const mid = p.clientWidth / 2 + panX, cy = EDGE + rh / 2 + panY;
    for (const i of p.querySelectorAll("img")) {
      let iw = w, ih = h;
      if (i.dataset.pic === "photo" && i.naturalWidth) { const f = Math.min(rw / i.naturalWidth, rh / i.naturalHeight) * s / fitScale(); iw = i.naturalWidth * f; ih = i.naturalHeight * f; }
      const x = mid + inward(p.clientWidth, iw) * (n ? -1 : 1) - iw / 2, y = cy - ih / 2;
      Object.assign(i.style, { width: iw + "px", height: ih + "px", transform: `translate(${x}px, ${y}px)` });
      const tag = p.querySelector(`[data-of=${i.dataset.pic}]`), pair = view === "wipe" && i.dataset.pic === "now";
      const tx = pair ? Math.min(p.clientWidth - 8, x + iw - 8) - tag.offsetWidth : Math.max(8, x + 8);
      tag.style.transform = `translate(${tx}px, ${Math.max(8, y + 8)}px)`;
      if (i.dataset.pic === "saved") i.style.clipPath = view === "wipe" ? `inset(0 ${(1 - cut) * 100}% 0 0)` : "";
    }
    const bar = p.querySelector(".wipe");
    if (bar) { const y = Math.max(0, cy - h / 2); bar.style.transform = `translate(${mid - w / 2 + cut * w}px, ${y}px)`; bar.style.height = Math.min(p.clientHeight, cy + h / 2) - y + "px"; }
  }
  $("real").textContent = Math.round(s * 100) + "%";
}
function zoomTo(next, px = null, py = null) {                   // keeps the point under the pointer where it is
  const s = scale(), fit = fitScale();
  next = Math.min(4, next);
  if (next <= fit) { zoom = panX = panY = 0; return layout(); }
  const p = $("panes").firstChild, r = p.getBoundingClientRect(), [, rh] = room();
  const side = px !== null && px - r.left > p.clientWidth ? -1 : 1, shift = z => side * inward(p.clientWidth, state.size[0] * z);
  const dx = px === null ? 0 : (px - r.left) % p.clientWidth - p.clientWidth / 2, dy = py === null ? 0 : py - r.top - EDGE - rh / 2;
  panX = px === null ? panX * next / s : dx - shift(next) - (dx - shift(s) - panX) * next / s; panY = dy - (dy - panY) * next / s; zoom = next;
  layout();
}

/* ---- moments ---- */

const seconds = f => ((f - 1) / state.fps).toFixed(1) + T.sec;
function moment(f) { frame = state.moments.reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a); clock(frame); }
function clock(f) {
  way.panel(); $("scrub").value = f; $("clock").textContent = seconds(f);
  $("scrub").setAttribute("aria-valuetext", seconds(f));
  const all = [...$("film").children], near = all.reduce((a, b) => Math.abs(b.dataset.f - f) < Math.abs(a.dataset.f - f) ? b : a, all[0]);
  for (const b of all) { b.setAttribute("aria-checked", b === near); b.tabIndex = b === near ? 0 : -1; }
}
function go(f) {
  memo.close();
  if (look.on) { play(false); return void lookAt(f); }
  const was = frame; moment(f); if (was !== frame) { late("now", T.drawing1); draw(); reference(); } }
const hop = d => { const m = state.moments, f = m[m.indexOf(frame) + d]; if (f) go(f); };

const filmed = new Map();                                       // frame -> { src, key }: `key` tells which scene the picture shows
async function film() {
  const m = state.moments, n = Math.min(FILM, m.length), run = ++filmRun, redo = state.stale && state.live, key = JSON.stringify([redo, state.revision, look.saves]);
  const pick = [...new Set(Array.from({ length: n }, (_, i) => m[Math.round(i * (m.length - 1) / Math.max(1, n - 1))]))];
  if (pick.join() !== [...$("film").children].map(b => b.dataset.f).join()) $("film").replaceChildren(...pick.map(f => {
    const b = make("button"), i = make("img"); i.alt = ""; i.style.aspectRatio = state.size.join("/");
    b.type = "button"; b.dataset.f = f; b.setAttribute("role", "radio"); b.append(i, make("span", "", seconds(f)));
    b.addEventListener("click", () => go(f));
    return b;
  }));
  const all = [...$("film").children], put = (b, blob, k) => { const f = +b.dataset.f, old = filmed.get(f), src = URL.createObjectURL(blob); filmed.set(f, { src, key: k }); b.firstChild.src = src; if (old) URL.revokeObjectURL(old.src); mark(); };
  const mark = () => { const left = all.filter(b => filmed.get(+b.dataset.f)?.key !== key); for (const b of all) { const old = redo && left.includes(b); b.classList.toggle("old", old); b.title = old ? T.oldPic : ""; } $("filmnote").hidden = !(state.stale && (left.length || !redo)); $("filmnote").textContent = state.live ? T.filmOld : T.filmOff; };
  for (const b of all) { const have = filmed.get(+b.dataset.f); if (have) b.firstChild.src = have.src; }
  mark();
  const get = async (b, kind) => { try { return await api("/api/still", { kind, frame: +b.dataset.f }); } catch (e) { return null; /* the moment itself says why when it is opened */ } };
  for (const b of all) if (!filmed.has(+b.dataset.f) || !redo && filmed.get(+b.dataset.f).key !== key) { const blob = await get(b, "thumb"); if (run !== filmRun) return; if (blob) put(b, blob, redo ? "old" : key); }
  if (!redo) return;
  for (const b of all) {                                         // one at a time, and only while nobody waits for Blender
    while (busy || look.busy || look.shooting || look.playing || way.drag || saving || memo.trial || memo.drawing || Object.keys(sceneValues()).length) { await new Promise(r => setTimeout(r, 300)); if (run !== filmRun) return; }
    if (filmed.get(+b.dataset.f)?.key === key) continue;
    const blob = await get(b, "fresh"); if (run !== filmRun) return; if (blob) put(b, blob, key);
  }
}

/* ---- state from the server ---- */

function load(next) {
  const first = !state, before = state, unsaved = first ? {} : changed();
  state = next;
  values = Object.fromEntries(open().map(k => [k.id, k.value])); values["@camera"] = state.camera;
  mark = JSON.stringify(values); past = []; future = [];
  const lost = [];
  if (unsaved["@camera"]) { if (!state.camera_lock && JSON.stringify(before.camera) === JSON.stringify(state.camera) && before.frames === state.frames) values["@camera"] = unsaved["@camera"]; else lost.push(T.way); delete unsaved["@camera"]; }
  for (const [id, v] of Object.entries(unsaved)) {                 // keep what was being tried, if it still exists
    const old = before.knobs.find(k => k.id === id), now = open().find(k => k.id === id && k.target === old.target);
    if (now && now.type === old.type) values[id] = now.type === "color" ? v : Math.min(high(now), Math.max(low(now), v)); else lost.push(old.label);
  }
  settle();
  memo.title();
  $("title").textContent = state.title; $("file").textContent = state.file;
  facts();
  rows();
  Object.assign($("scrub"), { min: 1, max: state.frames });
  $("track").hidden = !state.live && state.moments.length <= FILM; $("play").hidden = !state.live; $("cams").hidden = $("modes").hidden = !state.live;
  const names = Object.keys(T.views).filter(v => v !== "photo" || state.photo);
  $("views").replaceChildren(...names.map(v => { const b = make("button", "", T.views[v]); b.type = "button"; b.dataset.view = v; b.setAttribute("role", "radio"); b.addEventListener("click", () => compare(v)); return b; }));
  const at = frame ?? state.moments[Math.floor(state.moments.length * .7)];
  savedFor = null; put("photo", null);
  film(); look.on ? clock(look.when) : moment(at);
  $("boxtool").hidden = !state.live;
  if (look.on) { look.sceneKey = null; look.when = Math.min(look.when, state.frames); fetchSpace().then(() => ascii(0)); }
  if (look.on && !state.live) tab(false);
  if (first) memo.show();
  if (first && state.stale) { api("/api/still", { kind: "thumb", frame }).then(b => { if (b && !shown) { put("now", b); $("panes").classList.add("stale"); for (const t of document.querySelectorAll("[data-of=now]")) t.textContent = `${T.now} (${T.oldPic})`; layout(); } }).catch(() => {}); }
  viewAs(first ? (state.photo ? "photo" : "now") : names.includes(view) ? view : "now");
  if (!first && before.revision !== state.revision && before.revision.split("/")[0] === state.revision.split("/")[0]) $("after").textContent = T.reloaded;
  if (lost.length) $("after").textContent += " " + T.dropped + lost.join(", ");
  draw();
}

function facts() { $("facts").textContent = T.gridShort(...state.grid) + " " + (state.stale || look.on || state.folder === "passes" && state.full ? "" : T.trail); }
function keys() { $("keys").replaceChildren(...(look.on ? T.lookKeys : T.keys).map(([k, what]) => { const s = make("span"); s.append(make("kbd", "", k), what); return s; })); }

function job(j) {
  if (j.state === "running") $("after").textContent = T.running;
  else if (jobSeen === "running") { $("after").textContent = j.state === "done" ? T.done : T.failed + j.detail; if (j.state === "done") $("restyle").hidden = true; }
  $("restyle").disabled = j.state === "running";
  jobSeen = j.state;
}

const kept = s => JSON.stringify([s.camera, s.knobs.map(k => [k.id, k.value])]);
async function poll() {
  try {
    const saves = look.saves, s = await api("/api/state");
    note("net", "");
    note("manifest", s.error ? T.manifest + s.error : "");
    note("version", !s.version || s.updated ? T.restart : s.version !== version ? T.reloadPage : "");
    if (!saving && saves === look.saves) {
      if (!state || s.revision !== state.revision || kept(s) !== kept(state)) load(s);      // also when another window, or this one just before it was reloaded, saved
      job(s.job); if (s.job.state !== "running") $("restyle").hidden = !s.restyle; found.told(s.review); memo.told(s.notes, s.listening);
    }
  } catch (e) { note("net", say(e)); }
  setTimeout(poll, 1000);
}

async function save() {
  if (!dirty() || saving) return;
  saving = true; buttons();
  try {
    const r = await api("/api/save", { values: changed(), frame });
    for (const c of r.changed) if (c.id === "@camera") state.camera = values[c.id] = c.after; else state.knobs.find(k => k.id === c.id).value = values[c.id] = c.after;
    mark = JSON.stringify(values); 
    rows();
    $("after").textContent = r.next === "restyle" ? T.savedRestyle : r.next === "render" ? T.savedRender : T.savedNone;
    state.stale = r.stale ?? state.stale; state.paths = r.paths; look.saves++; for (const k of state.knobs) k.outdated = r.outdated.includes(k.id); rows(); facts();
    $("restyle").hidden = r.next !== "restyle";
    savedFor = null; if (!look.on) reference(); film(); clock(look.on ? look.when : frame);
    note("save", ""); memo.list();
  } catch (e) { note("save", say(e)); }
  saving = false; buttons();
}

/* ---- wiring ---- */

$("save").addEventListener("click", save);
$("restyle").addEventListener("click", async () => {
  $("restyle").disabled = true;
  try { await api("/api/restyle", {}); jobSeen = "running"; $("after").textContent = T.running; } catch (e) { note("save", say(e)); $("restyle").disabled = false; }
});
$("reset").addEventListener("click", () => { for (const k of open()) values[k.id] = k.value; values["@camera"] = state.camera; settle(); rows(); refresh(false); });
$("undo").addEventListener("click", () => step(past, future));
$("redo").addEventListener("click", () => step(future, past));
$("in").addEventListener("click", () => zoomTo(scale() * 1.4));
$("out").addEventListener("click", () => zoomTo(scale() / 1.4));
$("real").addEventListener("click", () => zoomTo(1));
$("fit").addEventListener("click", () => zoomTo(0));
$("scrub").addEventListener("input", e => go(+e.target.value));
$("scrub").addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); (memo.close(), look.on ? (play(false), lookAt(look.when + d)) : hop(d)); } });

const panes = $("panes");
panes.addEventListener("wheel", e => { e.preventDefault(); if (state) zoomTo(scale() * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .0025), e.clientX, e.clientY); }, { passive: false });
panes.addEventListener("pointerdown", e => { if (e.button || e.target.closest(".wipe")) return; panes.setPointerCapture(e.pointerId); panes.classList.add("held"); });
panes.addEventListener("pointermove", e => { if (panes.classList.contains("held") && state) { panX += e.movementX; panY += e.movementY; layout(); } });
panes.addEventListener("lostpointercapture", () => panes.classList.remove("held"));
new ResizeObserver(layout).observe($("port"));

for (const id of ["cams", "views", "modes", "film", "sides"]) $(id).addEventListener("keydown", e => {      // arrow keys inside a radio group
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], next = d && document.activeElement[d > 0 ? "nextElementSibling" : "previousElementSibling"];
  if (next) { e.preventDefault(); next.click(); next.focus(); }
});
addEventListener("keydown", e => {
  if (!state) return;
  const key = letter(e), typing = e.target.classList.contains("num") || e.target.tagName === "TEXTAREA";
  if (e.ctrlKey || e.metaKey) {
    if (key === "s") { e.preventDefault(); if (typing) e.target.blur(); save(); }
    else if (!typing && (key === "y" || (key === "z" && e.shiftKey))) { e.preventDefault(); step(future, past); }
    else if (!typing && key === "z") { e.preventDefault(); step(past, future); }
    return;
  }
  if (typing || e.altKey) return;
  if (look.on) { if (e.target.type !== "range" || !key.startsWith("arrow")) { if (look.key(e)) e.preventDefault(); } return; }
  if (key === "escape") { if (memo.open !== null) { memo.close(); e.preventDefault(); } return; }
  if (key === "z" || key === "0" || key === "b" || key === "p" || key === " " && !e.target.closest("button, input, summary")) { e.preventDefault(); return shortcut(key); }
  if (key === ",") hop(-1); else if (key === ".") hop(1); else if (key === "f") zoomTo(0);
  else if ("1234".includes(key)) $("views").children[key - 1]?.click();
});
addEventListener("beforeunload", e => { if (dirty() && !saving || memo.busy === "send" || $("memotext").value.trim()) e.preventDefault(); });

for (const [id, t] of [["lead", T.lead], ["reset", T.undoAll], ["restyle", T.restyle], ["fit", T.fit]]) $(id).textContent = t;
for (const [id, t] of [["undo", T.undo], ["redo", T.redo], ["in", T.zoomIn], ["out", T.zoomOut]]) { $(id).title = t; $(id).setAttribute("aria-label", t); }
$("real").title = T.real; $("scrub").setAttribute("aria-label", T.time); $("film").setAttribute("aria-label", T.time); $("views").setAttribute("aria-label", T.view);
addEventListener("DOMContentLoaded", () => { keys(); poll(); });
