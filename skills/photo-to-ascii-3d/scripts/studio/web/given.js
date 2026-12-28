"use strict";
/* pictures that go with a message, as an example of what is meant: chosen, pasted or dropped on the page (given.py) */
const given = {
  MOST: 4, list: [],                                             // { url, id }: no id while it is on its way to the studio

  busy: () => given.list.some(p => !p.id),
  set(list) { given.list = list; given.show(); },
  async add(files) {
    if ($("memo").hidden || memo.busy) return; if (memo.at !== "wishes") memo.side("wishes"); note("memo", ""); const room = given.MOST - given.list.length, fresh = files.slice(0, room).map(f => ({ file: f, url: URL.createObjectURL(f) }));
    if (files.length > room) note("memo", T.givenMany(given.MOST));
    given.set([...given.list, ...fresh]); $("memotext").focus();
    await Promise.all(fresh.map(async p => {
      try { if (p.file.size > 40 * 1024 * 1024) throw { code: "photo-large" }; p.id = (await api("/api/given", p.file)).given; }
      catch (e) { given.list = given.list.filter(x => x !== p); URL.revokeObjectURL(p.url); note("memo", e.code === "photo-small" ? SAY["photo-bad"] : SAY[e.code] || (e.code ? say(e) : SAY.unsent)); }
      given.show();
    }));
  },
  pick() {
    const f = given.input = make("input"); f.type = "file"; f.accept = "image/jpeg,image/png,image/webp"; f.multiple = true;
    f.addEventListener("change", () => f.files.length && given.add([...f.files])); f.click();
  },
  show() {                                                      // above the text, before it is sent
    $("given").hidden = !given.list.length; $("givenadd").disabled = given.list.length >= given.MOST;
    $("given").replaceChildren(...given.list.map(p => {
      const li = make("li", p.id ? "" : "coming"), off = make("button", "icon"); off.type = "button"; off.innerHTML = icon("M6 6l8 8M14 6l-8 8"); off.title = T.givenOff; off.setAttribute("aria-label", T.givenOff);
      off.addEventListener("click", () => { given.set(given.list.filter(x => x !== p)); $("memotext").focus(); }); li.append(given.small(p.url), off); return li;
    }));
    memo.show();
  },
  small(url) {                                                  // url: or a promise of one
    const b = make("button", "thumb"), i = make("img"); b.type = "button"; b.title = T.givenLarge; b.setAttribute("aria-label", T.givenLarge); i.alt = "";
    Promise.resolve(url).then(u => { if (u) i.src = u; }); b.append(i); b.addEventListener("click", () => { if (!i.src) return; $("large").firstElementChild.src = i.src; $("large").showModal(); }); return b;
  },
  shown(urls) { const d = make("div", "given"); d.append(...urls.map(given.small)); return d; },
};
$("givenadd").innerHTML = icon("M16.500 10.500V15A1.500 1.500 0 0 1 15 16.500H5A1.500 1.500 0 0 1 3.500 15V6A1.500 1.500 0 0 1 5 4.500h5M4 14l3.500-3.500 2.500 2.500 1.500-1.500 4 4M15 3v5M12.500 5.500h5");
$("givenadd").title = T.givenTip; $("givenadd").setAttribute("aria-label", T.given); $("givenadd").addEventListener("click", () => given.pick());
$("large").addEventListener("click", () => $("large").close()); $("large").setAttribute("aria-label", T.givenLarge); $("large").addEventListener("keydown", e => e.stopPropagation());
$("memotext").addEventListener("paste", e => { const all = [...e.clipboardData.files].filter(f => f.type.startsWith("image/")); if (all.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); given.add(all); } });
