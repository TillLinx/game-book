(function () {
  "use strict";

  const grid = document.getElementById("grid");
  const tabs = document.getElementById("tabs");
  const pill = document.getElementById("tabPill");
  const search = document.getElementById("search");
  const lucky = document.getElementById("lucky");
  const status = document.getElementById("status");
  const clear = document.getElementById("clear");

  const CAT_ORDER = ["全部", "编程", "益智", "文字", "模拟", "街机", "AI 实验", "多人", "其它"];
  const present = new Set(GAMES.map((g) => g.cat));
  const CATS = CAT_ORDER.filter((c) => c === "全部" || present.has(c));
  for (const c of present) if (!CATS.includes(c)) CATS.push(c);

  const state = { cat: "全部", q: "" };
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = () => reduceMQ.matches;
  const EASE = "cubic-bezier(.32,.72,0,1)";

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function matches(g) {
    if (state.cat !== "全部" && g.cat !== state.cat) return false;
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    return [g.name, g.blurb, g.cat, g.author].some((v) => String(v || "").toLowerCase().includes(q));
  }

  const cardEls = new Map();

  function makeCard(g) {
    const el = document.createElement("article");
    el.className = "card";
    const initial = String(g.author || g.name || "?").trim().charAt(0).toUpperCase() || "?";
    const note = (g.auto ? "自动收录 · " : "") + "暂无截图";
    el.innerHTML =
      `<div class="cover">` +
        `<div class="cover-text">` +
          `<span class="cover-text-cat">${esc(g.cat)}</span>` +
          `<span class="cover-text-name">${esc(g.name)}</span>` +
          `<span class="cover-text-note">${esc(note)}</span>` +
        `</div>` +
        `<img src="covers/${esc(g.id)}.jpg" alt="" width="640" height="400" loading="lazy">` +
      `</div>` +
      `<h2 class="title"><a href="${esc(g.url)}" target="_blank" rel="noopener">${esc(g.name)}</a></h2>` +
      `<p class="desc">${esc(g.blurb)}</p>` +
      `<div class="foot">` +
        `<span class="who"><span class="avatar" aria-hidden="true">${esc(initial)}</span><span class="author">${esc(g.author)}</span></span>` +
        `<a class="points" href="https://news.ycombinator.com/item?id=${g.hn}" target="_blank" rel="noopener" title="在 Hacker News 打开原帖" aria-label="Hacker News ${g.points} 分，打开原帖"><span class="tri" aria-hidden="true">▲</span><span class="num">${g.points}</span></a>` +
      `</div>`;
    const img = el.querySelector(".cover img");
    const coverText = el.querySelector(".cover-text");
    if (img) {
      const hideText = () => { if (coverText) coverText.setAttribute("aria-hidden", "true"); };
      img.addEventListener("load", hideText);
      img.addEventListener("error", () => img.remove());
      if (img.complete) {
        if (img.naturalWidth > 0) hideText();
        else img.remove();
      }
    }
    return el;
  }

  function colsFor(w) {
    if (w >= 1080) return 4;
    if (w >= 640) return 3;
    return 2;
  }

  function syncTabs() {
    for (const b of tabs.querySelectorAll(".tab")) {
      b.setAttribute("aria-pressed", String(b.dataset.cat === state.cat));
    }
  }

  let pillX = 0;
  let pillW = 0;

  function movePill(animate) {
    const active = tabs.querySelector('.tab[aria-pressed="true"]');
    if (!active || !pill) return;
    const x = active.offsetLeft;
    const w = active.offsetWidth;
    const same = x === pillX && w === pillW;
    const animated = animate && !reduce() && pillW > 0 && !same;
    pill.classList.remove("anim");
    if (!animated) {
      pill.style.setProperty("--pill-dur", "0s");
      pill.style.setProperty("--pill-delay", "0s");
      pill.style.setProperty("--px", x + "px");
      pill.style.setProperty("--pw", w + "px");
      void pill.offsetWidth;
      pill.style.removeProperty("--pill-dur");
      pill.style.removeProperty("--pill-delay");
    } else {
      void pill.offsetWidth;
      pill.classList.add("anim");
      pill.style.setProperty("--px", x + "px");
      pill.style.setProperty("--pw", w + "px");
    }
    pillX = x;
    pillW = w;
  }

  function timing() {
    const k = window.innerWidth < 760 ? 1.5 : 1;
    return { move: 320 * k, enter: 180 * k, leave: 140 * k, stagger: 24 * k };
  }

  function render(animate) {
    const list = GAMES.filter(matches);
    const doAnim = animate && !reduce();
    const t = timing();
    grid.hidden = false;

    const width = grid.clientWidth;
    const cols = colsFor(width);
    const gap = width < 640 ? 12 : 16;
    const colW = (width - gap * (cols - 1)) / cols;
    const want = new Set(list.map((g) => g.id));
    const gridRect = grid.getBoundingClientRect();

    // 当前帧位置（含进行中的动画），供 FLIP 起点与中途接管
    const cur = new Map();
    for (const g of list) {
      const el = cardEls.get(g.id);
      if (el && el.isConnected) {
        const r = el.getBoundingClientRect();
        cur.set(g.id, { x: r.left - gridRect.left, y: r.top - gridRect.top });
      }
    }

    for (const [id, el] of [...cardEls]) {
      if (!el.isConnected || want.has(id)) continue;
      if (doAnim) {
        if (el.dataset.leave) continue;
        el.dataset.leave = "1";
        const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t.leave, easing: "ease-out", fill: "forwards" });
        a.onfinish = () => {
          a.cancel();
          if (el.dataset.leave === "1") el.remove();
        };
      } else {
        el.getAnimations().forEach((a) => a.cancel());
        delete el.dataset.leave;
        el.remove();
      }
    }

    for (const g of list) {
      let el = cardEls.get(g.id);
      if (!el) {
        el = makeCard(g);
        cardEls.set(g.id, el);
      }
      if (el.dataset.leave) delete el.dataset.leave;
      el.getAnimations().forEach((a) => a.cancel());
      const w = colW + "px";
      if (el.style.width !== w) el.style.width = w;
      if (!el.isConnected) grid.appendChild(el);
    }

    const h = new Map();
    for (const g of list) h.set(g.id, cardEls.get(g.id).offsetHeight);

    const colH = new Array(cols).fill(0);
    const pos = new Map();
    for (const g of list) {
      let c = 0;
      for (let i = 1; i < cols; i++) if (colH[i] < colH[c]) c = i;
      pos.set(g.id, { x: Math.round(c * (colW + gap)), y: Math.round(colH[c]) });
      colH[c] += h.get(g.id) + gap;
    }
    grid.style.height = (list.length ? Math.max(...colH) - gap : 0) + "px";

    let i = 0;
    for (const g of list) {
      const el = cardEls.get(g.id);
      const p = pos.get(g.id);
      const old = cur.get(g.id);
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      if (doAnim) {
        const moved = old && (Math.abs(old.x - p.x) > 0.5 || Math.abs(old.y - p.y) > 0.5);
        if (moved) {
          el.animate(
            [
              { transform: `translate(${old.x}px, ${old.y}px)` },
              { transform: `translate(${p.x}px, ${p.y}px)` },
            ],
            { duration: t.move, easing: EASE, delay: Math.min(i, 10) * t.stagger, fill: "backwards" }
          );
        } else if (!old) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t.enter, easing: "ease-out", delay: Math.min(i, 10) * t.stagger, fill: "backwards" });
        }
      }
      i++;
    }

    grid.hidden = list.length === 0;
    status.hidden = list.length !== 0;
    lucky.disabled = list.length === 0;
  }

  for (const cat of CATS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab";
    b.textContent = cat;
    b.dataset.cat = cat;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      if (state.cat === cat) return;
      state.cat = cat;
      syncTabs();
      render(true);
      movePill(true);
    });
    tabs.append(b);
  }

  search.addEventListener("input", () => {
    state.q = search.value;
    render(true);
  });

  lucky.addEventListener("click", () => {
    const list = GAMES.filter(matches);
    if (!list.length) return;
    const g = list[Math.floor(Math.random() * list.length)];
    window.open(g.url, "_blank", "noopener");
  });

  clear.addEventListener("click", () => {
    state.cat = "全部";
    state.q = "";
    search.value = "";
    syncTabs();
    render(true);
    movePill(true);
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      render(false);
      movePill(false);
    }, 120);
  });

  syncTabs();
  render(false);
  movePill(false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      render(false);
      movePill(false);
    });
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
