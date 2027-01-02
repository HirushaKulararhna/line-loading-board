import { useEffect, useState } from 'react';
import DateRange from './DateRange';
import { fmtDay } from '../lib/model';
import { fmtMin, fmtStamp, hours, isSpecial } from '../lib/tickets';

// Repair-time colour: over 1 hour = red, 45 min to 1 hour = orange, under 45 min = green (0 = not written, no colour)
const speed = m => (!m ? '' : m > 60 ? 'rt-red' : m >= 45 ? 'rt-orange' : 'rt-green');

// Side panel: every ticket one mechanic completed in the chosen dates.
// It starts with the page's dates; changing them here only changes this panel.
export default function MechanicDrawer({ name, tickets, from: pageFrom, to: pageTo, min, max, onClose }) {
  const [from, setFrom] = useState(pageFrom), [to, setTo] = useState(pageTo);
  useEffect(() => {
    const f = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [onClose]);

  const list = tickets.filter(t => t.mechanic === name && t.repairEnd && t.repairEnd.date >= from && t.repairEnd.date <= to)
    .sort((a, b) => b.repairEnd.min - a.repairEnd.min);
  const total = list.reduce((a, t) => a + t.repairMin, 0);
  const days = new Set(list.map(t => t.repairEnd.date)).size;

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer wide" role="dialog" aria-modal="true" aria-label={name} onClick={e => e.stopPropagation()}>
        <div className="dhead">
          <div><h2 style={{ margin: 0 }}>{name}</h2><div className="sub" style={{ marginBottom: 0 }}>Tickets completed, {fmtDay(from)} to {fmtDay(to)}</div></div>
          <button className="btn ghost" onClick={onClose} autoFocus>Close</button>
        </div>

        <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} min={min} max={max}
          onAll={() => { setFrom(min); setTo(max); }} onLast={() => { setFrom(max); setTo(max); }}
          note={`Showing repairs finished from ${fmtDay(from)} to ${fmtDay(to)}`} />

        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
          <div className="card kpi"><small>Tickets</small><b>{list.length}</b><span>completed</span></div>
          <div className="card kpi"><small>Repair hours</small><b>{hours(total)}</b><span>total</span></div>
          <div className="card kpi"><small>Days worked</small><b>{days}</b><span>with a finished repair</span></div>
        </div>

        <div className="rtkey">
          <span><i className="rt-red" /> Over 1 hour</span>
          <span><i className="rt-orange" /> 45 min to 1 hour</span>
          <span><i className="rt-green" /> Under 45 min</span>
          <span><i className="rt-special" /> Special machine (takes about 2 h)</span>
        </div>

        <div className="twrap" style={{ maxHeight: 'none' }}>
          <table className="left">
            <thead><tr><th>Ticket</th><th>Finished</th><th>Machine</th><th>Line</th><th>Repair time</th><th>Raised</th><th>Status</th><th>Approved by</th></tr></thead>
            <tbody>
              {list.map(t => (
                <tr key={t.id} className={isSpecial(t.machine) ? 'rt-special' : speed(t.repairMin)}>
                  <td className="mono">{t.id}</td>
                  <td>{fmtStamp(t.repairEnd.min)}</td>
                  <td title={t.machine}>{t.machine}{isSpecial(t.machine) && <span className="spbadge">special machine</span>}</td>
                  <td>{t.line}</td>
                  <td className="mono">{t.repairMin ? fmtMin(t.repairMin) : <span className="muted">0 (not written)</span>}</td>
                  <td>{t.raisedAt ? fmtStamp(t.raisedAt.min) : ''}</td>
                  <td><span className={'pill ' + (t.status === 'Repaired' ? 'in' : 'w')} title={t.mechGuess ? 'Mechanic name is not in the report until the supervisor approves. Counted for the mechanic who most likely repaired it.' : undefined}>{t.mechGuess ? 'Waiting approval' : t.status}</span></td>
                  <td>{t.approver || <span className="muted">–</span>}</td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={8}><div className="empty">No tickets in these dates.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </aside>
    </div>
  );
}
