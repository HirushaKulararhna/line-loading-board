import { useState } from 'react';
import useDamageDates from '../components/useDamageDates';
import DamageDrawer from '../components/DamageDrawer';
import { fmtDay } from '../lib/model';
import { groupEntries, soKey } from '../lib/damage';

const n = v => v.toLocaleString('en-US');
const sum = (rows, f) => rows.reduce((a, r) => a + r[f], 0);
const day = d => (/^\d{4}-/.test(d) ? `${fmtDay(d)} ${d.slice(0, 4)}` : d);
const left = g => Math.max(0, g.returned - g.recv);

// One clickable tile: name, big pending number, progress bar of received / returned.
function Tile({ g, label, onOpen, first = 'Damage', firstVal = g.damage }) {
  const pct = g.returned ? Math.round((g.recv / g.returned) * 100) : 0, p = left(g);
  return (
    <button className={'fxtile ' + (p ? 'hot' : 'done')} onClick={onOpen} title="Click to see the lines">
      <span className="fxname">{label}</span>
      <span className="fxbig mono">{n(p)}</span>
      <span className="fxsmall">{p ? 'pending' : g.returned ? 'all received' : 'nothing returned'}</span>
      <span className="fxbar"><i style={{ width: `${pct}%` }} /></span>
      <span className="fxfoot mono"><span>{first} {n(firstVal)}</span><span>{pct}% back</span></span>
    </button>
  );
}

const bySize = rows => rows.filter(r => r.v > 0).sort((a, b) => b.v - a.v);
function systemTop(rows, field) {
  const m = new Map();
  for (const r of rows) m.set(r[field], (m.get(r[field]) || 0) + r.defect);
  return bySize([...m].map(([label, v]) => ({ label, v }))).slice(0, 10);
}
function TopList({ title, sub, rows }) {
  const max = Math.max(1, ...rows.map(r => r.v));
  return (
    <div className="card fxcard">
      <h2>{title}</h2><div className="sub">{sub}</div>
      {rows.map(r => (
        <div className="fxrow" key={r.label}>
          <span className="fxrl" title={r.label}>{r.label}</span>
          <span className="fxrt"><i style={{ width: `${(r.v / max) * 100}%` }} /></span>
          <b className="mono">{n(r.v)}</b>
        </div>
      ))}
    </div>
  );
}

export default function FinishingDashboard({ system, manual }) {
  const { filter, entries } = useDamageDates(manual);
  const [open, setOpen] = useState(null);
  const damage = sum(entries, 'damage'), returned = sum(entries, 'returned'), recv = sum(entries, 'recv');
  const pending = Math.max(0, returned - recv), pct = returned ? Math.round((recv / returned) * 100) : 0;
  const defect = sum(system.rows, 'defect');
  const group = field => groupEntries(entries, field);
  const lines = group('tab'), days = group('date');
  // sewing lines: only those that got something back, and not the lines with no name
  const sewing = group('sewing').filter(g => g.name !== '(blank)' && g.returned > 0).sort((a, b) => left(b) - left(a));
  const soEntries = entries.map(e => ({ ...e, key: e.so ? soKey(e.so) : '(no SO number)' }));
  const topSO = groupEntries(soEntries, 'key').sort((a, b) => b.damage - a.damage).slice(0, 10);
  const maxSO = Math.max(1, ...topSO.map(g => g.damage)), maxDay = Math.max(1, ...days.map(g => g.damage));
  const pick = (title, sub, f) => () => setOpen({ title, sub, rows: soEntries.filter(f) });

  return (
    <>
      {filter}

      <div className="fxhero">
        <div className="card fxring">
          <div className="ring" style={{ '--p': pct }}><b className="mono">{pct}%</b></div>
          <div><h2>Received back</h2><div className="sub" style={{ margin: 0 }}>{n(recv)} of {n(returned)} returned pieces are back</div></div>
        </div>
        <div className="kpis" style={{ marginBottom: 0 }}>
          <div className="card kpi"><small>Damage</small><b>{n(damage)}</b><span>{entries.length} lines in your sheet</span></div>
          <div className="card kpi"><small>Returned</small><b>{n(returned)}</b><span>to sewing and washing</span></div>
          <div className="card kpi warn"><small>Still pending</small><b>{n(pending)}</b><span>returned, not received</span></div>
          <div className="card kpi alert"><small>System defects</small><b>{n(defect)}</b><span>{system.to ? `up to ${fmtDay(system.to)}` : 'system report'}</span></div>
        </div>
      </div>

      {!entries.length && <div className="notice">No lines in the damage sheet for these dates.</div>}

      {lines.length > 0 && <>
        <h3 className="dbhead">Finishing lines <span className="muted">· click a line to see its lines</span></h3>
        <div className="fxgrid">
          {lines.map(g => <Tile key={g.name} g={g} label={g.name} onOpen={pick(`Finishing ${g.name}`, 'All lines written on this finishing line', e => e.tab === g.name)} />)}
        </div>
      </>}

      {sewing.length > 0 && <>
        <h3 className="dbhead">Sewing lines <span className="muted">· damage that went back · most pending first</span></h3>
        <div className="fxgrid">
          {sewing.map(g => <Tile key={g.name} g={g} label={g.name} first="Returned" firstVal={g.returned} onOpen={pick(`Sewing line ${g.name}`, 'Damage that went back to this sewing line', e => (e.sewing || '(blank)') === g.name)} />)}
        </div>
      </>}

      <div className="fxtwo">
        {days.length > 0 && (
          <div className="card fxcard">
            <h2>Damage by day</h2><div className="sub">Click a day to see it.</div>
            <div className="fxcols">
              {days.map(g => (
                <button key={g.name} className="fxcol" onClick={pick(day(g.name), 'Lines written on this day', e => (e.date || '(blank)') === g.name)} title={`${day(g.name)}: ${n(g.damage)}`}>
                  <b className="mono">{n(g.damage)}</b><span style={{ height: `${Math.max(4, (g.damage / maxDay) * 100)}%` }} /><em>{/^\d{4}-/.test(g.name) ? fmtDay(g.name) : g.name}</em>
                </button>
              ))}
            </div>
          </div>
        )}
        {topSO.length > 0 && (
          <div className="card fxcard">
            <h2>Top 10 SO numbers</h2><div className="sub">Most damage. Click one to see its lines.</div>
            {topSO.map(g => (
              <button className="fxrow clickable" key={g.name} onClick={pick(`SO ${g.name}`, 'All lines for this SO number', e => e.key === g.name)}>
                <span className="fxrl" title={g.name}>{g.name}</span>
                <span className="fxrt"><i style={{ width: `${(g.damage / maxSO) * 100}%` }} /></span>
                <b className="mono">{n(g.damage)}</b>
              </button>
            ))}
          </div>
        )}
      </div>

      <h3 className="dbhead">From the system report</h3>
      <div className="fxtwo">
        <TopList title="Top styles by finishing defects" sub="10 highest." rows={systemTop(system.rows, 'style')} />
        <TopList title="Finishing defects by buyer" sub="Biggest first." rows={systemTop(system.rows, 'buyer')} />
      </div>

      {open && <DamageDrawer title={open.title} sub={open.sub} entries={open.rows} system={system} onClose={() => setOpen(null)} />}
    </>
  );
}
