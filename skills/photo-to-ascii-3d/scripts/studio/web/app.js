"use strict";
const KO = {
  lead: "에이전트가 고른 값이에요. 움직이면 바로 보이고, 저장하면 장면에 반영돼요.",
  views: { now: "끄기", photo: "원본", side: "저장본", wipe: "겹쳐 보기" }, view: "비교", cams: { video: "영상", free: "자유 시점" }, camTip: { video: "영상에 나오는 화면 (0)", free: "카메라를 직접 움직여 장면 보기 (0)" }, modes: { ascii: "ASCII", solid: "3D" },
  now: "현재", saved: "저장본", photo: "원본",
  undoAll: "모두 초기화", undo: "실행 취소", redo: "다시 실행", undoOne: "저장된 값으로", save: "저장", saving: "저장하는 중…", nothing: "변경 사항 없음",
  count: n => `변경 사항 ${n}개`, fit: "맞춤", zoomIn: "확대", zoomOut: "축소", real: "실제 크기로",
  restyle: "영상 다시 생성", running: "영상을 만드는 중이에요. 몇 분 걸려요.", done: "영상을 새로 만들었어요. 이전 영상은 out/studio/history에 있어요.", failed: "영상을 만들지 못했어요: ",
  savedNone: "저장했어요. 완성 영상은 다음에 전체 렌더할 때 바뀌어요.", savedRestyle: "저장했어요. 영상에 반영하려면 다시 만들어 주세요.",
  reloaded: "에이전트가 새 장면을 올렸어요.", dropped: "없어진 값: ",
  "no-blender": "Blender를 찾지 못해 장면을 열 수 없어요.", "other-file": "다른 파일이 불러 쓰는 값이라 여기서는 바꿀 수 없어요: ", "needs-full": "잔상은 앞 장면들이 있어야 보여요. 전체 렌더를 하면 움직일 수 있어요.",
  blender: "Blender가 멈췄어요: ", slow: "장면을 다시 만들어 보여 줘요. 몇 초 걸려요.", building: "Blender가 장면을 다시 만드는 중이에요…",
  zoomHint: "휠로 확대", tune: "조절", around: "자유 시점", solid: "입체", opening: "Blender로 장면을 여는 중이에요…", retry: "다시 시도", noGL: "이 브라우저에서는 3D를 그릴 수 없어요. 하드웨어 가속을 켜 주세요.",
 
  reelFirst: (a, b) => `움직임을 그리는 중… ${a}/${b}`, reelPart: (a, b) => `그린 곳까지 반복 재생하며 이어서 그리는 중… ${a}/${b}`, reelMore: (a, b) => `재생하면서 더 부드럽게 채우는 중… ${a}/${b}`, reelAlike: "두 장면은 3D 모양이 같아요. 밝기나 색 같은 차이는 ASCII에서 보여요.",
  verLead: "마음에 드는 상태에 이름을 붙여 저장하세요. 나중에 열어서 이어 고치거나 지금 장면과 비교할 수 있어요.", verName: "이름 (예: 차분한 버전)", verSave: "현재 상태 저장", verFirst: "첫 버전", verNo: n => `버전 ${n}`, verHere: "현재",
  verNotes: s => `요청 ${s} 반영`, verOpen: "열기", verOpening: "여는 중…", verOpenYes: "버리고 열기", verCompare: "비교", verCompareEnd: "비교 끄기", verRename: "이름 변경", verKeep: "이 시점을 버전으로 저장", verFilm: "영상 받기", verDrawing: "그리는 중… 처음 한 번은 조금 걸려요",
  verDirty: "저장하지 않은 조절 값이 있어요. 지금 저장하면 함께 들어가요.", verSame: s => `지금 장면: ${s}`, verSince: s => `‘${s}’에서 이어 고친 상태예요. 아직 버전으로 저장하지 않았어요.`, verNever: "지금 장면은 아직 버전으로 저장하지 않았어요.", verLose: "저장하지 않은 조절 값이 있어요. 열면 그 값은 사라져요.",
  verSaved: s => `저장했어요: ${s}`, verOpened: s => `열었어요: ${s}. 열기 전 장면은 버전이나 변경 기록에 남아 있어요.`, verGone: s => `삭제했어요: ${s}`, verGoneFilm: s => `영상과 함께 삭제했어요: ${s}`,
  verAutos: "변경 기록", verAutoNote: "저장하거나 적용할 때마다 저절로 남아요. 최근 20개까지 남으니, 오래 둘 것은 버전으로 저장하세요.", verWhy: { applied: s => `요청 ${s} 적용`, undone: s => `요청 ${s} 취소`, save: () => "값 저장", other: () => "스튜디오 밖에서 고친 장면" },
  "version-gone": "이미 삭제된 버전이에요.", "last-stays": "저장한 버전이 하나는 남아 있어야 해요.", "too-many-versions": "버전은 100개까지 저장할 수 있어요. 쓰지 않는 버전을 삭제해 주세요.", "no-film": "이 버전의 영상이 없어요.",
  sides: { values: "조절", camera: "카메라", wishes: "대화", versions: "버전" }, mend: "영역 선택", mendHere: "수정 요청", memoHead: "선택 항목", memoLead: "영역 안의 주요 물체예요. 화면이나 장면 목록에서 눌러 추가할 수 있어요.", memoEmpty: "빈 영역이에요. 여기에 만들 것을 적어 주세요.", memoAsk: "어떻게 바꿀까요? 예: 선물을 더 크게",
  send: "보내기", sending: "보내는 중…", drop: "취소", withdraw: "요청 취소", deaf: "연결된 에이전트가 없어요. Claude Code에 “스튜디오 이어서 봐 줘”라고 말하면 이어져요.",
  hintNone: "원하는 변경을 적어 보내세요. 예: “별을 더 크게”, “8초에서 조금 물러나 줘”. 한 부분만 바꾸려면 [영역 선택]을 쓰거나 화면에서 물체를 누르세요.", hintSent: "보냈어요. 이어서 다른 곳도 고를 수 있어요.",
  status: { sent: "대기 중", read: "확인함", working: "작업 중", replied: "결정 필요", answered: "답변 도착", applied: "적용됨", declined: "미적용", withdrawn: "취소됨", closed: "완료", undone: "적용 취소됨" }, again: "먼저 적용한 수정과 같은 곳을 건드려서, 에이전트가 그 위에 다시 맞추고 있어요.",
  split: "화면과 패널의 너비 조절 (끌기, ← →, 두 번 누르면 처음 너비)", boxTip: "바꿀 부분을 상자로 선택 (B)", boxHint: "바꿀 부분을 끌어서 선택하세요. Esc로 취소", allTool: "전체 보기", allTip: "장면 전체 보기", wallsTool: "벽 투시", marksTool: "빈 영역",
  wallsOn: n => `앞을 가리던 벽·천장 ${n}개를 숨겼어요. 영상에는 그대로 나와요.`, wallsNone: "지금 각도에서는 앞을 가리는 벽이 없어요.", wallsOff: "벽을 모두 표시해요.", marksOn: "만들지 않은 영역을 회색으로 표시해요. 영상에는 나오지 않아요.", marksOff: "회색 표시를 껐어요.",
  why: "바꾸기 전: ", range: (a, b) => `${a}부터 ${b}까지 쓸 수 있어서 가장 가까운 값으로 맞췄어요.`, badNumber: "숫자로 적어 주세요.", oldPic: "이전 장면", filmOld: "썸네일 갱신 중",
  pending: "작성 중인 요청 이어 쓰기", remove: n => `${n}개 삭제`, removeWarn: n => `적용한 요청 ${n}개는 기록만 지워지고 장면은 그대로예요. 지운 뒤에는 그 요청만 따로 되돌릴 수 없어요.`, removeYes: "삭제", removed: n => `요청 ${n}개를 삭제했어요.`, removeUndo: "실행 취소", inCode: "코드 위치",
  keep: "적용", decline: "적용 안 함", okay: "확인", takeOut: "적용 취소", keepAll: n => `${n}개 적용`, keepNone: "적용할 요청을 선택하세요", pickAll: "전체 선택", pickNone: "선택 해제", applying: "적용하는 중…", pickOne: n => `요청 ${n} 선택`, doneHead: n => `끝난 요청 ${n}개`, steps: "진행 과정",
  given: "참고 이미지 추가", givenTip: "참고할 이미지를 함께 보내요. 붙여넣거나 화면에 끌어 놓아도 돼요.", givenAsk: "이미지에서 무엇을 참고할까요? 예: 이 글씨체로", givenOff: "이미지 빼기", givenLarge: "크게 보기", givenMany: n => `이미지는 한 번에 ${n}장까지 보낼 수 있어요.`, "given-gone": "이미지를 찾을 수 없어요. 다시 추가해 주세요.",
  min: "분", talkAsk: "무엇을 바꿀까요?", unpick: "선택 해제", follow: n => `요청 ${n}에 이어서`, followOff: "새 요청",
  foundTag: "AI 리뷰", followReview: "AI 리뷰에 이어서",
  reloadPage: "스튜디오가 새 버전으로 다시 켜졌어요. 이 창을 새로고침해 주세요.", restart: "스튜디오가 업데이트됐어요. 스튜디오를 껐다가 다시 켠 뒤 새로고침해 주세요.",
  loading: "불러오는 중", drawing1: "그리는 중", wasEarly: "요청 당시", removeOne: "삭제", judging: "처리하는 중…", badColor: "색은 #ffcc00처럼 여섯 자리로 적어 주세요.", boxMiss: "카메라 뷰 안쪽을 끌어서 선택하세요.",
  sentWith: (t, box, parts) => [`${t} 화면`, box ? "선택 영역" : "", parts].filter(Boolean).join(", "), tipMoves: n => `포인트 ${n}개가 바뀌어요.`,
  wasTag: "변경 전", isTag: "변경 후", soFar: "진행 중", diffTag: "바뀐 부분", diffOn: "바뀐 부분 표시", diffOff: "이미지로 보기", walk: "3D로 보기", compare: "비교", closeReview: "비교 닫기", trial: n => `요청 ${n}의 수정본이에요. 아직 적용 전이에요.`, trialEnd: "원래 장면으로",
  outside: p => `선택 밖에서 바뀐 글자 ${p}%`, outsideNone: "선택 밖은 그대로예요.", whole: p => `화면에서 바뀐 글자 ${p}%`, reviewing: "수정한 장면을 그리는 중이에요…",
  kept: n => `${n}개를 적용했어요. 완성 영상에 반영하려면 [영상 만들기]를 누르세요.`, overlaps: l => `요청 ${l}은 먼저 적용한 수정과 겹쳐서 에이전트가 다시 맞춰요.`, tookOut: "이 요청의 적용을 취소했어요.", declined: "적용하지 않았어요. 대화에서 나중에 적용할 수 있어요.",
  "undo-overlaps": "나중에 바뀐 코드와 겹쳐서 이것만 되돌릴 수 없어요. 새 요청으로 “빼 달라”고 적어 주세요.", "too-many-notes": "요청은 한 번에 20개까지 보낼 수 있어요. 먼저 온 답을 확인해 주세요.", "note-gone": "이미 끝난 요청이에요.",
  share: (n, of) => n === of ? `${n.toLocaleString()}개` : `${of.toLocaleString()}개 중 ${n.toLocaleString()}개`,
  focus: "선택한 물체로 다가가기 (F)", walls: "앞을 가리는 벽과 천장을 숨겨요", marks: "아무것도 만들지 않은 영역을 회색으로 표시해요",
  partsHead: "장면", showAll: "모두 표시", hide: "보기에서 숨기기", unhide: "표시", closer: "선택 확대", where: n => `물체 ${n}개`, line: (f, l) => `${f} ${l}째 줄`,
  play: "재생", pause: "멈춤", rough: "거친 미리보기", sharp: "선명하게 그렸어요", drawing: "글자로 그리는 중…", coming: "지금은 3D 미리보기예요. ASCII를 그리는 중이니 잠시만 기다려 주세요", comingBox: "지금은 3D 미리보기예요. ASCII를 그리는 중이지만, 기다리지 않고 바로 선택해도 돼요", void: n => `(빈 곳 ${n}%)`, without: "이 각도에서 뺀 효과: ", effects: { steam: "김", pour: "붓기", lines: "전선" },
  make: "영상 만들기", makeOn: "영상 만드는 중", makeWait: "영상 대기 중", makeShare: p => `영상 만드는 중 ${p}%`, makeGo: "시작", makeHead: (s, n) => `전체 영상 (${s}초, ${n}프레임)`, makeMin: m => `약 ${m}분`, makeHour: (h, m) => `약 ${h}시간${m ? ` ${m}분` : ""}`,
  makeTime: t => `예상 시간은 ${t}이에요. 최근 프레임을 그린 속도로 계산했어요. 그동안 스튜디오는 계속 쓸 수 있지만 느려질 수 있어요.`, makeUnknown: "예상 시간은 아직 계산할 수 없어요. 보통 수십 분에서 몇 시간이 걸려요.", makeQuick: "글자 표현만 바뀌어서 장면을 다시 그리지 않아요. 몇 분이면 끝나요.",
  makeDirty: "저장하지 않은 변경은 영상에 들어가지 않아요.", makeOpen: n => `적용하지 않은 요청 ${n}개는 영상에 들어가지 않아요.`, makeFresh: f => `지금 장면으로 만든 영상이 이미 있어요: ${f}`, makeWaits: "에이전트에게 맡겼어요. 곧 시작해요.", makeQueue: "에이전트가 하던 일이 끝나면 시작해요.", makeStop: "영상 취소", makeSure: "멈추고 버릴까요?", foundOff: "리뷰 취소", makeBusy: "에이전트가 영상을 준비하고 있어요.",
  makeAt: (a, b) => `${b}프레임 중 ${a}프레임을 그렸어요.`, makeLeft: t => `남은 시간은 ${t}이에요.`, makeLast: "프레임을 글자로 바꿔 영상으로 묶고 있어요.", makeStopped: "지난번 영상 작업은 도중에 멈췄어요. Claude Code를 확인해 주세요.", makeDone: f => `영상이 완성됐어요: ${f}`,
  redrawing: "다시 그리는 중", photoTip: "원본 사진과 나란히 보기 (2)", photoTag: "원본 사진", way: "카메라 경로", wayLead: "포인트를 끌어 경로를 바꾸세요. 높이는 포인트를 선택하면 나오는 파란 화살표로 조절해요.", wayHint: "경로의 포인트를 선택하세요. 왼쪽 아래에 그 순간의 카메라 뷰가 보여요.", wayPoint: (n, t) => `포인트 ${n}, ${t}`,
  wayZoom: "줌", wayAdd: "포인트 추가", wayDrop: "삭제", wayCalm: "초기화", ways: "경로 기록", wayFirst: "처음 경로", wayNow: "편집 중", waySaved: t => `${t} 저장`, wayOther: "현재 저장된 경로", wayInUse: "사용 중", wayUse: "이 경로 사용", wayGuest: n => `‘${n}’ 미리보기예요. 아직 바뀌지 않았어요.`, wayAim: "시선", wayPeek: "카메라 뷰", wayBig: "카메라 뷰를 ASCII로 크게 보기", wayMoved: n => n ? `포인트 ${n}개 변경` : "처음 경로로", wayNone: "카메라 경로를 다 읽지 못해서 여기서는 편집할 수 없어요.",
  wayPlay: "미리보기", wayBack: "편집으로 돌아가기",
  foundAsk: "AI 리뷰", chatHead: n => `요청 ${n}개`, wants: n => `적용할지 정할 수정이 ${n}개 있어요`, wantsSee: "보기", tabWants: n => `적용할지 정할 수정 ${n}개`, tabWork: "작업 중인 요청이 있어요", picking: "선택", pickEnd: "완료", fold: "접기", request: n => `요청 ${n}`, keysHead: "단축키", dismiss: "설명 닫기", foundWaits: "리뷰를 요청했어요.", foundQueue: "하던 일이 끝나면 리뷰를 시작해요.", foundDirty: "저장하지 않은 변경은 리뷰에 포함되지 않아요.",
  foundLead: "저장한 영상 전체를 AI가 보고 개선안을 제안해요. 시간을 누르면 그 구간을 재생해요.", foundOld: "장면이 바뀌기 전의 리뷰예요.", foundBusy: "저장한 장면을 리뷰하고 있어요.", foundHead: "제안", foundNew: "AI 리뷰가 도착했어요.",
  tipTry: "미리 적용", tipPlay: "재생", tipBack: "취소", tipOn: "미리 적용한 상태예요. 마음에 들면 저장하세요.", tipSaved: "저장됨", tipLocked: "지금 장면에서는 바꿀 수 없는 값이에요.", span: (a, b) => a === b ? `${a}초` : `${a}~${b}초`,
  axis: { X: "오른쪽에서 보기", "-X": "왼쪽에서 보기", Y: "뒤에서 보기", "-Y": "앞에서 보기", Z: "위에서 보기", "-Z": "아래에서 보기" }, gridShort: (c, r) => `가로 ${c}자, 세로 ${r}자.`, trail: "미리보기에는 잔상 효과가 빠져 있어요.",
  savedRender: "저장했어요. 재생하면 바로 볼 수 있고, 완성 영상에 반영하려면 [영상 만들기]를 누르세요.", differs: "코드와 렌더된 값이 달라 잠갔어요: ",
  "not-writable": "코드에서 안전하게 바꿀 수 없어 잠갔어요: ", "not-a-knob": "조절할 수 없는 값이에요: ", "not-in-passes": "이 렌더에는 없는 값이에요: ",
  "code-changed": "에이전트가 장면을 고치는 중이에요. 끝나면 다시 저장해 주세요.", "frame-gone": "이 순간은 다시 렌더하는 중이에요.",
  "no-passes": "시험 프레임이 아직 없어요.", "bad-photo": "사진을 열 수 없어요: ", manifest: "studio.json을 읽지 못해 이전 상태를 보여 주고 있어요: ",
  token: "스튜디오에 연결하지 못했어요. 이 창을 새로고침해 주세요.", offline: "스튜디오가 꺼져 있어요. 다시 켜면 이 창에서 이어서 쓸 수 있고, 바꾸던 값도 남아 있어요.", other: "문제가 생겼어요: ",
  time: "시간", sec: "초", divider: "비교 경계",
  keys: [["휠", "확대"], ["끌기", "이동"], ["1–4", "비교 전환"], [", .", "이전·다음 순간"], ["Space", "재생"], ["Ctrl Z", "실행 취소"], ["0", "영상·자유 시점"], ["Z", "ASCII·3D"], ["B", "영역 선택"], ["Ctrl S", "저장"]],
  lookKeys: [["끌기", "회전"], ["오른쪽 끌기", "이동"], ["휠", "확대"], ["Alt 끌기", "시선 돌리기"], ["W A S D", "걷기"], ["1–6", "앞·뒤·옆·위·아래"], ["F", "선택 확대, 없으면 전체"], ["0", "영상·자유 시점"], ["Z", "ASCII·3D"], ["B", "영역 선택"], ["Ctrl S", "저장"]],
};
const EN = {
  lead: "Your agent picked these values. Move them to preview, then save to keep them.",
  views: { now: "Off", photo: "Original", side: "Saved", wipe: "Overlay" }, view: "Compare", cams: { video: "Video", free: "Free view" }, camTip: { video: "What the video shows (0)", free: "Move the camera yourself (0)" }, modes: { ascii: "ASCII", solid: "3D" },
  now: "Current", saved: "Saved", photo: "Original photo",
  undoAll: "Reset all", undo: "Undo", redo: "Redo", undoOne: "Back to the saved value", save: "Save", saving: "Saving…", nothing: "No changes",
  count: n => `${n} unsaved ${n === 1 ? "change" : "changes"}`, fit: "Fit", zoomIn: "Zoom in", zoomOut: "Zoom out", real: "Show at actual size",
  restyle: "Make the video again", running: "Making the video. This takes a few minutes.", done: "New video ready. The previous one is in out/studio/history.", failed: "The video could not be made: ",
  savedNone: "Saved. The next full render will use it.", savedRestyle: "Saved. Make the video again to see it there.",
  reloaded: "Your agent loaded a new version of the scene.", dropped: "No longer here: ",
  "no-blender": "Blender was not found, so the scene cannot be opened.", "other-file": "Another file uses this value, so it cannot be changed here: ", "needs-full": "A trail needs the frames before it. It can be moved after a full render.",
  blender: "Blender stopped: ", slow: "Rebuilds the scene, which takes a few seconds.", building: "Rebuilding the scene in Blender…",
  zoomHint: "Wheel to zoom", tune: "Tune", around: "Free view", solid: "Solid", opening: "Opening the scene in Blender…", retry: "Try again", noGL: "This browser cannot draw 3D. Turn on hardware acceleration.",
 
  reelFirst: (a, b) => `Drawing the motion… ${a}/${b}`, reelPart: (a, b) => `Playing what is drawn while the rest follows… ${a}/${b}`, reelMore: (a, b) => `Playing, and getting smoother… ${a}/${b}`, reelAlike: "In 3D the two look the same. Differences in light and colour show as ASCII.",
  verLead: "Save a state you like under a name. Later you can open it and go on from there, or compare it with the scene as it is now.", verName: "Name (e.g. The calm one)", verSave: "Save this state", verFirst: "First version", verNo: n => `Version ${n}`, verHere: "Current",
  verNotes: s => `With request ${s}`, verOpen: "Open", verOpening: "Opening…", verOpenYes: "Discard and open", verCompare: "Compare", verCompareEnd: "Stop", verRename: "Rename", verKeep: "Save this point as a version", verFilm: "Download video", verDrawing: "drawing… the first time takes a little",
  verDirty: "Some values are not saved yet. Saving now includes them.", verSame: s => `The scene now: ${s}`, verSince: s => `Changed since “${s}”. Not saved as a version yet.`, verNever: "The scene is not saved as a version yet.", verLose: "Some values are not saved. Opening this discards them.",
  verSaved: s => `Saved: ${s}`, verOpened: s => `Opened: ${s}. The scene from before is still among the versions or the changes.`, verGone: s => `Deleted: ${s}`, verGoneFilm: s => `Deleted with its video: ${s}`,
  verAutos: "Changes", verAutoNote: "Recorded by itself each time you save or apply something. The last 20 are kept, so save as a version what should stay.", verWhy: { applied: s => `Request ${s} applied`, undone: s => `Request ${s} undone`, save: () => "Values saved", other: () => "Changed outside the studio" },
  "version-gone": "This version was deleted.", "last-stays": "One saved version has to stay.", "too-many-versions": "Up to 100 versions can be saved. Delete one you do not need.", "no-film": "This version has no video.",
  sides: { values: "Adjust", camera: "Camera", wishes: "Chat", versions: "Versions" }, mend: "Select area", mendHere: "Request change", memoHead: "Selection", memoLead: "The main objects inside the area. Click more in the picture or the scene list to add them.", memoEmpty: "This area is empty. Describe what to build here.", memoAsk: "How should it change? For example: make the presents bigger",
  send: "Send", sending: "Sending…", drop: "Cancel", withdraw: "Cancel request", deaf: "Your agent is not connected. Tell Claude Code “keep watching the studio” and it will pick this up.",
  hintNone: "Write what should change, such as “a bigger star” or “step back a little at 8 s”. For one part only, use [Select area] or click an object in the picture.", hintSent: "Sent. You can select the next part now.",
  status: { sent: "Queued", read: "Read", working: "Working", replied: "Needs a decision", answered: "Answered", applied: "Applied", declined: "Skipped", withdrawn: "Canceled", closed: "Read", undone: "Undone" }, again: "This touches the same place as a change you applied first. Your agent is fitting it on top.",
  split: "Resize the panel (drag, ← →, double-click to reset)", boxTip: "Select what should change with a box (B)", boxHint: "Drag over what should change. Esc to cancel", allTool: "Fit scene", allTip: "Show the whole scene", wallsTool: "X-ray walls", marksTool: "Empty areas",
  wallsOn: n => `Hid ${n} ${n === 1 ? "wall or ceiling" : "walls and ceilings"} in the way. The video still shows them.`, wallsNone: "No wall is in the way from here.", wallsOff: "Showing every wall.", marksOn: "Places where nothing was built are gray. The video does not show this.", marksOff: "Empty areas are hidden.",
  why: "Before your change: ", range: (a, b) => `Use a value from ${a} to ${b}. The nearest one was set.`, badNumber: "Type a number.", oldPic: "Earlier scene", filmOld: "Updating thumbnails",
  pending: "Continue your unsent request", remove: n => `Delete ${n}`, removeWarn: n => `${n} applied ${n === 1 ? "request" : "requests"}: only the record is deleted, the scene stays. You can no longer undo it separately.`, removeYes: "Delete", removed: n => `Deleted ${n} ${n === 1 ? "request" : "requests"}.`, removeUndo: "Undo", inCode: "Show code",
  keep: "Apply", decline: "Skip", okay: "OK", takeOut: "Undo apply", keepAll: n => `Apply ${n} selected`, keepNone: "Select what to apply", pickAll: "Select all", pickNone: "Select none", applying: "Merging and checking…", pickOne: n => `Select ${n}`, doneHead: n => `Finished requests (${n})`, steps: "Progress",
  given: "Add a reference picture", givenTip: "Send a picture as an example. You can also paste one, or drop it on the page.", givenAsk: "What should be taken from it? For example: use this typeface", givenOff: "Remove picture", givenLarge: "Show larger", givenMany: n => `Up to ${n} pictures can go with one message.`, "given-gone": "The picture is no longer here. Please add it again.",
  min: "m", talkAsk: "What should change?", unpick: "Clear", follow: n => `Following up on ${n}`, followOff: "New request",
  foundTag: "AI review", followReview: "Following up on the AI review",
  reloadPage: "The studio restarted in a new version. Reload this page.", restart: "The studio was updated. Stop the studio program and start it again, then reload this page.",
  loading: "loading", drawing1: "drawing", wasEarly: "when asked", removeOne: "Delete", judging: "Working on it…", badColor: "Enter a color with six digits, such as #ffcc00.", boxMiss: "Draw the box inside the picture of the video.",
  sentWith: (t, box, parts) => [`at ${t}`, box ? "selected area" : "", parts].filter(Boolean).join(", "), tipMoves: n => `Changes ${n} ${n === 1 ? "point" : "points"} of the current path.`,
  wasTag: "Before", isTag: "After", soFar: "So far", diffTag: "Changes", diffOn: "Highlight changes", diffOff: "Show image", walk: "View in 3D", compare: "Compare", closeReview: "Close comparison", trial: n => `You are looking at the draft of request ${n}. It is not applied yet.`, trialEnd: "Back to scene",
  outside: p => `Changed outside your selection: ${p}% of characters`, outsideNone: "Nothing changed outside your selection.", whole: p => `Changed in the picture: ${p}% of characters`, reviewing: "Drawing the changed scene…",
  kept: n => `Applied ${n} ${n === 1 ? "request" : "requests"}. Press [Make video] to see it in the finished video.`, overlaps: l => `Request ${l} overlaps with a change applied first. Your agent will fit it again.`, tookOut: "Only that request was undone.", declined: "Skipped. You can still apply it later in the chat.",
  "undo-overlaps": "Later changes touch the same code, so this one cannot be undone separately. Send a request asking to remove it.", "too-many-notes": "Up to 20 requests can be open. Check the answers you have first.", "note-gone": "That request is finished already.",
  share: (n, of) => n === of ? n.toLocaleString() : `${n.toLocaleString()} of ${of.toLocaleString()}`,
  focus: "Goes to the selected object (F)", walls: "Hide walls and ceilings in the way", marks: "Show places where nothing was built in gray",
  partsHead: "Scene", showAll: "Show all", hide: "Hide in view", unhide: "Show", closer: "Zoom to selection", where: n => `${n} ${n === "1" ? "object" : "objects"}`, line: (f, l) => `${f} line ${l}`,
  play: "Play", pause: "Pause", rough: "Rough preview", sharp: "Full quality", drawing: "Drawing the characters…", coming: "This is a 3D preview. The ASCII picture will follow in a moment", comingBox: "This is a 3D preview while the ASCII picture is drawn. You can select already", void: n => `(${n}% empty)`, without: "Not shown from this side: ", effects: { steam: "steam", pour: "pouring", lines: "wires" },
  make: "Make video", makeOn: "Making video", makeWait: "Video queued", makeShare: p => `Making video ${p}%`, makeGo: "Start", makeHead: (s, n) => `Full video (${s} s, ${n} frames)`, makeMin: m => `about ${m} min`, makeHour: (h, m) => `about ${h} h${m ? ` ${m} min` : ""}`,
  makeTime: t => `This takes ${t}, based on the last frames drawn. You can keep using the studio, but it may be slower.`, makeUnknown: "No time estimate yet. It usually takes between half an hour and a few hours.", makeQuick: "Only the look of the characters changed, so the scene is not drawn again. This takes a few minutes.",
  makeDirty: "Unsaved changes will not be in the video.", makeOpen: n => `${n} ${n === 1 ? "request" : "requests"} you have not applied will not be in the video.`, makeFresh: f => `There is a video of the scene as it is now: ${f}`, makeWaits: "Handed to your agent. It starts soon.", makeQueue: "Your agent starts it when the current work is done.", makeStop: "Cancel video", makeSure: "Stop and discard?", foundOff: "Cancel review", makeBusy: "Your agent is getting the video ready.",
  makeAt: (a, b) => `${a} of ${b} frames drawn.`, makeLeft: t => `Time left: ${t}.`, makeLast: "Turning the frames into characters and a video.", makeStopped: "The last video did not finish. Check Claude Code.", makeDone: f => `The video is ready: ${f}`,
  redrawing: "redrawing", photoTip: "Compare with the original photo (2)", photoTag: "Original photo", way: "Camera path", wayLead: "Drag a point to change the path. Select one and use its blue arrow for the height.", wayHint: "Select a point on the path. The camera view of that moment is at the bottom left.", wayPoint: (n, t) => `Point ${n}, ${t}`,
  wayZoom: "Zoom", wayAdd: "Add point", wayDrop: "Delete", wayCalm: "Reset", ways: "Path history", wayFirst: "Original path", wayNow: "Editing", waySaved: t => `Saved ${t}`, wayOther: "Path saved now", wayInUse: "in use", wayUse: "Use this path", wayGuest: n => `Showing “${n}”. Nothing is changed yet.`, wayAim: "Looks here", wayPeek: "Camera view", wayBig: "Enlarge the video picture in ASCII", wayMoved: n => n ? `${n} ${n === 1 ? "point" : "points"} changed` : "back to the original path", wayNone: "The camera path could not be read in time, so it cannot be changed here.",
  wayPlay: "Preview", wayBack: "Back to editing",
  foundAsk: "AI review", chatHead: n => `${n} ${n === 1 ? "request" : "requests"}`, wants: n => n === 1 ? "1 change waits for your decision" : `${n} changes wait for your decision`, wantsSee: "Show", tabWants: n => n === 1 ? "1 change to apply or skip" : `${n} changes to apply or skip`, tabWork: "Your agent is on a request", picking: "Select", pickEnd: "Done", fold: "Collapse", request: n => `Request ${n}`, keysHead: "Shortcuts", dismiss: "Close this note", foundWaits: "Review requested.", foundQueue: "The review starts when the current work is done.", foundDirty: "Unsaved changes will not be in the review.",
  foundLead: "AI reviews the whole saved video and suggests improvements. Click a time to play that part.", foundOld: "This review is about the scene before it changed.", foundBusy: "The AI is reviewing the scene you saved.", foundHead: "Suggestions", foundNew: "The AI review is ready.",
  tipTry: "Preview", tipPlay: "Play", tipBack: "Cancel", tipOn: "Previewing. Save it if you like it.", tipSaved: "Saved", tipLocked: "This value cannot be changed in the scene as it is.", span: (a, b) => a === b ? `${a} s` : `${a}–${b} s`,
  axis: { X: "From the right", "-X": "From the left", Y: "From behind", "-Y": "From the front", Z: "From above", "-Z": "From below" }, gridShort: (c, r) => `${c} by ${r} characters.`, trail: "The preview leaves out the motion trail.",
  savedRender: "Saved. Press play to preview it, or [Make video] for the finished video.", differs: "Locked, the code and the render disagree: ",
  "not-writable": "Locked, it cannot be changed safely in the code: ", "not-a-knob": "Not an adjustable value: ", "not-in-passes": "Not part of this render: ",
  "code-changed": "Your agent is editing the scene. Save again when it is done.", "frame-gone": "This moment is being rendered again.",
  "no-passes": "There are no test frames yet.", "bad-photo": "The photo cannot be opened: ", manifest: "studio.json could not be read, showing the previous state: ",
  token: "Could not connect to the studio. Reload this window.", offline: "The studio is not running. Start it again and carry on in this window; your values are still here.", other: "Something went wrong: ",
  time: "Time", sec: " s", divider: "Comparison edge",
  keys: [["Wheel", "zoom"], ["Drag", "move"], ["1–4", "compare"], [", .", "previous / next moment"], ["Space", "play"], ["Ctrl Z", "undo"], ["0", "switch Video / Free view"], ["Z", "switch ASCII / 3D"], ["B", "select area"], ["Ctrl S", "save"]],
  lookKeys: [["Drag", "orbit"], ["Right drag", "move"], ["Wheel", "zoom"], ["Alt drag", "turn"], ["W A S D", "walk"], ["1–6", "sides"], ["F", "zoom to selection"], ["0", "switch Video / Free view"], ["Z", "switch ASCII / 3D"], ["B", "select area"], ["Ctrl S", "save"]],
};
const T = ko ? KO : EN;      // the studio's own words. What the agent writes is in the language the user writes in
const letter = e => /^[ -~]+$/.test(e.key) && e.key !== "Process" || !/^Key[A-Z]$/.test(e.code) ? e.key.toLowerCase() : e.code[3].toLowerCase();   // the same keys while typing Korean
const BACK = $("undo").innerHTML, RAMP = ".,:;-~=+i*tcoezXdq0#%&8W@", FILM = 12;

