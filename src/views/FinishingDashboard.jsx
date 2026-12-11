import useDamageDates from '../components/useDamageDates';
import { fmtDay } from '../lib/model';
import { groupEntries, soKey } from '../lib/damage';

const n = v => v.toLocaleString('en-US');
const sum = (rows, f) => rows.reduce((a, r) => a + r[f], 0);
const day = d => (/^\d{4}-/.test(d) ? `${fmtDay(d)} ${d.slice(0, 4)}` : d);

// Horizontal bars. parts = the stacked pieces of each bar (one part = a plain bar).
function Bars({ title, sub, rows, parts = [{ key: 'v', cls: 'a' }], empty = 'Nothing to show yet.' }) {
  const total = r => parts.reduce((a, p) => a + r[p.key], 0);
  const max = Math.max(1, ...rows.map(total));
  return (
    <div className="card dbcard">
      <h2>{title}</h2>
      <div className="sub">{sub}</div>
      {parts.length > 1 && <div className="dbkey">{parts.map(p => <span key={p.key}><i className={'dbf ' + p.cls} />{p.name}</span>)}</div>}
      {!rows.length && <div className="empty">{empty}</div>}
      {rows.map(r => (
        <div className="dbrow" key={r.label} title={`${r.label}: ${parts.map(p => `${p.name || ''} ${n(r[p.key])}`.trim()).join(', ')}`}>
          <span className="dblab">{r.label}</span>
          <span className="dbtrack">
            {parts.map(p => (r[p.key] > 0 ? <i key={p.key} className={'dbf ' + p.cls} style={{ width: `${(r[p.key] / max) * 100}%` }} /> : null))}
          </span>
          <span className="dbval mono">{parts.map(p => n(r[p.key])).join(' / ')}</span>
        </div>
      ))}
    </div>
  );
}

const bySize = rows => rows.filter(r => r.v > 0).sort((a, b) => b.v - a.v);
function systemTop(rows, field) {
  const m = new Map();
  for (const r of rows) m.set(r[field], (m.get(r[field]) || 0) + r.defect);
  return bySize([...m].map(([label, v]) => ({ label, v }))).slice(0, 10);
}

export default function FinishingDashboard({ system, manual }) {
  const { filter, entries } = useDamageDates(manual);
  const damage = sum(entries, 'damage'), returned = sum(entries, 'returned'), recv = sum(entries, 'recv');
  const finIn = sum(system.rows, 'finIn'), defect = sum(system.rows, 'defect');
  const group = field => groupEntries(entries, field);
  const dmg = field => group(field).map(g => ({ label: g.name, v: g.damage }));
  const state = group('sewing').map(g => ({ label: g.name, recv: g.recv, wait: Math.max(0, g.returned - g.recv) })).filter(r => r.recv || r.wait);
  const topSO = bySize(groupEntries(entries.map(e => ({ ...e, key: e.so ? soKey(e.so) : '(no SO number)' })), 'key').map(g => ({ label: g.name, v: g.damage }))).slice(0, 10);

  return (
    <>
      {filter}
      <div className="kpis">
        <div className="card kpi"><small>Damage in your sheet</small><b>{n(damage)}</b><span>{entries.length} lines written</span></div>
        <div className="card kpi"><small>Returned</small><b>{n(returned)}</b><span>to sewing and washing</span></div>
        <div className="card kpi ok"><small>Received back</small><b>{n(recv)}</b><span>{returned ? Math.round((recv / returned) * 100) : 0}% of returned</span></div>
        <div className="card kpi warn"><small>Still pending</small><b>{n(returned - recv)}</b><span>returned, not received</span></div>
        <div className="card kpi alert"><small>System finishing defects</small><b>{n(defect)}</b><span>{finIn ? ((defect / finIn) * 100).toFixed(1) : '0'}% of finishing input{system.to ? `, ${fmtDay(system.to)}` : ''}</span></div>
      </div>

      <h3 className="dbhead">From your damage sheet</h3>
      <div className="dbgrid">
        <Bars title="Damage by finishing line" sub="Damage qty for each tab of the sheet." rows={dmg('tab')} />
        <Bars title="Damage by sewing line" sub="Damage qty by the sewing line that made it." rows={bySize(dmg('sewing'))} />
        <Bars title="Received and pending by sewing line" sub="Numbers are received / pending." rows={state}
          parts={[{ key: 'recv', cls: 'a', name: 'Received' }, { key: 'wait', cls: 'b', name: 'Pending' }]} />
        <Bars title="Top SO numbers" sub="The 10 SO numbers with the most damage." rows={topSO} />
        <Bars title="Damage by day" sub="Damage qty on each date written in the sheet." rows={group('date').map(g => ({ label: day(g.name), v: g.damage }))} />
      </div>

      <h3 className="dbhead">From the system report</h3>
      <div className="dbgrid">
        <Bars title="Top styles by finishing defects" sub="Finishing Remaining Defectives Total, 10 highest." rows={systemTop(system.rows, 'style')} />
        <Bars title="Finishing defects by buyer" sub="Finishing Remaining Defectives Total." rows={systemTop(system.rows, 'buyer')} />
      </div>
    </>
  );
}
