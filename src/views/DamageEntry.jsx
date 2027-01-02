import { useEffect, useMemo, useState } from 'react';
import { addEntry, deleteEntry, listEntries, updateEntry } from '../lib/damageStore';
import { fmtDay, todayStr } from '../lib/model';

// The tabs of damage.xlsx: one finishing line each, with the name written at the top of the tab
const LINES = [['Line 1', 'DT 1'], ['Line 2', 'DT 2'], ['Line 3', 'DT 3'], ['Line 4', 'LT 1'], ['Line 5', 'LT 2']];
const SEWING = ['101', '102', '104', '105', '106', '108', '109', '201', '202', '203', '204', 'PP'];
const NUM = ['damage', 'toSewing', 'toWashing', 'repair', 'recvSewing', 'recvWashing'];
const LAST = 'damage-entry-last';
const num = v => Math.max(0, parseInt(v, 10) || 0);
const short = d => (d ? fmtDay(d) : '');
const blank = keep => ({
  entryDate: todayStr(), finishingLine: 'Line 1', sewingLine: '', so: '', damage: '', toSewing: '', toWashing: '', repair: '',
  recvSewing: '', recvWashing: '', returnedBy: '', receivedBy: '', receivedDate: '', ...keep,
});
const remembered = () => { try { return JSON.parse(localStorage.getItem(LAST) || '{}'); } catch { return {}; } };

