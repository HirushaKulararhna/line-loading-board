import { useEffect } from 'react';
import CONFIG from '../config';
import { fmtDay } from '../lib/model';
import { fmtMin, fmtStamp } from '../lib/tickets';

// Approval-time colour (change the limits in src/config.js): green = quick, orange = in between, red = slow
const { greenUnderMin, redOverMin } = CONFIG.approvalColors;
const speed = m => (m < greenUnderMin ? 'rt-green' : m <= redOverMin ? 'rt-orange' : 'rt-red');
const hrs = m => (m % 60 ? `${m / 60}`.replace(/(\.\d)\d+/, '$1') : `${m / 60}`) + ' h';

// Side panel: every ticket one supervisor approved in the chosen dates.
export default function ApprovalDrawer({ name, tickets, from, to, onClose }) {
  useEffect(() => {
    const f = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [onClose]);

  const list = tickets.filter(t => t.approver === name).sort((a, b) => b.approvalMin - a.approvalMin);
  const avg = list.length ? list.reduce((a, t) => a + t.approvalMin, 0) / list.length : 0;

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer wide" role="dialog" aria-modal="true" aria-label={name} onClick={e => e.stopPropagation()}>
        <div className="dhead">
          <div><h2 style={{ margin: 0 }}>{name}</h2><div className="sub" style={{ marginBottom: 0 }}>Tickets approved, repairs finished {fmtDay(from)} to {fmtDay(to)}</div></div>
          <button className="btn ghost" onClick={onClose} autoFocus>Close</button>
        </div>

        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
          <div className="card kpi"><small>Tickets approved</small><b>{list.length}</b><span>in these dates</span></div>
          <div className="card kpi"><small>Average time</small><b>{list.length ? fmtMin(avg) : '–'}</b><span>to approve</span></div>
          <div className="card kpi"><small>Slowest</small><b>{list.length ? fmtMin(list[0].approvalMin) : '–'}</b><span>one ticket</span></div>
        </div>

        <div className="rtkey">
          <span><i className="rt-green" /> Under {hrs(greenUnderMin)}</span>
          <span><i className="rt-orange" /> {hrs(greenUnderMin)} to {hrs(redOverMin)}</span>
          <span><i className="rt-red" /> Over {hrs(redOverMin)}</span>
        </div>

        <div className="twrap" style={{ maxHeight: 'none' }}>
          <table className="left">
            <thead><tr><th>Ticket</th><th>Repair finished</th><th>Machine</th><th>Line no</th><th>Approval time</th><th>Repaired by</th></tr></thead>
            <tbody>
              {list.map(t => (
                <tr key={t.id} className={speed(t.approvalMin)}>
                  <td className="mono">{t.id}</td>
                  <td>{t.repairEnd ? fmtStamp(t.repairEnd.min) : '–'}</td>
                  <td title={t.machine}>{t.machine}</td>
                  <td>{t.line}</td>
                  <td className="mono">{fmtMin(t.approvalMin)}</td>
                  <td>{t.mechanic || <span className="muted">–</span>}</td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={6}><div className="empty">No tickets in these dates.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </aside>
    </div>
  );
}
