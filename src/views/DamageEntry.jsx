import { useEffect, useState } from 'react';
import { addEntry, deleteEntry, listEntries, updateEntry } from '../lib/damageStore';
import { fmtDay, todayStr } from '../lib/model';

const FINISHING = ['Line 1', 'Line 2', 'Line 3', 'Line 4', 'Line 5'];
const SEWING = ['101', '102', '104', '105', '106', '108', '109', '201', '202', '203', '204', 'PP', 'Washing'];
const QTY = [['damage', 'Damage qty'], ['toSewing', 'To sewing'], ['toWashing', 'To washing'], ['repair', 'Repair qty'], ['received', 'Received back']];
const blank = () => ({ entryDate: todayStr(), finishingLine: '', sewingLine: '', so: '', damage: '', toSewing: '', toWashing: '', repair: '', received: '', returnedBy: '', receivedBy: '', receivedDate: '', note: '' });
const num = v => Math.max(0, parseInt(v, 10) || 0);
const day = d => (d ? `${fmtDay(d)} ${d.slice(0, 4)}` : '');

export default function DamageEntry() {
  const [list, setList] = useState([]), [f, setF] = useState(blank), [editId, setEditId] = useState(null);
  const [more, setMore] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setErr(''); };
  const load = async () => setList(await listEntries());
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3000); return () => clearTimeout(t); }, [msg]);

  const save = async ev => {
    ev.preventDefault();
    if (!f.finishingLine) return setErr('Choose the finishing line.');
    if (!f.so.trim()) return setErr('Type the SO number.');
    const row = { ...f, so: f.so.trim(), ...Object.fromEntries(QTY.map(([k]) => [k, num(f[k])])) };
    if (!QTY.some(([k]) => row[k] > 0)) return setErr('Write at least one quantity.');
    if (editId) await updateEntry(editId, row); else await addEntry(row);
    setMsg(editId ? 'Changes saved.' : 'Saved.'); setEditId(null);
    // keep the date and finishing line for the next line, clear the rest
    setF({ ...blank(), entryDate: f.entryDate, finishingLine: f.finishingLine }); setMore(false); load();
  };
  const edit = e => { setEditId(e.id); setF({ ...blank(), ...e, ...Object.fromEntries(QTY.map(([k]) => [k, e[k] ? String(e[k]) : ''])) }); setMore(true); scrollTo({ top: 0, behavior: 'smooth' }); };
  const cancel = () => { setEditId(null); setF(blank()); setErr(''); };
  const remove = async e => { if (confirm(`Delete SO ${e.so} (${e.finishingLine}, damage ${e.damage})?`)) { await deleteEntry(e.id); load(); } };
  const download = async () => {
    const XLSX = await import('xlsx');
    const rows = list.map(e => ({ Date: e.entryDate, 'Finishing line': e.finishingLine, 'Sewing line': e.sewingLine, 'SO number': e.so, 'Damage qty': e.damage, 'To sewing': e.toSewing, 'To washing': e.toWashing, 'Repair qty': e.repair, 'Received back': e.received, 'Returned by': e.returnedBy, 'Received by': e.receivedBy, 'Received date': e.receivedDate, Note: e.note }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Damage entries');
    XLSX.writeFile(wb, `damage-entries_${todayStr()}.xlsx`);
  };

  const today = list.filter(e => e.entryDate === f.entryDate);
  const sum = k => today.reduce((a, e) => a + (e[k] || 0), 0);

  return (
    <div className="entrywrap">
      <form className="card entry" onSubmit={save} noValidate>
        <h2>{editId ? 'Change this line' : 'New damage line'}</h2>

        <label className="elab">Date
          <input type="date" value={f.entryDate} onChange={e => set('entryDate', e.target.value)} max={todayStr()} />
        </label>

        <div className="elab">Finishing line</div>
        <div className="chips big" role="group" aria-label="Finishing line">
          {FINISHING.map(l => <button type="button" key={l} aria-pressed={f.finishingLine === l} onClick={() => set('finishingLine', l)}>{l}</button>)}
        </div>

        <div className="elab">Sewing line it goes back to</div>
        <div className="chips" role="group" aria-label="Sewing line">
          {SEWING.map(l => <button type="button" key={l} aria-pressed={f.sewingLine === l} onClick={() => set('sewingLine', f.sewingLine === l ? '' : l)}>{l}</button>)}
        </div>

        <label className="elab">SO number
          <input type="text" inputMode="text" autoComplete="off" placeholder="e.g. 1842 or SO/26/1842.1" value={f.so} onChange={e => set('so', e.target.value)} />
        </label>

        <div className="qgrid">
          {QTY.map(([k, t]) => (
            <label className="elab" key={k}>{t}
              <input type="number" inputMode="numeric" min="0" placeholder="0" value={f[k]} onChange={e => set(k, e.target.value)} />
            </label>
          ))}
        </div>

        <button type="button" className="btn ghost" onClick={() => setMore(m => !m)} aria-expanded={more}>{more ? 'Hide names and note' : 'Add names and note (optional)'}</button>
        {more && (
          <div className="qgrid" style={{ marginTop: 12 }}>
            <label className="elab">Returned by<input type="text" value={f.returnedBy} onChange={e => set('returnedBy', e.target.value)} /></label>
            <label className="elab">Received by<input type="text" value={f.receivedBy} onChange={e => set('receivedBy', e.target.value)} /></label>
            <label className="elab">Received date<input type="date" value={f.receivedDate} onChange={e => set('receivedDate', e.target.value)} /></label>
            <label className="elab wide">Note<input type="text" value={f.note} onChange={e => set('note', e.target.value)} /></label>
          </div>
        )}

        {err && <div className="notice" role="alert" style={{ marginTop: 12, marginBottom: 0 }}>{err}</div>}
        <div className="savebar">
          {editId && <button type="button" className="btn ghost" onClick={cancel}>Cancel</button>}
          <button type="submit" className="btn">{editId ? 'Save changes' : 'Save'}</button>
        </div>
        {msg && <div className="saved" role="status">✓ {msg}</div>}
      </form>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="entryhead">
          <div><h2 style={{ margin: 0 }}>{day(f.entryDate)}</h2><div className="sub" style={{ margin: 0 }}>{today.length} line{today.length === 1 ? '' : 's'} · damage {sum('damage')} · returned {sum('toSewing') + sum('toWashing')} · received {sum('received')}</div></div>
          <button type="button" className="btn ghost" onClick={download} disabled={!list.length}>Download Excel</button>
        </div>
        <div className="fxlist" style={{ marginTop: 12 }}>
          {today.map(e => (
            <div className="fxitem" key={e.id}>
              <div className="fxtop"><b>SO {e.so}</b><span className="pill in">{e.finishingLine}</span></div>
              <div className="fxmeta">{e.sewingLine && <span>Sewing line {e.sewingLine}</span>}{e.returnedBy && <span>Returned by {e.returnedBy}</span>}{e.note && <span>{e.note}</span>}</div>
              <div className="fxnums"><span>Damage <b className="mono">{e.damage}</b></span><span>Sewing <b className="mono">{e.toSewing}</b></span><span>Washing <b className="mono">{e.toWashing}</b></span><span>Repair <b className="mono">{e.repair}</b></span><span>Received <b className="mono">{e.received}</b></span></div>
              <div className="rowbtns"><button type="button" className="btn ghost" onClick={() => edit(e)}>Change</button><button type="button" className="btn ghost danger" onClick={() => remove(e)}>Delete</button></div>
            </div>
          ))}
          {!today.length && <div className="empty">Nothing written for this date yet.</div>}
        </div>
        <p className="muted" style={{ marginTop: 12 }}>For now the lines are saved on this phone only. They will move to the database in the next step.</p>
      </div>
    </div>
  );
}
