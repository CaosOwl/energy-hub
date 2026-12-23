/* Videos tab for Energy Hub. Vanilla JS, no dependencies.
 * Data: data/videos.json. Each video has either a "file" (an MP4 in videos/, played here)
 * or a "url" (a video elsewhere, opened in a new tab). Chapters jump straight to that moment.
 * The player only loads when you press play, so the tab costs almost no data until then.
 * Where you stopped and which videos you finished are kept on this device (localStorage "eh.vid.*"). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => (window.EH ? window.EH.esc(s) : String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const store = {
    get(k, f) { try { const v = localStorage.getItem("eh.vid." + k); return v == null ? f : JSON.parse(v); } catch { return f; } },
    set(k, v) { try { localStorage.setItem("eh.vid." + k, JSON.stringify(v)); } catch {} },
  };
  const LABEL = { nuclear: "Nuclear", markets: "Markets", transition: "Transition", tech: "Tech", modelling: "Modelling", general: "General" };
  const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';

  let D = { videos: [] };
  let topic = store.get("topic", "all");
  const pos = store.get("pos", {});        // id -> seconds
  const done = new Set(store.get("done", []));

  const clock = (s) => {
    s = Math.max(0, Math.round(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  };
  const niceDate = (d) => { try { return new Date(d + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch { return d || ""; } };

  async function load() {
    try {
      const r = await fetch("data/videos.json", { cache: "no-cache" });
      if (r.ok) D = await r.json();
    } catch {}
  }

  function renderChips() {
    const counts = {};
    D.videos.forEach((v) => (counts[v.topic] = (counts[v.topic] || 0) + 1));
    const ids = Object.keys(counts);
    if (topic !== "all" && !counts[topic]) topic = "all";
    $("#vid-topics").innerHTML = [["all", "All", D.videos.length], ...ids.map((t) => [t, LABEL[t] || t, counts[t]])]
      .map(([id, l, n]) => `<button class="chip ${id === "all" ? "" : "c-" + esc(id)} ${id === topic ? "on" : ""}" data-vtopic="${esc(id)}">${id === "all" ? "" : '<span class="dot"></span>'}${esc(l)} <span class="n">${n}</span></button>`)
      .join("");
    $$("[data-vtopic]").forEach((b) => (b.onclick = () => { topic = b.dataset.vtopic; store.set("topic", topic); render(); }));
  }

  function card(v) {
    const local = !!v.file;
    const p = pos[v.id] || 0;
    const pct = local && v.duration && p > 5 && !done.has(v.id) ? Math.min(100, (100 * p) / v.duration) : 0;
    const status = done.has(v.id) ? '<span class="vid-done">Watched</span>' : pct ? `<span class="vid-resume">Resume at ${clock(p)}</span>` : "";
    const chapters = (v.chapters || []).length
      ? `<details class="vid-chapters"><summary>${v.chapters.length} chapters</summary><ol class="vid-ch">${v.chapters
          .map((c) => `<li><button data-vid="${esc(v.id)}" data-t="${c.t}"><span class="t">${clock(c.t)}</span><span>${esc(c.title)}</span></button></li>`)
          .join("")}</ol></details>`
      : "";
    const media = local
      ? `<div class="vid-player" id="vp-${esc(v.id)}">
           ${v.poster ? `<img src="${esc(v.poster)}" alt="" loading="lazy">` : ""}
           <button class="vid-play" data-vid="${esc(v.id)}" aria-label="Play ${esc(v.title)}"><span>${ICON_PLAY}</span></button>
           ${v.duration ? `<span class="vid-dur">${clock(v.duration)}</span>` : ""}
           ${pct ? `<span class="vid-bar" style="width:${pct.toFixed(1)}%"></span>` : ""}
         </div>`
      : `<a class="vid-player vid-ext" href="${esc(v.url)}" target="_blank" rel="noopener">
           ${v.poster ? `<img src="${esc(v.poster)}" alt="" loading="lazy">` : ""}
           <span class="vid-play"><span>${ICON_PLAY}</span></span>
           ${v.duration ? `<span class="vid-dur">${clock(v.duration)}</span>` : ""}
         </a>`;
    return `<li class="card vid c-${esc(v.topic || "general")}">
      ${media}
      <div class="vid-body">
        <div class="meta"><span class="tag"><span class="dot"></span>${esc(LABEL[v.topic] || v.topic || "")}</span>${v.date ? `<span>${esc(niceDate(v.date))}</span>` : ""}${v.source ? `<span>${esc(v.source)}</span>` : ""}${status}</div>
        <h3>${esc(v.title)}</h3>
        ${v.summary ? `<p>${window.EH && window.EH.highlight ? window.EH.highlight(esc(v.summary)) : esc(v.summary)}</p>` : ""}
        ${chapters}
        <div class="card-actions">${local ? `<a href="${esc(v.file)}" download>Download</a>` : `<a href="${esc(v.url)}" target="_blank" rel="noopener">Watch on ${esc(v.source || "the web")}</a>`}${v.made ? `<span class="muted small">${esc(v.made)}</span>` : ""}</div>
      </div>
    </li>`;
  }

  function render() {
    renderChips();
    $("#vid-about").textContent = D.about || "";
    const list = D.videos.filter((v) => topic === "all" || v.topic === topic)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    $("#vid-list").innerHTML = list.length ? list.map(card).join("") : '<li class="note">No videos yet.</li>';
  }

  // Swap the poster for a real player, then optionally jump to a time.
  function play(id, t) {
    const v = D.videos.find((x) => x.id === id);
    const box = document.getElementById("vp-" + id);
    if (!v || !box) return;
    let el = $("video", box);
    if (!el) {
      pauseAll();
      box.innerHTML = `<video controls playsinline preload="metadata" ${v.poster ? `poster="${esc(v.poster)}"` : ""} src="${esc(v.file)}"></video>`;
      el = $("video", box);
      let last = 0;
      el.addEventListener("timeupdate", () => {
        if (Math.abs(el.currentTime - last) < 5) return;
        last = el.currentTime; pos[id] = Math.floor(el.currentTime); store.set("pos", pos);
      });
      el.addEventListener("ended", () => { done.add(id); delete pos[id]; store.set("done", [...done]); store.set("pos", pos); });
      el.addEventListener("play", () => pauseAll(el));
      const start = t != null ? t : (done.has(id) ? 0 : pos[id] || 0);
      el.addEventListener("loadedmetadata", () => { if (start) el.currentTime = start; }, { once: true });
    } else if (t != null) {
      el.currentTime = t;
    }
    el.play().catch(() => {});
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  function pauseAll(except) { $$("#vid-list video").forEach((v) => { if (v !== except) v.pause(); }); }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("#vid-list [data-vid]");
    if (b) { e.preventDefault(); play(b.dataset.vid, b.dataset.t != null ? Number(b.dataset.t) : null); return; }
    if (e.target.closest(".tabbar button")) pauseAll();      // leaving the tab stops playback
  });
  window.addEventListener("hashchange", () => { if (location.hash !== "#videos") pauseAll(); });

  load().then(render);
})();
