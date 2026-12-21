import { useMemo, useState } from 'react';
import WaitingDrawer from '../components/WaitingDrawer';
import PdfButton from '../components/PdfButton';
import { downloadWaitingPdf } from '../lib/ticketsPdf';
import { fmtMin, fmtStamp, waiting } from '../lib/tickets';

export default function Waiting({ T }) {
  const W = useMemo(() => waiting(T), [T]);
  const [open, setOpen] = useState(null); // supervisor shown in the popup (null = closed, '' = not known)
  const name = s => s || 'Not known';

  return (
    <>
      <PdfButton make={() => downloadWaitingPdf({ T })} />
      <div className="kpis">
        <div className={'card kpi ' + (W.pending.length ? 'alert' : 'ok')}><small>Waiting for approval</small><b>{W.pending.length}</b><span>repaired, supervisor has not approved</span></div>
        <div className="card kpi"><small>Waiting the longest</small><b>{W.pending.length ? fmtMin(W.longest) : '–'}</b><span>since the repair finished</span></div>
        <div className="card kpi"><small>Not repaired yet</small><b>{W.notRepaired}</b><span>reported or still in repair</span></div>
      </div>

      {W.pending.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>Which supervisor has not approved</h2>
          <div className="sub">The report does not say who must approve, so this is the supervisor who normally approves that line. Click a name to see their tickets. Waiting is counted up to {fmtStamp(T.asOf)}, the latest time in the report.</div>
          <div className="twrap" style={{ maxHeight: 'none' }}>
            <table className="left">
              <thead><tr><th>Supervisor</th><th>Line no</th><th>Tickets waiting</th><th>Waiting the longest</th></tr></thead>
              <tbody>
                {W.sups.map(s => (
                  <tr key={s.name}>
                    <td><button className="linkcell" onClick={() => setOpen(s.name)}>{name(s.name)}</button></td>
                    <td className="mono">{s.lines}</td>
                    <td className="mono"><b>{s.n}</b></td><td className="mono">{fmtMin(s.longest)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!W.pending.length && <div className="card"><div className="empty">Every repaired ticket has been approved.</div></div>}
      {open !== null && <WaitingDrawer name={open} pending={W.pending} asOf={T.asOf} onClose={() => setOpen(null)} />}
    </>
  );
}
