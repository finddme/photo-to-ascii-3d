"use strict";
/* what the home page and the page of a project have in common */
const ko = localStorage.getItem("studio-lang") === "ko";
document.documentElement.lang = ko ? "ko" : "en";
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const project = decodeURIComponent(location.pathname.match(/^\/p\/([^/]+)/)?.[1] || "");      // empty: the studio was opened with one project only

/* ---- talking to the server ---- */

let token = document.querySelector('meta[name="studio-token"]').content;
const KEEP = ["/api/save", "/api/note", "/api/more", "/api/verdict", "/api/restyle", "/api/film", "/api/done", "/api/tidy", "/api/answer", "/api/wish", "/api/versions"];      // these change something: they go through even when the page is reloaded right after
async function api(path, body, retry = true) {
  const keep = KEEP.includes(path);
  return ask(path, body, retry, keep);
}
async function ask(path, body, retry, keep) {
  const headers = { "X-Studio-Token": token }; if (project) headers["X-Studio-Project"] = encodeURIComponent(project);
  const file = body instanceof Blob; if (file) headers["X-Studio-Name"] = encodeURIComponent(body.name || "");
  const text = file ? body : body && JSON.stringify(body), r = await fetch(path, { method: body ? "POST" : "GET", headers, body: text, keepalive: keep && text.length < 20000 });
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

/* ---- the box under [?] ---- */

function help(on = $("keys").hidden) { $("keys").hidden = !on; $("help").setAttribute("aria-expanded", on); }
function helpBox(name) {
  $("help").title = name; $("help").setAttribute("aria-label", name); $("keyshead").textContent = name; $("help").addEventListener("click", () => help());
  $("langhead").textContent = ko ? "언어" : "Language";
  for (const [v, text] of [["en", "English"], ["ko", "한국어"]]) {
    const b = make("button", "", text); b.type = "button"; b.lang = v; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", v === document.documentElement.lang);
    b.addEventListener("click", () => { if (v !== document.documentElement.lang) { localStorage.setItem("studio-lang", v); location.reload(); } }); $("lang").append(b);
  }
  addEventListener("pointerdown", e => { if (!e.target.closest("#keys, #help")) help(false); }, true);
}