const version = document.querySelector('meta[name="studio-version"]').content;
let state = null, values = {}, frame = null, saving = false, view = "now", versus = null;      // versus: the version that stands in the place of the saved picture
let shown = 0, asked = 0, busy = false, again = false, jobSeen = "idle", notes = {};
let past = [], future = [], mark = "{}";                       // undo history; `mark` is the last settled set of values
let zoom = 0, panX = 0, panY = 0, cut = .5;                     // zoom 0 = fit
let url = {}, filmRun = 0;                                     // object urls by picture: now, saved, photo

/* ---- talking to the server ---- */

const say = e => !e.code ? T.offline : T[e.code] ? T[e.code] + (T[e.code].endsWith(": ") ? e.detail : "") : T.other + (e.detail || e.code);

/* one line for whatever needs attention; each source clears only its own message */
function note(source, text) {
  notes[source] = text;
  const all = [...new Set(Object.values(notes).filter(Boolean))];
  $("notice").hidden = !all.length;
  $("notice").textContent = all.join(" ");
}

/* what is going on right now, apart from what went wrong */
const works = { film: "" };                                    // the later one is shown
function work(source, text) { works[source] = text; const t = Object.values(works).filter(Boolean).at(-1); $("work").hidden = !t; $("work").textContent = t || ""; }
let hinting = 0;
function hint(text, ms = 0) { clearTimeout(hinting); $("hint").textContent = text; $("hint").hidden = !text; if (ms) hinting = setTimeout(() => hint(""), ms); }

