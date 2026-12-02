// 由 GitHub Actions 定時執行：在伺服器端抓 Yahoo 與證交所資料，存成 data/market.json
// 本機執行：node scripts/fetch-data.mjs（需 Node 18 以上）
import fs from 'node:fs/promises';
import path from 'node:path';

const OUT = 'data/market.json';
const SYMS = ['^DJI', '^IXIC', '^GSPC', '^SOX', '^TWII', '^TWOII', '2330.TW'];
const IVS = [['1d', '1y'], ['1wk', '1y'], ['1mo', '2y']];
const H = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json,text/plain,*/*' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');

async function getJSON(url, tries = 3) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: H });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { err = e; await sleep(1500 * (i + 1)); }
  }
  throw err;
}
// 只留網頁需要的欄位，檔案較小；格式與 Yahoo 原始回應相同，網頁可直接解析
function slim(j) {
  const r = j && j.chart && j.chart.result && j.chart.result[0];
  if (!r || !r.timestamp) throw new Error('Yahoo 回傳沒有資料');
  return { chart: { result: [{
    meta: { gmtoffset: (r.meta && r.meta.gmtoffset) || 0, shortName: (r.meta && (r.meta.shortName || r.meta.longName)) || '' },
    timestamp: r.timestamp,
    indicators: { quote: [{ close: (r.indicators && r.indicators.quote && r.indicators.quote[0] && r.indicators.quote[0].close) || [] }] }
  }] } };
}

// ---- 與網頁相同的日期與「需要哪幾天」規則 ----
const toDate = iso => new Date(iso + 'T00:00:00Z');
const toISO = dt => dt.toISOString().slice(0, 10);
const addDays = (iso, n) => toISO(new Date(toDate(iso).getTime() + n * 864e5));
const weekKey = iso => addDays(iso, -((toDate(iso).getUTCDay() + 6) % 7));
const monthKey = iso => iso.slice(0, 7);
function neededDates(cal) {
  const s = new Set(cal.slice(-6));
  for (const f of [weekKey, monthKey]) {
    const m = new Map(); cal.forEach(d => m.set(f(d), d));
    [...m.values()].slice(-6).forEach(d => s.add(d));
  }
  return [...s].sort();
}
function calendarOf(slimJson) {
  const r = slimJson.chart.result[0], off = r.meta.gmtoffset || 0, cl = r.indicators.quote[0].close, m = new Set();
  r.timestamp.forEach((t, i) => { if (cl[i] != null) m.add(toISO(new Date((t + off) * 1000))); });
  return [...m].sort();
}
const num = s => parseFloat(String(s).replace(/[,\s]/g, ''));
function parseElec(j) {
  const found = [];
  (function walk(o) {
    if (Array.isArray(o)) { if (o.length && typeof o[0] === 'string' && /^電子(工業)?類(股價)?指數$/.test(o[0].trim())) found.push(o); else o.forEach(walk); }
    else if (o && typeof o === 'object') Object.values(o).forEach(walk);
  })(j);
  for (const r of found) { const v = num(r[1]); if (isFinite(v) && v > 0) return v; }
  return null;
}

async function main() {
  let old = {};
  try { old = JSON.parse(await fs.readFile(OUT, 'utf8')); } catch {}
  const out = { updated: new Date().toISOString(), yahoo: { ...(old.yahoo || {}) }, elec: { ...(old.elec || {}) } };

  // 1) Yahoo：每個代碼抓日、周、月線；失敗的保留舊資料
  let okCount = 0;
  for (const sym of SYMS) {
    out.yahoo[sym] = { ...(out.yahoo[sym] || {}) };
    for (const [iv, rg] of IVS) {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=${iv}&range=${rg}`;
      try { out.yahoo[sym][iv] = slim(await getJSON(url)); okCount++; console.log('OK  ', sym, iv); }
      catch (e) { console.warn('FAIL', sym, iv, e.message); }
      await sleep(400);
    }
  }

  // 2) 電子類指數：只抓公式需要的那幾天（歷史日不重抓）
  const twii = out.yahoo['^TWII'] && out.yahoo['^TWII']['1d'];
  if (twii) {
    const cal = calendarOf(twii), latest = cal[cal.length - 1];
    for (const d of neededDates(cal)) {
      if (d !== latest && out.elec[d] != null) continue;
      try {
        const j = await getJSON(`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=${d.replace(/-/g, '')}&type=IND&response=json`, 2);
        const v = parseElec(j);
        if (v != null) { out.elec[d] = v; console.log('OK   elec', d, v); } else console.warn('NONE elec', d);
      } catch (e) { console.warn('FAIL elec', d, e.message); }
      await sleep(900);
    }
    const cut = addDays(latest, -300);
    for (const d of Object.keys(out.elec)) if (d < cut) delete out.elec[d];
  }

  if (!okCount) { console.error('Yahoo 全部失敗，不更新資料檔'); process.exit(1); }
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(out));
  console.log('已寫入', OUT, `(Yahoo ${okCount} 項成功；電子指數 ${Object.keys(out.elec).length} 天)`);
}
main().catch(e => { console.error(e); process.exit(1); });
