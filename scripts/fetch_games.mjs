#!/usr/bin/env node
// Game book 自动收录：从 Hacker News Show HN 拉新游戏帖 → 过滤 → 截图 → 写入 games.js 与 covers/。
// 用法：node scripts/fetch_games.mjs
// 环境变量：GAMEBOOK_MIN_POINTS（默认 60）、GAMEBOOK_WINDOW_DAYS（默认 30）、GAMEBOOK_MAX（默认 4）、GAMEBOOK_DRY=1（只打印不写文件）

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const GAMES_PATH = path.join(ROOT, "games.js");
const COVERS_DIR = path.join(ROOT, "covers");
const REJECTED_PATH = path.join(ROOT, "scripts", "rejected.json");

const MIN_POINTS = Number(process.env.GAMEBOOK_MIN_POINTS || 60);
const WINDOW_DAYS = Number(process.env.GAMEBOOK_WINDOW_DAYS || 30);
const MAX_NEW = Number(process.env.GAMEBOOK_MAX || 4);
const DRY = process.env.GAMEBOOK_DRY === "1";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const POS = /\b(game|games|gaming|playable|puzzle|puzzles|arcade|simulator|simulation|roguelike|roguelite|tycoon|platformer|wordle|quiz|trivia|chess|solitaire|minesweeper|breakout|pinball|shooter|runner|sandbox|word|words|play)\b/i;
const NEG = /\b(harness|engine|framework|library|tutorial|course|generator|template|boilerplate)\b/i;
const BAD_HOSTS = [
  "github.com", "gitlab.com", "youtube.com", "youtu.be", "x.com", "twitter.com",
  "apps.apple.com", "play.google.com", "store.steampowered.com", "kickstarter.com", "news.ycombinator.com",
];
const CAT_RULES = [
  ["AI 实验", /\b(ai|llm|gpt|claude|agent|neural)\b/i],
  ["编程", /\b(code|coding|program|programming|compiler|cpu|sql|regex|vim|git|logic gate|circuit)\b/i],
  ["多人", /\b(multiplayer|multi-player|party|co-op|coop|pvp|versus)\b/i],
  ["文字", /\b(word|words|wordle|crossword|typing|spelling|vocab|trivia|quiz)\b/i],
  ["街机", /\b(arcade|action|shooter|platformer|runner|breakout|pong|roguelike|roguelite|fighter|fps|racing|jump|pinball)\b/i],
  ["模拟", /\b(sim|simulator|simulation|tycoon|idle|factory|city|farm|management|economy|sandbox)\b/i],
  ["益智", /\b(puzzle|puzzles|maze|sokoban|chess|sudoku|minesweeper|solitaire|card|logic|laser|mirror|match|venn)\b/i],
];

function normUrl(u) {
  try {
    const x = new URL(u);
    return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "")).toLowerCase();
  } catch {
    return String(u || "").toLowerCase();
  }
}

function clip(s, n) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
}

function classify(...texts) {
  const t = texts.join(" ");
  for (const [cat, re] of CAT_RULES) if (re.test(t)) return cat;
  return "其它";
}

function loadGames() {
  const src = fs.readFileSync(GAMES_PATH, "utf8");
  const idx = src.indexOf("const GAMES");
  if (idx < 0) throw new Error("games.js: const GAMES not found");
  const list = new Function(src + "\nreturn GAMES;")();
  if (!Array.isArray(list)) throw new Error("games.js: GAMES is not an array");
  return { list, prefix: src.slice(0, idx) };
}

function loadRejected() {
  try {
    const d = JSON.parse(fs.readFileSync(REJECTED_PATH, "utf8"));
    return { hn: d.hn || [], url: d.url || [] };
  } catch {
    return { hn: [], url: [] };
  }
}

async function fetchRetry(url, opts = {}, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  throw lastErr;
}

async function fetchCandidates() {
  const cutoff = Math.floor(Date.now() / 1000) - WINDOW_DAYS * 86400;
  const u = new URL("https://hn.algolia.com/api/v1/search_by_date");
  u.searchParams.set("tags", "show_hn");
  u.searchParams.set("numericFilters", `points>${MIN_POINTS},created_at_i>${cutoff}`);
  u.searchParams.set("hitsPerPage", "200");
  const res = await fetchRetry(u, { headers: { "user-agent": UA } });
  const data = await res.json();
  return data.hits || [];
}

const META_FN = () => {
  const c = (sel) => document.querySelector(sel)?.getAttribute("content") || "";
  return {
    title: document.title || "",
    ogTitle: c('meta[property="og:title"]'),
    desc: c('meta[name="description"]'),
    ogDesc: c('meta[property="og:description"]'),
    ogImage: c('meta[property="og:image"]') || c('meta[name="twitter:image"]'),
    url: location.href,
  };
};

