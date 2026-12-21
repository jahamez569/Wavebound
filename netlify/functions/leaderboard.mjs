// Wavebound online leaderboard — Netlify Function + Netlify Blobs
import { getStore } from "@netlify/blobs";

const DIFFS = ["normal", "hard", "nightmare"];
const HEROES = ["mage", "rogue", "warrior", "jester", "body"];
const BAD = ["fuck", "shit", "bitch", "cunt", "dick", "nigg", "fag", "whore", "slut", "porn", "rape", "nazi", "penis", "vagina"];
const MAX_KEEP = 100, SHOW = 20;

const cleanName = (n) => {
  let s = String(n || "").replace(/[^A-Za-z0-9 _-]/g, "").trim().slice(0, 12);
  if (!s || BAD.some((w) => s.toLowerCase().replace(/[^a-z]/g, "").includes(w))) s = "Player";
  return s;
};
const view = (list, pid) => list.slice(0, SHOW).map(({ name, h, k, w, pid: p }) => ({ name, h, k, w, me: !!pid && p === pid }));
const HOF_KEEP = 300;
const hofView = (list, pid) => list.map(({ name, d, h, t, pid: p }) => ({ name, d, h, t, me: !!pid && p === pid }));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req) => {
  try { return await handle(req); }
  catch (e) { return json({ error: (e && e.name ? e.name + ": " : "") + (e && e.message ? e.message : String(e)) }, 500); }
};

async function handle(req) {
  const store = getStore({ name: "wavebound-leaderboard", consistency: "strong" });
  const url = new URL(req.url);

  // ---- cloud save (same endpoint, so no extra file is needed) ----
  if (url.searchParams.has("save")) {
    const saves = getStore({ name: "wavebound-saves", consistency: "strong" });
    const CODE = /^[A-HJ-NP-Z2-9]{8}$/;
    if (req.method === "GET") {
      const code = (url.searchParams.get("save") || "").toUpperCase();
      if (!CODE.test(code)) return json({ error: "bad code" }, 400);
      const sv = await saves.get(code, { type: "json" });
      return sv ? json(sv) : json({ error: "not found" }, 404);
    }
    if (req.method === "POST") {
      let b;
      try { b = await req.json(); } catch { return json({ error: "bad json" }, 400); }
      const code = String(b.code || "").toUpperCase(), t = Number(b.t) || 0;
      if (!CODE.test(code) || !b.data || typeof b.data !== "object") return json({ error: "bad save" }, 400);
      if (JSON.stringify(b.data).length > 60000) return json({ error: "save too big" }, 413);
      const cur = await saves.get(code, { type: "json" });
      if (b.create && cur) return json({ error: "code taken" }, 409);
      if (cur && cur.t > t) return json({ stale: true, save: cur });
      await saves.setJSON(code, { t, data: b.data });
      return json({ ok: true });
    }
  }

  // ---- Hall of Fame: players who beat the wave 30 boss ----
  if (url.searchParams.has("hof") && req.method === "GET") {
    const list = (await store.get("hof", { type: "json" })) || [];
    return json(hofView(list, url.searchParams.get("pid")));
  }

  if (req.method === "GET") {
    const d = DIFFS.includes(url.searchParams.get("diff")) ? url.searchParams.get("diff") : "normal";
    const list = (await store.get(d, { type: "json" })) || [];
    return json(view(list, url.searchParams.get("pid")));
  }

  if (req.method === "POST") {
    let b;
    try { b = await req.json(); } catch { return json({ error: "bad json" }, 400); }
    if (b.hof) {
      const d = b.diff, h = b.hero, t = Math.round(Number(b.time)), pid = String(b.pid || "").slice(0, 40);
      if (!DIFFS.includes(d) || !HEROES.includes(h) || !(t >= 30 && t < 360000) || !pid) return json({ error: "bad entry" }, 400);
      const list = (await store.get("hof", { type: "json" })) || [];
      const i = list.findIndex((e) => e.pid === pid && e.h === h && e.d === d); // one entry per player, hero and difficulty
      if (i >= 0) { if (list[i].t <= t) return json(hofView(list, pid)); list.splice(i, 1); }
      list.push({ name: cleanName(b.name), d, h, t, pid, date: Date.now() });
      const kept = list.slice(-HOF_KEEP);
      await store.setJSON("hof", kept);
      return json(hofView(kept, pid));
    }
    const d = b.diff, h = b.hero, k = Math.floor(Number(b.kills)), w = Math.floor(Number(b.wave));
    const pid = String(b.pid || "").slice(0, 40);
    if (!DIFFS.includes(d) || !HEROES.includes(h) || !(k > 0 && k < 5e6) || !(w >= 1 && w < 1000) || !pid) return json({ error: "bad score" }, 400);

    const list = (await store.get(d, { type: "json" })) || [];
    const i = list.findIndex((e) => e.pid === pid && e.h === h); // one entry per player per hero
    if (i >= 0) {
      if (list[i].k >= k) return json(view(list, pid));
      list.splice(i, 1);
    }
    list.push({ name: cleanName(b.name), h, k, w, pid, t: Date.now() });
    list.sort((a, z) => z.k - a.k);
    const kept = list.slice(0, MAX_KEEP);
    await store.setJSON(d, kept);
    return json(view(kept, pid));
  }

  return json({ error: "method not allowed" }, 405);
}

export const config = { path: "/api/leaderboard" };