/* how a tab works: until the user closes the note. What is going on (`always`) stands there anyway */
const closed = new Set(JSON.parse(localStorage.getItem("studio-tips") || "[]"));
function tip(id, text, always) {
  const e = $(id), key = !!always + text; e.hidden = !always && closed.has(id); if (e.dataset.key === key) return; e.dataset.key = key; e.replaceChildren(make("span", "", text)); if (always) return;
  const x = make("button", "icon"); x.type = "button"; x.innerHTML = $("aimoff").innerHTML; x.title = T.dismiss; x.setAttribute("aria-label", T.dismiss); x.addEventListener("click", () => { closed.add(id); localStorage.setItem("studio-tips", JSON.stringify([...closed])); e.hidden = true; }); e.append(x);
}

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
const rows = () => {                                             // the hand stays on the control it was on
  const all = () => [...$("knobs").querySelectorAll("input, button")], i = all().indexOf(document.activeElement);
  $("knobs").replaceChildren(...state.knobs.map(knob)); buttons(); if (i >= 0) all()[i]?.focus({ preventScroll: true, focusVisible: false });
};

function buttons() {
  const diff = open().filter(k => !same(k)), path = bent(), n = diff.length + path;
  $("undo").disabled = !past.length; $("redo").disabled = !future.length; $("undo").hidden = $("redo").hidden = !past.length && !future.length; bar();
  $("diff").hidden = !n;
  $("count").textContent = T.count(n);
  $("list").replaceChildren(...diff.flatMap(k => [make("dt", "", k.label), told(k, "old", k.value), told(k, "now", values[k.id])]), ...(path ? [make("dt", "", T.way), make("dd"), make("dd", "now", T.wayMoved(way.differ(values["@camera"], state.camera)))] : []));
  memo.sides(n); found.show(); vers.show(); way.panel();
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
  if (name === "now" && blob) createImageBitmap(blob).then(b => { $("glow").getContext("2d").drawImage(b, 0, 0, 24, 15); b.close(); }).catch(() => {});      // its light, for the glass to show
  return Promise.all([...document.querySelectorAll(`img[data-pic=${name}]`)].map(i => {
    if (!blob) { i.removeAttribute("src"); return null; }
    if (reel.on) return null;                                    // the motion stands there; reel.end puts this one back
    i.src = url[name];
    return i.decode().catch(() => {});
  })).then(layout);
}

