// 気象庁アメダスの「積雪深」を集めて snow.json に書き出す（GitHub Actions から1時間ごとに実行）
// 出典：気象庁ホームページ（https://www.jma.go.jp/bosai/amedas/）
import { writeFileSync } from "node:fs";

const BASE = "https://www.jma.go.jp/bosai/amedas/";
const get = async (path, type = "json") => {
const r = await fetch(BASE + path, { headers: { "User-Agent": "yuki-yoho (GitHub Pages snow app)" } });
if (!r.ok) throw new Error(`${path}: ${r.status}`);
return type === "json" ? r.json() : r.text();
};

// 最新時刻（例 2026-12-18T06:50:00+09:00）→ 積雪が入るのは毎正時のファイル
const latest = (await get("data/latest_time.txt", "text")).trim();
const hourStamp = (iso) => iso.slice(0, 4) + iso.slice(5, 7) + iso.slice(8, 10) + iso.slice(11, 13) + "0000";
const toIso = (d) => {
const j = new Date(d.getTime() + 9 * 3600e3); // 日本時間
return j.toISOString().slice(0, 13) + ":00:00+09:00";
};

const table = await get("const/amedastable.json"); // 観測所の一覧（緯度・経度・標高・名前）
let at = new Date(latest.slice(0, 13) + ":00:00+09:00");
let map = null;
for (let i = 0; i < 3 && !map; i++) {
// 正時のファイルが まだ無い／積雪が入っていない ときは1時間前にさかのぼる
try {
const m = await get(`data/map/${hourStamp(toIso(at))}.json`);
if (Object.values(m).some((v) => v.snow)) map = m;
} catch (e) { /* 次の時刻を試す */ }
if (!map) at = new Date(at.getTime() - 3600e3);
}
if (!map) throw new Error("積雪データが見つかりませんでした");

const deg = (a) => Math.round((a[0] + a[1] / 60) * 1e4) / 1e4;
const s = {};
for (const [id, v] of Object.entries(map)) {
if (!v.snow || v.snow[0] == null) continue; // 積雪計のある観測所だけ
const st = table[id];
if (!st) continue;
const n24 = v.snow24h && v.snow24h[1] !== null ? v.snow24h[0] : null;
// [名前, 緯度, 経度, 標高m, 積雪cm, 24時間降雪cm]
s[id] = [st.kjName, deg(st.lat), deg(st.lon), st.alt, v.snow[0], n24];
}
writeFileSync("snow.json", JSON.stringify({ t: toIso(at), src: "気象庁アメダス", s }));
console.log(`snow.json: ${Object.keys(s).length}地点 ${toIso(at)}`);
