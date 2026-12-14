import { useState } from 'react';
import { fmtDay, norm, sumM, todayStr, visibleDates } from '../lib/model';
import { missingStyles } from '../lib/missing';
export default function Styles({ M, C, q, setQ, onOpenStyle }) {
  const list = M.styles.filter(s => !q || norm(s.k).includes(norm(q)) || norm(s.p).includes(norm(q)));
  // styles in the plan that have no machine requirement (no layout row, or 0 machines)
  const [scope, setScope] = useState('all'); // 'all' = today to the end of the plan, 'two' = next 2 weeks
  const soon = visibleDates(M, 'two'); // exactly the days the Schedule page shows
  const t = todayStr(), end = soon[soon.length - 1];
  const miss = missingStyles(M, C, scope === 'two' ? soon : M.dates.filter(d => d >= t));
  return (
    <>
      {miss.length > 0 && (
        <div className="missbox" role="alert">
          <div className="mhead">
            <span className="mico" aria-hidden="true">!</span>
            <div className="mtxt">
              <b>{miss.length} style{miss.length > 1 ? 's' : ''} {scope === 'two' ? 'running in the next 2 weeks' : 'in the plan from today'} {miss.length > 1 ? 'have' : 'has'} no machine requirement</b>
              <span>The machine count for these days will be too low until you add them.</span>
            </div>
            <div className="seg" role="group" aria-label="Which days">
              <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>Whole plan</button>
              <button aria-pressed={scope === 'two'} onClick={() => setScope('two')}>Next 2 weeks</button>
            </div>
            <a className="btn" href="#edit">Add machines</a>
          </div>
          {[
            [miss.filter(o => o.none), 'bad', 'In the Prod Plan, but not in the Layout MC tab', 'Add the style to the Layout MC tab first, then enter its machines.', 'Not in layout'],
            [miss.filter(o => !o.none), 'w', 'In the Layout MC tab, but no machines entered', 'The style is there, but every machine count is 0.', 'No machines entered'],
          ].filter(g => g[0].length).map(([rows, kind, title, hint, pill]) => (
            <div className={'mgroup ' + kind} key={kind}>
              <div className="mgh"><b>{title} <span className="mgn">{rows.length}</span></b><span>{hint}</span></div>
              <div className="mlist">
                {rows.map(o => (
                  <div className="mrow" key={o.st}>
                    <b className="mst">{o.st}</b>
                    <span className="mwhere">{[...o.mods].join(', ')}</span>
                    <span className="mwhen">{fmtDay(o.first)}{o.last !== o.first ? ` – ${fmtDay(o.last)}` : ''}{o.first > end && <small> · later</small>}</span>
                    <span className={'pill ' + kind}>{pill}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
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
