import { norm, sumM } from './model';

// Styles planned on these days that have no machine requirement (no layout row, or 0 machines)
export function missingStyles(M, C, dates) {
  const missing = new Map();
  for (const mod of M.modules) for (const d of dates) {
    const st = M.plan[mod][d]; if (!st) continue;
    const e = C.idx.get(norm(st));
    if (e && sumM(e.m) > 0) continue;
    const o = missing.get(norm(st)) || { st, mods: new Set(), first: d, last: d, none: !e };
    o.mods.add(mod); if (d < o.first) o.first = d; if (d > o.last) o.last = d;
    missing.set(norm(st), o);
  }
  return [...missing.values()].sort((a, b) => (a.first < b.first ? -1 : 1));
}

// true when the style has a machine requirement
export const hasRequirement = (C, st) => { const e = C.idx.get(norm(st)); return !!e && sumM(e.m) > 0; };
