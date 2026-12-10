import { useMemo, useState } from 'react';
import { fmtDay } from '../lib/model';
import { compareDamage, groupEntries } from '../lib/damage';

const STATUS = {
  ok: ['in', 'Same'],
  sheetmore: ['w', 'Sheet has more'],
  sysmore: ['bad', 'System has more'],
  nosheet: ['bad', 'Not in your sheet'],
  nosystem: ['mute', 'SO not in system report'],
};
const n = v => v.toLocaleString('en-US');
const sum = (rows, f) => rows.reduce((a, r) => a + r[f], 0);

function Totals({ title, sub, label, rows, fmt = x => x }) {
  if (!rows.length) return null;
  const cols = [['damage', 'Damage qty'], ['toSew', 'To sewing'], ['toWash', 'To washing'], ['recv', 'Received back']];
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <h2>{title}</h2>
      <div className="sub">{sub}</div>
      <div className="twrap">
        <table className="sumtable">
          <thead><tr><th className="l">{label}</th>{cols.map(([k, t]) => <th key={k}>{t}</th>)}<th>Still pending</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name}>
                <td className="l">{fmt(r.name)}</td>
                {cols.map(([k, t]) => <td key={k} className="mono" data-l={t}>{n(r[k])}</td>)}
                <td className="mono" data-l="Still pending"><b>{n(r.returned - r.recv)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Damage({ system, manual }) {
  const [only, setOnly] = useState('diff'), [q, setQ] = useState('');
  const entries = manual ? manual.rows : [];
  const R = useMemo(() => compareDamage(system, { rows: entries }), [system, entries]); // eslint-disable-line
  const find = q.trim().toLowerCase();
  const list = R.rows.filter(r => (only === 'all' || r.status !== 'ok') && (!find || `${r.so} ${r.style} ${r.buyer} ${r.colors.join(' ')}`.toLowerCase().includes(find)));
  const defect = sum(system.rows, 'defect'), finIn = sum(system.rows, 'finIn'), reject = sum(system.rows, 'reject');
  const pending = sum(entries, 'returned') - sum(entries, 'recv');
  const matched = R.rows.filter(r => r.entries && r.status === 'ok').length;

  return (
    <>
      <div className="muted" style={{ marginBottom: 10 }}>System report date: {system.to ? fmtDay(system.to) : 'not written'} · {entries.length} line{entries.length === 1 ? '' : 's'} written in your damage sheet</div>
      {!entries.length && <div className="notice">Your damage sheet (damage.xlsx) has no entries yet. Fill it, save it into public/data, and this page compares it with the system report.</div>}
      {R.unmatched.length > 0 && (
        <div className="notice">{R.unmatched.length} line{R.unmatched.length > 1 ? 's have' : ' has'} an SO number that is not in the system report: {R.unmatched.slice(0, 6).map(e => `${e.so || '(blank)'} (${e.tab}, row ${e.rowNo})`).join(', ')}{R.unmatched.length > 6 ? '…' : ''}</div>
      )}

      <div className="kpis">
        <div className="card kpi alert"><small>Finishing defects in system</small><b>{n(defect)}</b><span>{finIn ? ((defect / finIn) * 100).toFixed(1) : '0'}% of pieces that came into finishing</span></div>
        <div className="card kpi warn"><small>Pending in your sheet</small><b>{n(pending)}</b><span>returned but not received back</span></div>
        <div className="card kpi"><small>Difference</small><b>{entries.length ? n(pending - defect) : '–'}</b><span>your sheet minus system</span></div>
        <div className="card kpi"><small>SO numbers that match</small><b>{matched}</b><span>of {R.rows.filter(r => r.entries).length} written in your sheet</span></div>
        <div className="card kpi"><small>Finishing rejected</small><b>{n(reject)}</b><span>pieces, from the system</span></div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h2>Your sheet and the system, by SO number</h2>
        <div className="sub">"System defects" is the Finishing Remaining Defectives Total. "Pending" is what your sheet returned minus what was received back. Biggest difference first.</div>
        <div className="bar2" style={{ marginBottom: 10 }}>
          <input className="search" placeholder="Search SO, style, buyer or colour" value={q} onChange={e => setQ(e.target.value)} />
          <div className="seg" role="group" aria-label="Rows to show">
            <button aria-pressed={only === 'diff'} onClick={() => setOnly('diff')}>Differences only</button>
            <button aria-pressed={only === 'all'} onClick={() => setOnly('all')}>All</button>
          </div>
        </div>
        <div className="twrap">
          <table className="sumtable">
            <thead><tr><th className="l">SO / style</th><th>Finishing in</th><th>Finishing WIP</th><th>Finishing out</th><th>System defects</th><th>Sheet damage</th><th>Received back</th><th>Pending</th><th>Difference</th><th>Result</th></tr></thead>
            <tbody>
              {list.map(r => (
                <tr key={r.key}>
                  <td className="l" title={r.colors.join(', ')}>{r.so}{r.style && <span className="muted"> · {r.style} · {r.buyer}</span>}</td>
                  <td className="mono" data-l="Finishing in">{n(r.finIn)}</td>
                  <td className="mono" data-l="Finishing WIP">{n(r.finWip)}</td>
                  <td className="mono" data-l="Finishing out">{n(r.finOut)}</td>
                  <td className="mono" data-l="System defects"><b>{n(r.defect)}</b></td>
                  <td className="mono" data-l="Sheet damage">{n(r.damage)}</td>
                  <td className="mono" data-l="Received back">{n(r.recv)}</td>
                  <td className="mono" data-l="Pending">{n(r.pending)}</td>
                  <td className="mono" data-l="Difference">{r.diff > 0 ? '+' : ''}{n(r.diff)}</td>
                  <td><span className={'pill ' + STATUS[r.status][0]}>{STATUS[r.status][1]}</span></td>
                </tr>
              ))}
              {!list.length && <tr><td className="l" colSpan={10}><div className="empty">Nothing to show.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <Totals title="By finishing line" sub="From your sheet (one tab per line)." label="Finishing line" rows={groupEntries(entries, 'tab')} />
      <Totals title="By sewing line" sub="Which sewing line the damage went back to." label="Sewing line" rows={groupEntries(entries, 'sewing')} />
      <Totals title="By day" sub="Damage written on each date." label="Date" rows={groupEntries(entries, 'date')} fmt={d => (/^\d{4}-/.test(d) ? fmtDay(d) : d)} />
    </>
  );
}
