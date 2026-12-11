// Finishing damage: the hand-written "Damage Return" sheet compared with the system's "Style Wise Summary Report".
import { pad, toDate } from './model';

const cs = v => (v == null ? '' : String(v).trim());
const key = v => cs(v).replace(/\s+/g, ' ').toLowerCase();
const num = v => { const n = Number(cs(v).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

// "SO/26/2037.2", "2037.2" or "SO 2037.2" -> "2037.2"
export const soKey = v => { const m = cs(v).match(/(\d+(?:\.\d+)?)\s*$/); return m ? m[1] : cs(v).toUpperCase(); };

function entryDate(v) {
  const m = typeof v === 'string' && v.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (m) { // day/month/year, unless only month/day/year makes sense
    let d = +m[1], mo = +m[2]; const y = +m[3] < 100 ? +m[3] + 2000 : +m[3];
    if (mo > 12) [d, mo] = [mo, d];
    return `${y}-${pad(mo)}-${pad(d)}`;
  }
  return toDate(v);
}

const sheetRows = (XLSX, wb, name) => XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null });

/* ---------- the daily hand-written sheet (one tab per finishing line) ---------- */
export function damageFromWorkbook(XLSX, wb, source) {
  const rows = []; let tabs = 0;
  for (const name of wb.SheetNames) {
    const all = sheetRows(XLSX, wb, name);
    const hi = all.findIndex(r => r.some(c => key(c) === 'so no') && r.some(c => key(c) === 'damage qty'));
    if (hi < 0) continue;
    tabs++;
    const h = all[hi].map(key);
    const col = (...names) => h.findIndex(x => names.includes(x));
    const c = {
      date: col('date'), sewing: col('sewing line'), so: col('so no'), damage: col('damage qty'),
      toSew: col('return to sewing'), toWash: col('return to washing'), repair: col('repair qty'),
      recv: col('received qty'), recvSew: col('received qty by sewing'), recvWash: col('received qty by washing'),
      retName: col('return name'), recvName: col('received name'),
      recvDate: h.lastIndexOf('date') > h.indexOf('date') ? h.lastIndexOf('date') : -1,
    };
    let lastDate = '';
    for (let i = hi + 1; i < all.length; i++) {
      const r = all[i], get = k => (c[k] < 0 ? null : r[c[k]]);
      const date = entryDate(get('date')); if (date) lastDate = date;
      const n = k => num(get(k)) || 0;
      const e = {
        tab: name, rowNo: i + 1, date: date || lastDate, sewing: cs(get('sewing')), so: cs(get('so')),
        damage: n('damage'), toSew: n('toSew'), toWash: n('toWash'), repair: n('repair'), recv: n('recv') + n('recvSew') + n('recvWash'),
        retName: cs(get('retName')), recvName: cs(get('recvName')), recvDate: entryDate(get('recvDate')) || '',
      };
      if (!e.so && !e.damage && !e.toSew && !e.toWash && !e.recv && !e.repair) continue;
      e.returned = e.toSew + e.toWash; // nothing written in the return columns = nothing returned yet
      rows.push(e);
    }
  }
  if (!tabs) throw new Error('Damage sheet: could not find a header row with "SO No" and "Damage Qty".');
  return { rows, source };
}

/* ---------- the system report ---------- */
const SYS = {
  buyer: 'buyer', facility: 'facility', style: 'style', so: 'po', color: 'color', order: 'order quantity',
  sewOut: 'sewing line out total', sewReject: 'sewing rejection total', sewDef: 'sewing remaining defectives total',
  finIn: 'finishing line in total', finInToday: 'finishing line in today', finOut: 'finishing line out total', finOutToday: 'finishing line out today',
  finWip: 'finishing wip', reject: 'finishing rejection total', defect: 'finishing remaining defectives total',
};
const TEXT = ['buyer', 'facility', 'style', 'so', 'color'];

