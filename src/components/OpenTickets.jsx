import { fmtMin, fmtStamp } from '../lib/tickets';

// Shown when the report has no finished repairs: lists every ticket that is in the report, oldest first.
export default function OpenTickets({ T }) {
  const list = T.tickets.filter(t => t.status !== 'Repaired').sort((a, b) => ((a.raisedAt && a.raisedAt.min) || 0) - ((b.raisedAt && b.raisedAt.min) || 0));
  if (!list.length) return null;
  const by = {}; list.forEach(t => { by[t.status] = (by[t.status] || 0) + 1; });
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <h2>Tickets in this report</h2>
      <div className="sub">{list.length} tickets, none finished and approved yet: {Object.entries(by).map(([k, n]) => `${n} ${k}`).join(' · ')}. "Open for" is counted up to {fmtStamp(T.asOf)}, the latest time in the report.</div>
      <div className="twrap" style={{ maxHeight: 'none' }}>
        <table className="left">
          <thead><tr><th>Ticket</th><th>Line no</th><th>Machine</th><th>Raised by</th><th>Status</th><th>Raised</th><th>Open for</th></tr></thead>
          <tbody>
            {list.map(t => (
              <tr key={t.id}>
                <td className="mono">{t.id}</td><td className="mono">{t.line}</td><td>{t.machine}{t.serial ? ` · ${t.serial}` : ''}</td><td>{t.raisedBy}</td><td>{t.status}</td>
                <td className="mono">{t.raisedAt ? fmtStamp(t.raisedAt.min) : ''}</td><td className="mono">{t.raisedAt ? fmtMin(T.asOf - t.raisedAt.min) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
