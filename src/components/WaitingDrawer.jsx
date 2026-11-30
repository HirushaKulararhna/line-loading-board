import { useEffect } from 'react';
import CONFIG from '../config';
import { fmtMin, fmtStamp, lineList } from '../lib/tickets';

// Same limits as the Approval time popup (src/config.js): green = quick, orange = in between, red = waited too long
const { greenUnderMin, redOverMin } = CONFIG.approvalColors;
const speed = m => (m < greenUnderMin ? 'rt-green' : m <= redOverMin ? 'rt-orange' : 'rt-red');
const hrs = m => `${+(m / 60).toFixed(1)} h`;

// Side panel: every repaired ticket one supervisor has not approved yet.
export default function WaitingDrawer({ name, pending, asOf, onClose }) {
  useEffect(() => {
    const f = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [onClose]);

  const list = pending.filter(t => t.supervisor === name).sort((a, b) => b.waitMin - a.waitMin);
  const title = name || 'Supervisor not known';

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer wide" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="dhead">
          <div><h2 style={{ margin: 0 }}>{title}</h2><div className="sub" style={{ marginBottom: 0 }}>Tickets waiting for approval. Waiting is counted up to {fmtStamp(asOf)}.</div></div>
          <button className="btn ghost" onClick={onClose} autoFocus>Close</button>
        </div>

        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
          <div className="card kpi alert"><small>Waiting</small><b>{list.length}</b><span>tickets</span></div>
          <div className="card kpi"><small>Waiting the longest</small><b>{list.length ? fmtMin(list[0].waitMin) : '–'}</b><span>one ticket</span></div>
          <div className="card kpi"><small>Line no</small><b style={{ fontSize: 24 }}>{lineList(new Set(list.map(t => t.line))) || '–'}</b><span>lines</span></div>
        </div>

        <div className="rtkey">
          <span><i className="rt-green" /> Under {hrs(greenUnderMin)}</span>
          <span><i className="rt-orange" /> {hrs(greenUnderMin)} to {hrs(redOverMin)}</span>
          <span><i className="rt-red" /> Over {hrs(redOverMin)}</span>
        </div>

        <div className="twrap" style={{ maxHeight: 'none' }}>
          <table className="left">
            <thead><tr><th>Ticket</th><th>Line no</th><th>Machine</th><th>Mechanic</th><th>Repair finished</th><th>Waiting</th></tr></thead>
            <tbody>
              {list.map(t => (
                <tr key={t.id} className={speed(t.waitMin)}>
                  <td className="mono">{t.id}</td>
                  <td>{t.line}</td>
                  <td title={t.machine}>{t.machine}{t.serial && <span className="sm"> · {t.serial}</span>}</td>
                  <td>{t.mechanic || <span className="muted">–</span>}</td>
                  <td>{t.repairEnd ? fmtStamp(t.repairEnd.min) : '–'}</td>
                  <td className="mono"><b>{fmtMin(t.waitMin)}</b></td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={6}><div className="empty">No tickets waiting.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </aside>
    </div>
  );
}
