import { useEffect, useMemo } from 'react';
import { fmtDay } from '../lib/model';
import { matchSO, soInfo } from '../lib/damage';

const n = v => v.toLocaleString('en-US');
const sum = (rows, f) => rows.reduce((a, r) => a + r[f], 0);
const day = d => (d ? `${fmtDay(d)} ${d.slice(0, 4)}` : '(no date)');

// Side panel: every line of the damage sheet behind one tile (a finishing line, a sewing line, a day or an SO number).
export default function DamageDrawer({ title, sub, entries, system, onClose }) {
  useEffect(() => {
    const f = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [onClose]);
  const info = useMemo(() => soInfo(system), [system]);
  const damage = sum(entries, 'damage'), returned = sum(entries, 'returned'), recv = sum(entries, 'recv');
  const pending = Math.max(0, returned - recv), pct = returned ? Math.round((recv / returned) * 100) : 0;
  const list = [...entries].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.rowNo - a.rowNo);

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer wide" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="dhead">
          <div><h2 style={{ margin: 0 }}>{title}</h2><div className="sub" style={{ marginBottom: 0 }}>{sub}</div></div>
          <button className="btn ghost" onClick={onClose} autoFocus>Close</button>
        </div>

        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>
          <div className="card kpi"><small>Damage</small><b>{n(damage)}</b><span>{entries.length} line{entries.length === 1 ? '' : 's'}</span></div>
          <div className="card kpi"><small>Returned</small><b>{n(returned)}</b><span>to sewing / washing</span></div>
          <div className="card kpi ok"><small>Received</small><b>{n(recv)}</b><span>{pct}% of returned</span></div>
          <div className="card kpi warn"><small>Pending</small><b>{n(pending)}</b><span>not received</span></div>
        </div>
        <div className="fxbar big" title={`${pct}% received`}><i style={{ width: `${pct}%` }} /></div>

        <div className="fxlist">
          {list.map(e => {
            const s = info.get(matchSO(info, e.so)), left = Math.max(0, e.returned - e.recv);
            return (
              <div className="fxitem" key={e.tab + e.rowNo}>
                <div className="fxtop">
                  <b>{s ? s.so : e.so || 'SO missing'}</b>
                  <span className={'pill ' + (left ? 'w' : e.returned ? 'in' : 'mute')}>{left ? `${n(left)} pending` : e.returned ? 'All received' : 'Not returned'}</span>
                </div>
                {s && <div className="muted">{s.style} · {s.buyer}</div>}
                <div className="fxmeta">
                  <span>{day(e.date)}</span><span>Finishing {e.tab}</span><span>Sewing line {e.sewing || '–'}</span>
                </div>
                <div className="fxnums">
                  <span>Damage <b className="mono">{n(e.damage)}</b></span>
                  <span>Returned <b className="mono">{n(e.returned)}</b></span>
                  <span>Received <b className="mono">{n(e.recv)}</b></span>
                </div>
                {(e.retName || e.recvName) && <div className="muted">{e.retName && `Returned by ${e.retName}`}{e.retName && e.recvName && ' · '}{e.recvName && `Received by ${e.recvName}${e.recvDate ? ' on ' + day(e.recvDate) : ''}`}</div>}
              </div>
            );
          })}
          {!list.length && <div className="empty">Nothing here.</div>}
        </div>
      </aside>
    </div>
  );
}
