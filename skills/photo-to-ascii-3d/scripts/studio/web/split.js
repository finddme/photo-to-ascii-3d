"use strict";
/* The edge between the picture and the panel: drag it, or use the arrow keys. The width stays for the next visit;
   the limits stand in style.css, so a smaller window never squeezes the picture away. */

(() => {
  const e = $("split"), root = document.documentElement.style, side = document.querySelector("aside"), KEY = "studio-side"; let held = null;
  const told = () => { e.setAttribute("aria-valuenow", Math.round(side.offsetWidth)); e.setAttribute("aria-valuemin", 280); e.setAttribute("aria-valuemax", Math.max(280, innerWidth - 620)); };
  const set = w => { root.setProperty("--side", w + "px"); told(); }, keep = () => localStorage.setItem(KEY, Math.round(side.offsetWidth));
  const was = Number(localStorage.getItem(KEY)); if (was >= 280) set(was);
  e.title = T.split; e.setAttribute("aria-label", T.split);
  e.addEventListener("pointerdown", p => { if (p.button) return; p.preventDefault(); held = { x: p.clientX, w: side.offsetWidth }; e.setPointerCapture(p.pointerId); e.classList.add("held"); });
  e.addEventListener("pointermove", p => { if (held) { held.far = true; set(held.w + held.x - p.clientX); } });
  e.addEventListener("lostpointercapture", () => { if (held?.far) keep(); held = null; e.classList.remove("held"); });
  e.addEventListener("dblclick", () => { root.removeProperty("--side"); localStorage.removeItem(KEY); told(); });
  e.addEventListener("keydown", k => { const d = { ArrowLeft: 24, ArrowRight: -24 }[k.key]; if (!d) return; k.preventDefault(); k.stopPropagation(); set(side.offsetWidth + d); keep(); });
  addEventListener("resize", told); told();
})();