/* one request at a time: while one is drawing, only the newest wish is remembered */
let sharpen = false, later = 0;
let pictured = {};                                              // what the picture on the screen shows: coming back to it needs no new one
const wanted = () => JSON.stringify([changed(), frame, state.revision, look.saves]);
async function draw() {
  if (look.on) return; if (reel.on) { reel.end(); return reel.sync(); }
  if (!busy && !sharpen && url.now && pictured.key === wanted() && pictured.fine) { late("now"); $("panes").classList.remove("tell", "stale"); return; }
  if (busy) { again = true; return; }
  busy = true;
  const slow = setTimeout(() => work("build", T.building), 900);     // until the newest wish is on the screen
  do {
    again = false;
    const mine = ++asked, fine = sharpen, key = wanted(), at = frame;
    sharpen = false;
    try {
      const blob = await api("/api/preview", { values: changed(), frame, fine });
      if (blob && mine > shown) {
        shown = mine; await put("now", blob); $("panes").classList.remove("stale"); note("draw", ""); clearTimeout(later); rough(blob.info.live && !blob.info.fine);
        const more = blob.info.live ? !blob.info.fine : !fine && state.full && state.folder === "passes";      // rough first; sharp, or with its trail, once the hand rests
        pictured = { key, fine: !more, frame: at };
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

const called = name => name === "saved" && versus && vers.get(versus) ? vers.name(vers.get(versus)) : T[name];
function late(name, why) { if (name === "now") $("panes").classList.toggle("tell", !!why);                                      // the picture still shows another moment: say so
  for (const p of document.querySelectorAll(`img[data-pic=${name}]`)) p.classList.toggle("late", !!why); for (const t of document.querySelectorAll(`[data-of=${name}]`)) t.textContent = called(name) + (why ? ` (${why})` : ""); layout();
}
function rough(on) { $("panes").classList.toggle("tell", on); for (const p of document.querySelectorAll("img[data-pic=now]")) p.classList.remove("late"); for (const t of document.querySelectorAll("[data-of=now]")) t.textContent = T.now + (on ? ` (${T.rough})` : ""); layout(); }

let savedFor = null;
async function reference() {                                    // the picture to compare with, only when a view shows it
  try {
    if (view === "photo" && !url.photo) await put("photo", await api("/api/still", { kind: "photo" }));
    const want = frame, of = versus, key = `${of || ""}|${want}`;
    if ((view === "side" || view === "wipe") && savedFor !== key) {
      late("saved", of ? T.verDrawing : T.loading);
      const blob = of ? await api("/api/version-picture", { id: of, frame: want }) : await api("/api/still", { kind: "saved", frame: want });
      if (want === frame && of === versus) { savedFor = key; await put("saved", blob); late("saved"); }
    }
    note("ref", "");
  } catch (e) { if (e.code === "interrupted") return void setTimeout(reference, 400); note("ref", e.code ? say(e) : ""); }
}

function compare(next) { if (versus && next !== "wipe") { versus = savedFor = null; put("saved", null); vers.show(); } memo.close(); hint(""); if (look.on) tab(false); viewAs(next); }
function viewAs(next) {
  if (reel.on) reel.end();
  view = next;
  for (const b of $("views").children) { const on = b.dataset.view === view; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; if (b.dataset.view === "side") b.textContent = versus ? T.sides.versions : T.views.side; }
  const pane = (...pics) => {
    const p = make("div", "pane");
    for (const name of pics) {
      const i = make("img", name === "now" ? "live" : ""); i.dataset.pic = name; i.alt = called(name); i.draggable = false;
      if (url[name]) i.src = url[name];
      p.append(i);
    }
    for (const name of pics) { const t = make("span", "tag" + (name === "now" ? " new" : ""), called(name)); t.dataset.of = name; p.append(t); }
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
  $("panes").replaceChildren(...panes); $("panes").classList.toggle("one", view === "now"); document.body.classList.toggle("comparing", view !== "now"); bar();
  layout(); reference(); reel.sync();
}

/* every pane shows the same part of the picture; the photo fills the same room. Two pictures stand close together. */
const EDGE = 12, DOCK = 12, PHOTO = 168;                       // room for the frame round a picture; the small photo stands beside it when that fits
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
  $("real").textContent = Math.round(s * 100) + "%"; $("port").classList.toggle("zoomed", zoom > 0);
  $("time").classList.toggle("tight", ($("port").clientWidth - W * fitScale()) / 2 < PHOTO + 36 || innerWidth <= 820);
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
const total = () => { const n = reel.asked(); return Math.max(state.frames, n && memo.info[memo.key(n)]?.frames || 0); };      // a request can make the video longer: before and after play to its end
function clock(f) {
  $("scrub").max = total();
  way.panel(); $("scrub").value = f; $("scrub").style.setProperty("--p", 100 * (f - 1) / Math.max(1, total() - 1) + "%"); $("clock").textContent = seconds(f);
  $("scrub").setAttribute("aria-valuetext", seconds(f));
  const all = [...$("film").children], near = all.reduce((a, b) => Math.abs(b.dataset.f - f) < Math.abs(a.dataset.f - f) ? b : a, all[0]);
  for (const b of all) { b.setAttribute("aria-checked", b === near); b.tabIndex = b === near ? 0 : -1; }
}
function go(f) {
  if (reel.on) return reel.seek(f); if (total() > state.frames && !look.on) return reel.still(f); memo.close();
  if (look.on) { play(false); return void lookAt(f); }
  const was = frame; moment(f); if (was !== frame) { late("now", T.drawing1); draw(); reference(); } }
const hop = d => { if (reel.on) return reel.seek(Math.min(total(), Math.max(1, reel.at + d))); const m = state.moments, f = m[m.indexOf(frame) + d]; if (f) go(f); };

const few = () => !state.live && state.moments.length <= FILM;   // every moment has its small picture: no slider needed
const filmed = new Map();                                       // frame -> { src, key }: `key` tells which scene the picture shows
async function film() {
  const m = state.moments, n = Math.min(few() ? m.length : state.size[0] > state.size[1] ? 7 : FILM, m.length), run = ++filmRun, redo = state.stale && state.live, key = JSON.stringify([redo, state.revision, look.saves]);
  const pick = [...new Set(Array.from({ length: n }, (_, i) => m[Math.round(i * (m.length - 1) / Math.max(1, n - 1))]))];
  if (pick.join() !== [...$("film").children].map(b => b.dataset.f).join()) $("film").replaceChildren(...pick.map(f => {
    const b = make("button"), i = make("img"); i.alt = ""; i.style.aspectRatio = state.size.join("/");
    b.type = "button"; b.dataset.f = f; b.setAttribute("role", "radio"); b.setAttribute("aria-label", seconds(f)); b.append(i);
    b.addEventListener("click", () => go(f));
    return b;
  }));
  const all = [...$("film").children], put = (b, blob, k) => { const f = +b.dataset.f, old = filmed.get(f), src = URL.createObjectURL(blob); filmed.set(f, { src, key: k }); b.firstChild.src = src; if (old) URL.revokeObjectURL(old.src); mark(); };
  const mark = () => { const left = all.filter(b => filmed.get(+b.dataset.f)?.key !== key); for (const b of all) { const old = redo && left.includes(b); b.classList.toggle("old", old); b.title = seconds(+b.dataset.f) + (old ? ` (${T.oldPic})` : ""); } if (!left.length) work("film", ""); };
  for (const b of all) { const have = filmed.get(+b.dataset.f); if (have) b.firstChild.src = have.src; }
  mark();
  const get = async (b, kind) => { try { return await api("/api/still", { kind, frame: +b.dataset.f }); } catch (e) { return null; /* the moment itself says why when it is opened */ } };
  for (const b of all) if (!filmed.has(+b.dataset.f) || !redo && filmed.get(+b.dataset.f).key !== key) { const blob = await get(b, "thumb"); if (run !== filmRun) return; if (blob) put(b, blob, redo ? "old" : key); }
  work("film", ""); if (!redo) return;
  for (const b of all) {                                         // one at a time, and only while nobody waits for Blender
    while (!memo.quiet() || memo.next()) { await new Promise(r => setTimeout(r, 300)); if (run !== filmRun) return; }
    if (filmed.get(+b.dataset.f)?.key === key) continue;
    work("film", T.filmOld); const blob = await get(b, "fresh"); if (run !== filmRun) return; if (blob) put(b, blob, key);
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
  $("title").textContent = $("projname").textContent = state.title; $("file").textContent = state.file;
  facts();
  rows();
  Object.assign($("scrub"), { min: 1, max: state.frames });
  $("track").hidden = few(); $("time").classList.toggle("few", few()); $("play").hidden = !state.live; $("cams").hidden = !state.live;
  const names = Object.keys(T.views).filter(v => v !== "photo" || state.photo);
  $("views").replaceChildren(...names.map(v => { const b = make("button", "", T.views[v]); b.type = "button"; b.dataset.view = v; b.setAttribute("role", "radio"); b.addEventListener("click", () => compare(v)); return b; }));
  const at = frame ?? state.moments[Math.floor(state.moments.length * .7)];
  savedFor = null; if (!state.photo || !before || before.photo !== state.photo) { put("photo", null); $("photo").hidden = true; }
  film(); look.on ? clock(look.when) : moment(at);
  $("boxtool").hidden = !state.live;
  if (look.on) { look.sceneKey = null; look.when = Math.min(look.when, state.frames); fetchSpace().then(() => ascii(0)); }
  if (look.on && !state.live) tab(false);
  if (first) memo.show(); else memo.list(); $("panes").classList.toggle("live", state.live);
  if (first && state.stale) { api("/api/still", { kind: "thumb", frame }).then(b => { if (b && !shown) { put("now", b); $("panes").classList.add("stale"); for (const t of document.querySelectorAll("[data-of=now]")) t.textContent = `${T.now} (${T.oldPic})`; $("panes").classList.add("tell"); layout(); } }).catch(() => {}); }
  viewAs(!first && names.includes(view) ? view : "now");
  if (state.photo && !url.photo) api("/api/still", { kind: "photo" }).then(b => put("photo", b)).then(() => { $("photo").hidden = false; layout(); }).catch(() => {});
  if (!first && before.revision !== state.revision && before.revision.split("/")[0] === state.revision.split("/")[0]) $("after").textContent = T.reloaded;
  if (lost.length) $("after").textContent += " " + T.dropped + lost.join(", ");
  draw();
}

function facts() { $("facts").textContent = T.gridShort(...state.grid) + " " + (state.stale || look.on || state.folder === "passes" && state.full ? "" : T.trail); }
function keys() { $("keylist").replaceChildren(...(look.on ? T.lookKeys : T.keys).flatMap(([k, what]) => { const d = make("dt"); d.append(make("kbd", "", k)); return [d, make("dd", "", what)]; })); }

function job(j) {
  if (j.state === "running") $("after").textContent = T.running;
  else if (jobSeen === "running") { $("after").textContent = j.state === "done" ? T.done : T.failed + j.detail; if (j.state === "done") $("restyle").hidden = true; }
  $("restyle").disabled = j.state === "running";
  jobSeen = j.state;
}

const kept = s => JSON.stringify([s.camera, s.knobs.map(k => [k.id, k.value])]);
let opened = !project;                                          // in a folder of projects this one has to be made the open one first
async function openIt() {
  if (!state) work("open", SAY.opening);
  if (project && !state && (await api("/api/first", { project }).catch(() => null))?.going) return location.reload();      // its studio.json is gone again: the page of the first version
  try { await api("/api/open", { project }); opened = true; shelf.away(null); } catch (e) { if (!e.code || e.code === "token") throw e; shelf.away(e); }
  work("open", "");
}
async function poll() {
  try {
    if (!opened) { await openIt(); if (!opened) return setTimeout(poll, 3000); }
    const saves = look.saves, s = await api("/api/state");
    note("net", "");
    note("manifest", s.error ? T.manifest + s.error : "");
    note("version", !s.version || s.updated ? T.restart : s.version !== version ? T.reloadPage : "");
    if (!saving && saves === look.saves) {
      if (!state || s.revision !== state.revision || kept(s) !== kept(state)) load(s);      // also when another window, or this one just before it was reloaded, saved
      job(s.job); if (s.job.state !== "running") $("restyle").hidden = !s.restyle; state.room = s.room; state.restyle = s.restyle; found.told(s.review); const was = talk.behind; talk.behind = trace.behind(s.behind); if (was !== talk.behind) talk.draw(); memo.told(s.notes, s.listening); vers.told(s.versions); video.told(s.film); ending.told(s.done); record.box(s.first);
    }
  } catch (e) {
    if (e.code === "not-open") opened = false;                   // the studio was restarted
    else if (e.code === "other-project") return shelf.away(e);      // until the user wants it back here
    else note("net", say(e));
  }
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
panes.addEventListener("wheel", e => { if (document.documentElement.scrollHeight > innerHeight + 1 && state && scale() <= fitScale() * 1.001 && (e.deltaY > 0 || scrollY > 0)) return;      // a narrow window: the page scrolls
  e.preventDefault(); if (state) zoomTo(scale() * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .0025), e.clientX, e.clientY); }, { passive: false });
let press = null;
panes.addEventListener("pointerdown", e => { if (e.button || e.target.closest(".wipe")) return; press = { on: e.target.closest(".pane")?.querySelector(".live"), far: 0 }; panes.setPointerCapture(e.pointerId); panes.classList.add("held"); });
panes.addEventListener("pointermove", e => { if (panes.classList.contains("held") && state) { press.far += Math.abs(e.movementX) + Math.abs(e.movementY); if (press.far < 5) return; panX += e.movementX; panY += e.movementY; layout(); } });
panes.addEventListener("pointerup", e => {                       // a click, not a drag: the object there
  const r = press?.far < 5 && press.on?.getBoundingClientRect(), x = r && (e.clientX - r.left) / r.width, y = r && (e.clientY - r.top) / r.height; press = null;
  if (r && url.now && x >= 0 && x <= 1 && y >= 0 && y <= 1) point(x, y);
});
panes.addEventListener("lostpointercapture", () => panes.classList.remove("held"));
new ResizeObserver(layout).observe($("port"));

for (const id of ["cams", "views", "modes", "film", "sides"]) $(id).addEventListener("keydown", e => {      // arrow keys inside a radio group
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], next = d && document.activeElement[d > 0 ? "nextElementSibling" : "previousElementSibling"];
  if (next) { e.preventDefault(); next.click(); next.focus(); }
});
addEventListener("keydown", e => {
  if (!state || !$("away").hidden) return;
  const key = letter(e), typing = e.target.classList.contains("num") || e.target.tagName === "TEXTAREA";
  if (e.ctrlKey || e.metaKey) {
    if (key === "s") { e.preventDefault(); if (typing) e.target.blur(); save(); }
    else if (!typing && (key === "y" || (key === "z" && e.shiftKey))) { e.preventDefault(); step(future, past); }
    else if (!typing && key === "z") { e.preventDefault(); step(past, future); }
    return;
  }
  if (typing || e.altKey) return;
  if (key === "?") { e.preventDefault(); return help(); } if (key === "escape" && !$("keys").hidden) { e.preventDefault(); return help(false); }
  if (key === "escape" && !$("maker").hidden) { e.preventDefault(); return video.open(false); } if (key === "escape" && memo.picking) { e.preventDefault(); return memo.pickMode(false); }
  if (look.on) { if (e.target.type !== "range" || !key.startsWith("arrow")) { if (look.key(e)) e.preventDefault(); } return; }
  if (key === "escape") { if (memo.open !== null) { memo.close(); e.preventDefault(); } return; }
  if (key === "z" || key === "0" || key === "b" || key === "p" || key === " " && !e.target.closest("button, input, summary")) { e.preventDefault(); return shortcut(key); }
  if (key === ",") hop(-1); else if (key === ".") hop(1); else if (key === "f") zoomTo(0);
  else if ("1234".includes(key)) $("views").children[key - 1]?.click();
});
addEventListener("beforeunload", e => { if (!ending.leaving && (dirty() && !saving || memo.busy === "send" || $("memotext").value.trim())) e.preventDefault(); });

helpBox(T.keysHead);
tip("lead", T.lead);
for (const [id, t] of [["reset", T.undoAll], ["restyle", T.restyle], ["fit", T.fit]]) $(id).textContent = t;
for (const [id, t] of [["undo", T.undo], ["redo", T.redo], ["in", T.zoomIn], ["out", T.zoomOut]]) { $(id).title = t; $(id).setAttribute("aria-label", t); }
$("photo").title = T.photoTip; $("phototag").textContent = T.photoTag; $("photo").addEventListener("click", () => compare("photo"));
$("real").title = T.real; $("scrub").setAttribute("aria-label", T.time); $("film").setAttribute("aria-label", T.time); $("views").setAttribute("aria-label", T.view);
$("awayhere").addEventListener("click", () => { opened = false; poll(); });
addEventListener("DOMContentLoaded", () => { keys(); poll(); shelf.drops(null, given.add); });