export default function DamageEntry() {
  const [all, setAll] = useState([]), [f, setF] = useState(() => blank(remembered())), [editId, setEditId] = useState(null);
  const [repairTouched, setRepairTouched] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const load = async () => setAll(await listEntries());
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 2500); return () => clearTimeout(t); }, [msg]);

  // the sheet rule: Repair qty = Damage qty - what goes back to sewing and washing (until you type your own)
  const set = (k, v) => setF(p => {
    const n = { ...p, [k]: v };
    if (!repairTouched && ['damage', 'toSewing', 'toWashing'].includes(k)) {
      const r = num(n.damage) - num(n.toSewing) - num(n.toWashing);
      n.repair = n.damage === '' ? '' : String(Math.max(0, r));
    }
    return n;
  });
  const setRepair = v => { setRepairTouched(true); setF(p => ({ ...p, repair: v })); };
  const clearMsg = () => setErr('');

  const mine = useMemo(() => all.filter(e => e.finishingLine === f.finishingLine), [all, f.finishingLine]);
  const label = (LINES.find(l => l[0] === f.finishingLine) || [])[1] || '';

  const save = async ev => {
    ev.preventDefault();
    if (!f.so.trim()) return setErr('Type the SO No.');
    if (!num(f.damage)) return setErr('Type the Damage Qty.');
    const row = { ...f, so: f.so.trim(), ...Object.fromEntries(NUM.map(k => [k, num(f[k])])) };
    if (row.toSewing + row.toWashing > row.damage) return setErr('Return to sewing + washing is more than the Damage Qty.');
    if (editId) await updateEntry(editId, row); else await addEntry(row);
    // remember the things that stay the same for the next row
    const keep = { entryDate: f.entryDate, finishingLine: f.finishingLine, sewingLine: f.sewingLine, returnedBy: f.returnedBy, receivedBy: f.receivedBy };
    localStorage.setItem(LAST, JSON.stringify({ finishingLine: f.finishingLine, returnedBy: f.returnedBy, receivedBy: f.receivedBy }));
    setMsg(editId ? 'Changes saved' : 'Row added'); setEditId(null); setRepairTouched(false); setF(blank(keep)); load();
  };
  const edit = e => { setEditId(e.id); setRepairTouched(true); setErr(''); setF({ ...blank(), ...e, ...Object.fromEntries(NUM.map(k => [k, e[k] ? String(e[k]) : ''])) }); scrollTo({ top: 0, behavior: 'smooth' }); };
  const cancel = () => { setEditId(null); setRepairTouched(false); setF(blank({ finishingLine: f.finishingLine, entryDate: f.entryDate })); setErr(''); };
  const remove = async () => { if (editId && confirm('Delete this row?')) { await deleteEntry(editId); cancel(); load(); } };
  const pickLine = l => { setF(p => ({ ...p, finishingLine: l })); if (editId) cancel(); };
  const sameAsReturned = () => setF(p => ({ ...p, recvSewing: p.toSewing, recvWashing: p.toWashing, receivedBy: p.receivedBy || p.returnedBy, receivedDate: p.receivedDate || todayStr() }));

  // Downloads a file in the same layout as damage.xlsx (a tab per finishing line), so it can replace public/data/damage.xlsx
  const download = async () => {
    const XLSX = await import('xlsx');
    const serial = d => (d ? (Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5 : '');
    const wb = XLSX.utils.book_new();
    for (const [tab, name] of LINES) {
      const rows = all.filter(e => e.finishingLine === tab);
      const aoa = [['DAMAGE RETURN TO SEWING AND WASHING'], ['FINISHING LINE:', '', name], [],
        ['Date', 'Sewing Line', 'SO No', 'Damage Qty', 'Return to Sewing', 'Return to washing', 'Repair Qty', 'Received Qty by Sewing', 'Received Qty by washing', 'Return name', 'Return Signature', 'Received name', 'Received Signature', 'Date'],
        ...rows.map(e => [serial(e.entryDate), /^\d+$/.test(e.sewingLine) ? +e.sewingLine : e.sewingLine, /^\d+(\.\d+)?$/.test(e.so) ? +e.so : e.so,
          e.damage || '', e.toSewing || '', e.toWashing || '', e.repair || '', e.recvSewing || '', e.recvWashing || '', e.returnedBy, '', e.receivedBy, '', serial(e.receivedDate)])];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      rows.forEach((e, i) => { for (const c of ['A', 'N']) { const cell = ws[`${c}${5 + i}`]; if (cell && typeof cell.v === 'number') cell.z = 'dd/mm/yyyy'; } });
      ws['!cols'] = [12, 12, 10, 12, 14, 14, 11, 16, 16, 14, 12, 14, 12, 12].map(wch => ({ wch }));
      XLSX.utils.book_append_sheet(wb, ws, tab);
    }
    XLSX.writeFile(wb, `damage_${todayStr()}.xlsx`);
  };

  const tot = k => mine.reduce((a, e) => a + (e[k] || 0), 0);
  const fld = (k, t, props = {}) => (
    <label className="elab">{t}
      <input type="number" inputMode="numeric" min="0" placeholder="0" value={f[k]} onChange={e => { clearMsg(); set(k, e.target.value); }} {...props} />
    </label>
  );

  return (
    <div className="entrywrap">
      <div className="chips big tabs" role="group" aria-label="Finishing line">
        {LINES.map(([l, n]) => <button type="button" key={l} aria-pressed={f.finishingLine === l} onClick={() => pickLine(l)}><span>{n}</span><small>{l}</small></button>)}
      </div>

      <form className="card entry" onSubmit={save} noValidate>
        <div className="entryhead">
          <h2 style={{ margin: 0 }}>{editId ? 'Change this row' : `New row · ${label}`}</h2>
          {editId && <button type="button" className="btn ghost danger" onClick={remove}>Delete</button>}
        </div>

        <div className="qgrid">
          <label className="elab">Date<input type="date" value={f.entryDate} max={todayStr()} onChange={e => setF(p => ({ ...p, entryDate: e.target.value }))} /></label>
          <label className="elab">SO No<input type="text" inputMode="text" autoComplete="off" placeholder="e.g. 1842" value={f.so} onChange={e => { clearMsg(); setF(p => ({ ...p, so: e.target.value })); }} /></label>
        </div>

        <div className="elab">Sewing Line</div>
        <div className="chips" role="group" aria-label="Sewing line">
          {SEWING.map(l => <button type="button" key={l} aria-pressed={f.sewingLine === l} onClick={() => setF(p => ({ ...p, sewingLine: p.sewingLine === l ? '' : l }))}>{l}</button>)}
        </div>

        <div className="fsec">Damage</div>
        <div className="qgrid">
          {fld('damage', 'Damage Qty')}
          {fld('repair', 'Repair Qty', { onChange: e => setRepair(e.target.value) })}
          {fld('toSewing', 'Return to Sewing')}
          {fld('toWashing', 'Return to washing')}
        </div>

        <div className="fsec">Received back <button type="button" className="linkbtn" onClick={sameAsReturned}>same as returned</button></div>
        <div className="qgrid">
          {fld('recvSewing', 'Received Qty by Sewing')}
          {fld('recvWashing', 'Received Qty by washing')}
        </div>

        <div className="fsec">Names</div>
        <div className="qgrid">
          <label className="elab">Return name<input type="text" value={f.returnedBy} onChange={e => setF(p => ({ ...p, returnedBy: e.target.value }))} /></label>
          <label className="elab">Received name<input type="text" value={f.receivedBy} onChange={e => setF(p => ({ ...p, receivedBy: e.target.value }))} /></label>
          <label className="elab">Received date<input type="date" value={f.receivedDate} max={todayStr()} onChange={e => setF(p => ({ ...p, receivedDate: e.target.value }))} /></label>
        </div>

        {err && <div className="notice" role="alert" style={{ marginBottom: 0 }}>{err}</div>}
        <div className="savebar">
          {editId && <button type="button" className="btn ghost" onClick={cancel}>Cancel</button>}
          <button type="submit" className="btn">{editId ? 'Save changes' : 'Add row'}</button>
        </div>
        {msg && <div className="saved" role="status">✓ {msg}</div>}
      </form>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="entryhead">
          <div><h2 style={{ margin: 0 }}>{label} · {f.finishingLine}</h2><div className="sub" style={{ margin: 0 }}>{mine.length} row{mine.length === 1 ? '' : 's'} · tap a row to change it</div></div>
          <button type="button" className="btn ghost" onClick={download} disabled={!all.length}>Download damage.xlsx</button>
        </div>
        <div className="twrap" style={{ marginTop: 12 }}>
          <table className="left sheet">
            <thead><tr><th>Date</th><th>Sewing</th><th>SO No</th><th>Damage</th><th>To sewing</th><th>To wash</th><th>Repair</th><th>Rec. sewing</th><th>Rec. wash</th><th>Return name</th><th>Received name</th><th>Rec. date</th></tr></thead>
            <tbody>
              {[...mine].reverse().map(e => (
                <tr key={e.id} onClick={() => edit(e)} className={'tap' + (editId === e.id ? ' on' : '')}>
                  <td>{short(e.entryDate)}</td><td>{e.sewingLine}</td><td className="mono">{e.so}</td><td className="mono"><b>{e.damage}</b></td>
                  <td className="mono">{e.toSewing || ''}</td><td className="mono">{e.toWashing || ''}</td><td className="mono">{e.repair || ''}</td>
                  <td className="mono">{e.recvSewing || ''}</td><td className="mono">{e.recvWashing || ''}</td><td>{e.returnedBy}</td><td>{e.receivedBy}</td><td>{short(e.receivedDate)}</td>
                </tr>
              ))}
              {!mine.length && <tr><td colSpan={12}><div className="empty">No rows yet for {label}.</div></td></tr>}
            </tbody>
            {mine.length > 0 && <tfoot><tr><td>Total</td><td /><td /><td className="mono">{tot('damage')}</td><td className="mono">{tot('toSewing')}</td><td className="mono">{tot('toWashing')}</td><td className="mono">{tot('repair')}</td><td className="mono">{tot('recvSewing')}</td><td className="mono">{tot('recvWashing')}</td><td /><td /><td /></tr></tfoot>}
          </table>
        </div>
        <p className="muted" style={{ marginTop: 12 }}>For now the rows are saved on this phone only. "Download damage.xlsx" gives the same sheet (a tab for each line). The database comes in the next step.</p>
      </div>
    </div>
  );
}
