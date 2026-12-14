import { useEffect, useRef, useState } from 'react';
import { RangeToggle } from '../components/Chrome';
import { WD, dt, fmtDay, hue, todayStr, visibleDates } from '../lib/model';
import { hasRequirement, missingStyles } from '../lib/missing';

export default function Schedule({ M, C, range, setRange, onOpenStyle }) {
  const ds = visibleDates(M, range), N = ds.length, today = todayStr(), R = M.modules.length;
  const [day, setDay] = useState(null);   // phone view: the day shown
  const [q, setQ] = useState('');
  const cur = ds.includes(day) ? day : (ds.includes(today) ? today : ds[0]);
  const chips = useRef(null);
  useEffect(() => { const el = chips.current && chips.current.querySelector('.dchip.on'); if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [cur]);
  const ci = ds.indexOf(cur);
  const rowsDay = M.modules.filter(m => !q || m.toLowerCase().includes(q.toLowerCase())).map(m => {
    const st = M.plan[m][cur] || '';
    let j = ci; while (st && j + 1 < N && M.plan[m][ds[j + 1]] === st) j++;
    return { m, st, until: j > ci ? ds[j] : null, bad: st && !hasRequirement(C, st) };
  });
  const miss = missingStyles(M, C, ds);
  const running = rowsDay.filter(r => r.st).length;
  const off = ds.map(d => M.modules.every(m => !M.plan[m][d]));
  const segs = [];
  M.modules.forEach((mod, r) => {
    let i = 0;
    while (i < N) {
      const st = M.plan[mod][ds[i]];
      if (!st) { i++; continue; }
      let j = i; while (j + 1 < N && M.plan[mod][ds[j + 1]] === st) j++;
      segs.push({ mod, st, r, i, j, bad: !hasRequirement(C, st) });
      i = j + 1;
    }
  });
  return (
    <div className="card">
      <div className="row">
        <div><h2>Which style runs where</h2><div className="sub">Each bar is a style running on a module. Grey columns are days with no production.</div></div>
        <RangeToggle range={range} setRange={setRange} />
      </div>
      {miss.length > 0 && (
        <div className="nomc" role="status">
          <div className="nomch"><b>{miss.length} style{miss.length > 1 ? 's' : ''} with no machine requirement</b><span> in these days. They are shown in red on the chart below.</span><a className="btn" href="#edit">Add machines</a></div>
          <div className="nomcl">
            {miss.map(o => (
              <button key={o.st} className="nomci" onClick={() => onOpenStyle(o.st)} title={o.none ? 'Not in the layout' : 'In the layout, but no machines entered'}>
                <b>{o.st}</b><small>{[...o.mods].join(', ')} · {fmtDay(o.first)}{o.last !== o.first ? ` – ${fmtDay(o.last)}` : ''}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="dayview">
        <div className="dchips" ref={chips}>
          {ds.map((d, i) => {
            const offd = off[i];
            return <button key={d} className={'dchip' + (d === cur ? ' on' : '') + (d === today ? ' tod' : '') + (offd ? ' offd' : '')} onClick={() => setDay(d)}><small>{WD[dt(d).getDay()]}</small><b>{dt(d).getDate()}</b></button>;
          })}
        </div>
        <div className="dnav">
          <button className="btn ghost navb" aria-label="Previous day" disabled={ci <= 0} onClick={() => setDay(ds[ci - 1])}>‹</button>
          <div><b>{WD[dt(cur).getDay()]} {fmtDay(cur)}</b>{cur === today && <span className="pill in" style={{ marginLeft: 6 }}>today</span>}<div className="muted">{running} of {R} modules running</div></div>
          <button className="btn ghost navb" aria-label="Next day" disabled={ci >= N - 1} onClick={() => setDay(ds[ci + 1])}>›</button>
        </div>
        <input className="search" placeholder="Find a module" value={q} onChange={e => setQ(e.target.value)} aria-label="Find a module" />
        <div className="dlist">
          {rowsDay.map(r => (
            <div key={r.m} className="drow">
              <span className="dmod">{r.m}</span>
              {r.st ? <button className={'dsty' + (r.bad ? ' bad' : '')} style={{ '--h': hue(r.st) }} onClick={() => onOpenStyle(r.st)}><b>{r.st}</b>{r.until && <small>until {fmtDay(r.until)}</small>}{r.bad && <small>no machine requirement</small>}</button>
                : <span className="dnone">–</span>}
            </div>
          ))}
          {!rowsDay.length && <div className="empty">No module matches.</div>}
        </div>
      </div>
      <div className="gwrap">
        <div className="gantt" style={{ '--N': N, '--R': R, gridTemplateColumns: `140px repeat(${N},minmax(66px,1fr))`, gridTemplateRows: `auto repeat(${R},58px)` }}>
          <div className="gh corner" style={{ gridColumn: 1, gridRow: 1 }}>Module</div>
          {ds.map((d, i) => <div key={d} className={'gh' + (d === today ? ' today' : '') + (dt(d).getDay() === 1 ? ' wk' : '')} style={{ gridColumn: i + 2, gridRow: 1 }}><b>{dt(d).getDate()}</b>{WD[dt(d).getDay()]}</div>)}
          {M.modules.map((mod, r) => (
            <span key={mod} style={{ display: 'contents' }}>
              <div className="gl" style={{ gridColumn: 1, gridRow: r + 2 }}>{mod}</div>
              <div className="rowline" style={{ gridColumn: `2 / span ${N}`, gridRow: r + 2 }} />
            </span>
          ))}
          {ds.map((d, i) => off[i] && <div key={'o' + d} className="stripe" style={{ gridColumn: i + 2, gridRow: `2 / span ${R}` }} />)}
          {segs.map(s => (
            <div key={s.mod + s.i} className={'seg2' + (s.bad ? ' bad' : '')} style={{ gridColumn: `${s.i + 2} / span ${s.j - s.i + 1}`, gridRow: s.r + 2, '--h': hue(s.st), cursor: 'pointer' }}
              onClick={() => onOpenStyle(s.st)}
              title={`${s.mod} · ${s.st} · ${fmtDay(ds[s.i])} to ${fmtDay(ds[s.j])}${s.bad ? ' · no machine requirement' : ''}`}>{s.st}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