export function finishingFromWorkbook(XLSX, wb, source) {
  for (const name of wb.SheetNames) {
    const all = sheetRows(XLSX, wb, name);
    const hi = all.findIndex(r => r.some(c => key(c) === 'po') && r.some(c => key(c) === SYS.defect));
    if (hi < 0) continue;
    const h = all[hi].map(key);
    const c = Object.fromEntries(Object.entries(SYS).map(([k, v]) => [k, h.indexOf(v)]));
    const missing = Object.keys(c).filter(k => c[k] < 0);
    if (missing.length) throw new Error(`System report: column "${SYS[missing[0]]}" not found.`);
    const rows = [];
    for (let i = hi + 1; i < all.length; i++) {
      const r = all[i];
      // skip the "Sub-total [ Style ]" rows and the grand "Total" row
      if (key(r[c.facility]).startsWith('sub-total') || key(r[c.buyer]) === 'total' || !cs(r[c.so])) continue;
      rows.push(Object.fromEntries(Object.keys(SYS).map(k => [k, TEXT.includes(k) ? cs(r[c[k]]) : num(r[c[k]]) || 0])));
    }
    const range = (cs(all[1]?.[0]).match(/(\d{4}-\d\d-\d\d) - (\d{4}-\d\d-\d\d)/) || []).slice(1);
    return { rows, from: range[0] || '', to: range[1] || '', source };
  }
  throw new Error('System report: could not find the "Style Wise Summary Report" columns.');
}

// the SO key used for a written number: "1771" finds "1771.1" when only one SO fits
export function matchSO(keys, text) {
  let k = soKey(text);
  if (k && !keys.has(k) && !k.includes('.')) {
    const fit = [...keys.keys()].filter(x => x.split('.')[0] === k);
    if (fit.length === 1) k = fit[0];
  }
  return k;
}

// full SO number, style and buyer from the system report, for each SO key
export function soInfo(system) {
  const map = new Map();
  for (const s of system.rows) {
    const k = soKey(s.so), o = map.get(k) || { so: s.so, style: s.style, buyer: s.buyer, colors: [] };
    o.colors.push(s.color); map.set(k, o);
  }
  return map;
}

/* ---------- compare the two, SO number by SO number ---------- */
const SUMS = ['damage', 'toSew', 'toWash', 'repair', 'recv', 'returned'];
const SYS_SUMS = ['order', 'finIn', 'finWip', 'finOut', 'finOutToday', 'finInToday', 'reject', 'defect', 'sewDef'];

export function compareDamage(system, manual) {
  const map = new Map();
  const row = k => {
    if (!map.has(k)) map.set(k, { key: k, so: k, style: '', buyer: '', colors: [], inSystem: false, entries: 0, ...Object.fromEntries([...SUMS, ...SYS_SUMS].map(n => [n, 0])) });
    return map.get(k);
  };
  for (const s of system.rows) {
    const o = row(soKey(s.so));
    Object.assign(o, { so: s.so, style: s.style, buyer: s.buyer, inSystem: true });
    o.colors.push(s.color);
    for (const n of SYS_SUMS) o[n] += s[n];
  }
  const unmatched = [];
  for (const e of manual.rows) {
    const k = matchSO(map, e.so);
    const o = row(k || '?');
    if (!o.inSystem) { o.so = e.so || '(no SO number)'; unmatched.push(e); }
    o.entries++;
    for (const n of SUMS) o[n] += e[n];
  }
  const rows = [...map.values()].map(o => {
    const pending = o.returned - o.recv, diff = pending - o.defect;
    const status = !o.inSystem ? 'nosystem' : !o.entries ? (o.defect ? 'nosheet' : 'ok') : diff === 0 ? 'ok' : diff > 0 ? 'sheetmore' : 'sysmore';
    return { ...o, pending, diff, status };
  }).filter(o => o.entries || o.defect || o.reject);
  rows.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || b.defect - a.defect);
  return { rows, unmatched };
}

// totals of the hand-written entries grouped by one field (finishing tab, sewing line, date)
export function groupEntries(entries, field) {
  const map = new Map();
  for (const e of entries) {
    const k = e[field] || '(blank)';
    const o = map.get(k) || { name: k, entries: 0, ...Object.fromEntries(SUMS.map(n => [n, 0])) };
    o.entries++; for (const n of SUMS) o[n] += e[n];
    map.set(k, o);
  }
  return [...map.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true }));
}
