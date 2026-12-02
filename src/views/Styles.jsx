import { fmtDay, norm, sumM, visibleDates } from '../lib/model';
export default function Styles({ M, C, q, setQ, onOpenStyle }) {
  const list = M.styles.filter(s => !q || norm(s.k).includes(norm(q)) || norm(s.p).includes(norm(q)));
  // styles planned in the next 2 weeks that have no machine requirement (no layout row, or 0 machines)
  const soon = visibleDates(M, 'two'); // exactly the days the Schedule page shows
  const missing = new Map();
  for (const mod of M.modules) for (const d of soon) {
    const st = M.plan[mod][d]; if (!st) continue;
    const e = C.idx.get(norm(st));
    if (e && sumM(e.m) > 0) continue;
    const o = missing.get(norm(st)) || { st, mods: new Set(), first: d, last: d, none: !e };
    o.mods.add(mod); if (d < o.first) o.first = d; if (d > o.last) o.last = d;
    missing.set(norm(st), o);
  }
  const miss = [...missing.values()].sort((a, b) => (a.first < b.first ? -1 : 1));
  return (
    <>
      {miss.length > 0 && (
        <div className="missbox" role="alert">
          <div className="mhead">
            <span className="mico" aria-hidden="true">!</span>
            <div className="mtxt">
              <b>{miss.length} style{miss.length > 1 ? 's' : ''} running in the next 2 weeks {miss.length > 1 ? 'have' : 'has'} no machine requirement</b>
              <span>The machine count for these days will be too low until you add them.</span>
            </div>
            <a className="btn" href="#edit">Add machines</a>
          </div>
          <div className="mlist">
            {miss.map(o => (
              <div className="mrow" key={o.st}>
                <b className="mst">{o.st}</b>
                <span className="mwhere">{[...o.mods].join(', ')}</span>
                <span className="mwhen">{fmtDay(o.first)}{o.last !== o.first ? ` – ${fmtDay(o.last)}` : ''}</span>
                <span className={'pill ' + (o.none ? 'bad' : 'w')}>{o.none ? 'Not in layout' : 'No machines entered'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="row">
        <input className="search" placeholder="Search style or product" value={q} onChange={e => setQ(e.target.value)} aria-label="Search styles" />
        <span className="sub" style={{ margin: 0 }}>{list.length} of {M.styles.length} styles</span>
      </div>
      <div className="cards">
        {list.map(s => {
          const ent = Object.entries(s.m).sort((a, b) => b[1] - a[1]);
          return (
            <div className="card scard click" key={s.k} role="button" tabIndex={0} onClick={() => onOpenStyle(s.k)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenStyle(s.k); } }}>
              <div className="row" style={{ margin: 0, flexWrap: 'nowrap' }}><h3>{s.k}</h3>{C.used.has(norm(s.k)) && <span className="pill in">In plan</span>}</div>
              <div className="p">{s.p} · {sumM(s.m)} machines</div>
              <div className="tags">
                {ent.slice(0, 10).map(([n, v]) => <span className="tag" key={n}>{n} <b>{v}</b></span>)}
                {ent.length > 10 && <span className="tag">+{ent.length - 10} more · click to see all</span>}
              </div>
            </div>
          );
        })}
        {!list.length && <div className="empty">No styles match.</div>}
      </div>
    </>
  );
}
