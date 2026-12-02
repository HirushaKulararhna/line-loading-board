import { useState } from 'react';
import { nm } from '../lib/machines';

const lineName = n => (/^\d+$/.test(n) ? `Line ${n}` : n);
const FIELDS = ['need', 'owned', 'rented', 'usable', 'short', 'extra'];
const HEADS = ['Required', 'Purchased', 'Rented', 'Total we have', 'Need more', 'Extra'];
const totals = rows => Object.fromEntries(FIELDS.map(f => [f, rows.reduce((a, r) => a + r[f], 0)]));

const Cells = ({ r, unknown }) => FIELDS.map((f, i) => (
  <td key={f} className="mono" data-l={HEADS[i]}>
    {f === 'short' ? (unknown ? <span className="pill w">name not found</span> : r.short ? <span className="pill bad">{r.short}</span> : '0')
      : f === 'extra' ? (r.extra ? <span className="pill in">{r.extra}</span> : '0')
        : f === 'need' ? <b>{r.need}</b> : r[f]}
  </td>
));

// Required vs registered machines for each line: all lines together, or one line by machine sub-category.
export default function LineRequirement({ cards }) {
  const planned = cards.filter(c => c.s.planned);
  const [pick, setPick] = useState('');
  const [q, setQ] = useState('');
  const one = planned.find(c => c.name === pick);
  const match = r => !q.trim() || nm(r.name).includes(nm(q));
  const rows = one
    ? one.s.rows.filter(r => (r.need > 0 || r.usable > 0) && match(r)).sort((a, b) => b.short - a.short || b.need - a.need || b.usable - a.usable)
    : planned.map(c => ({ key: c.name, ...totals(c.s.rows.filter(match)) })).filter(r => !q.trim() || r.need || r.usable);
  const t = totals(rows);
  if (!planned.length) return null;
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="row">
        <div>
          <h2>Machine requirement {one ? `on ${lineName(one.name)}` : 'by line'}</h2>
          <div className="sub">"Required" is the most machines of a type the plan uses on one day in the chosen dates. {one ? '' : 'Pick a line to see each machine sub-category. Extra machines of one type do not cover a shortage of another.'}</div>
        </div>
      </div>
      <div className="lrbar">
        <div className="lrchips" role="group" aria-label="Choose a line">
          <button className="lrchip" aria-pressed={!one} onClick={() => setPick('')}>All lines</button>
          {planned.map(c => <button key={c.name} className="lrchip" aria-pressed={one === c} onClick={() => setPick(c.name)}>{lineName(c.name)}</button>)}
        </div>
        <div className="lrsearch">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search machine sub-category" aria-label="Search machine sub-category" />
          {q && <button onClick={() => setQ('')} aria-label="Clear search">✕</button>}
        </div>
      </div>
      <div className="twrap">
        <table className="sumtable">
          <thead><tr><th className="l">{one ? 'Machine sub-category' : 'Line'}</th>{HEADS.map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.key}>
                <td className="l" title={one ? r.name : lineName(r.key)}>{one ? r.name : <button className="btn ghost linkbtn" onClick={() => setPick(r.key)}>{lineName(r.key)}</button>}</td>
                <Cells r={r} unknown={one && r.need > 0 && !r.known} />
              </tr>
            ))}
            {!rows.length && <tr><td className="l" colSpan={7}><div className="empty">{q.trim() ? 'No machine sub-category matches.' : 'Nothing planned and no machines on this line.'}</div></td></tr>}
          </tbody>
          <tfoot><tr><td className="l">Total</td><Cells r={t} /></tr></tfoot>
        </table>
      </div>
    </div>
  );
}