async function saveOgImage(ogImage, baseUrl, coverPath, dry) {
  if (!ogImage) return false;
  try {
    const abs = new URL(ogImage, baseUrl).href;
    const r = await fetch(abs, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return false;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 2000) return false;
    const jpg = await sharp(buf).resize(640, 400, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    if (!dry) fs.writeFileSync(coverPath, jpg);
    return true;
  } catch {
    return false;
  }
}

function buildEntry(h, meta) {
  const hnTitle = String(h.title || "").replace(/^Show HN:\s*/i, "").trim();
  const name = clip(meta?.ogTitle || meta?.title || hnTitle, 64);
  const blurb = clip(meta?.desc || meta?.ogDesc || hnTitle, 120);
  return {
    id: `hn-${h.objectID}`,
    name,
    blurb,
    cat: classify(name, blurb, hnTitle),
    url: h.url,
    hn: Number(h.objectID),
    points: h.points || 0,
    comments: h.num_comments || 0,
    date: String(h.created_at || "").slice(0, 10),
    author: h.author || "",
    auto: true,
  };
}

async function main() {
  const { list: games, prefix } = loadGames();
  const rejected = loadRejected();
  const seenHn = new Set(games.map((g) => String(g.hn)));
  const seenUrl = new Set(games.map((g) => normUrl(g.url)));
  const rejHn = new Set(rejected.hn.map(String));
  const rejUrl = new Set(rejected.url.map(normUrl));

  const hits = await fetchCandidates();
  const candidates = [];
  for (const h of hits) {
    const title = String(h.title || "");
    const url = String(h.url || "");
    if (!url) continue;
    if (!POS.test(title) || NEG.test(title)) continue;
    let u;
    try { u = new URL(url); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    if (BAD_HOSTS.some((host) => u.hostname === host || u.hostname.endsWith("." + host))) continue;
    const norm = normUrl(url);
    if (seenHn.has(String(h.objectID)) || seenUrl.has(norm) || rejHn.has(String(h.objectID)) || rejUrl.has(norm)) continue;
    candidates.push(h);
  }
  candidates.sort((a, b) => (b.points || 0) - (a.points || 0));
  const picks = candidates.slice(0, MAX_NEW);
  console.log(`hn hits ${hits.length}; pass filter ${candidates.length}; take ${picks.length}`);
  if (!picks.length) {
    console.log("no new games");
    return;
  }

  const entries = [];
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    for (const h of picks) {
      const page = await ctx.newPage();
      const id = `hn-${h.objectID}`;
      const coverPath = path.join(COVERS_DIR, `${id}.jpg`);
      let meta = null;
      let gotCover = false;
      let dead = false;
      try {
        try {
          await page.goto(h.url, { waitUntil: "load", timeout: 20000 });
        } catch {
          // 带动画/长连接的页面常迟迟不触发 load；照样等一会儿再截
        }
        if (page.url() === "about:blank") {
          dead = true; // DNS 失败/拒连等：导航根本没发生，不收录
          console.warn(`[skip] ${id}: navigation failed (${h.url})`);
        } else {
          await page.waitForTimeout(2500);
          const png = await page.screenshot({ type: "png", timeout: 15000 });
          const jpg = await sharp(png).resize(640, 400, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
          if (!DRY) fs.writeFileSync(coverPath, jpg);
          gotCover = true;
          meta = await page.evaluate(META_FN).catch(() => null);
        }
      } catch (e) {
        console.warn(`[warn] ${id} capture: ${String(e.message || e).split("\n")[0]}`);
      }
      if (!dead && !gotCover) {
        if (!meta) meta = await page.evaluate(META_FN).catch(() => null);
        if (meta?.ogImage) gotCover = await saveOgImage(meta.ogImage, meta.url || h.url, coverPath, DRY);
      }
      await page.close().catch(() => {});
      if (dead) continue;
      const entry = buildEntry(h, meta);
      entries.push(entry);
      console.log(`+ ${id} | ${entry.name} | ${entry.cat} | cover=${gotCover} | ${entry.url}`);
    }
  } finally {
    await browser.close();
  }

  if (DRY) {
    console.log(`dry run: ${entries.length} game(s), files not written`);
    return;
  }
  if (!entries.length) {
    console.log("no valid games");
    return;
  }
  const next = [...entries, ...games];
  fs.writeFileSync(GAMES_PATH, prefix + "const GAMES = " + JSON.stringify(next, null, 2) + ";\n");
  console.log(`written: +${entries.length} games, total ${next.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
