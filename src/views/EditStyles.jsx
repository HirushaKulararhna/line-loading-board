import { useMemo, useState } from 'react';
import { nm } from '../lib/machines';
import { editStyleInPlan } from '../lib/planEdit';
import { norm } from '../lib/model';
import CONFIG from '../config';

const download = (bytes, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

// Add a new style or change an existing one. The numbers are written into the "Layout MC" tab of the plan Excel file.
export default function EditStyles({ M, src }) {
  const [isNew, setIsNew] = useState(false);
  const [key, setKey] = useState('');
  const [product, setProduct] = useState('');
  const [counts, setCounts] = useState({});
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  const found = useMemo(() => M.styles.find(s => norm(s.k) === norm(key)), [M, key]);
  const total = M.machines.reduce((a, m) => a + (Math.max(0, Math.round(Number(counts[m]) || 0))), 0);

  const load = s => { setKey(s.k); setProduct(s.p || ''); setCounts(Object.fromEntries(Object.entries(s.m).map(([k, v]) => [k, String(v)]))); setMsg(null); };
  const pickExisting = v => { setKey(v); const s = M.styles.find(x => norm(x.k) === norm(v)); if (s) load(s); else { setCounts({}); setProduct(''); } };
  const switchMode = n => { setIsNew(n); setKey(''); setProduct(''); setCounts({}); setMsg(null); };

  const problem = !key.trim() ? (isNew ? 'Type the new style name.' : 'Pick a style to change.')
    : isNew && found ? `A style called "${key.trim()}" already exists. Use "Change a style" for it.`
    : !isNew && !found ? 'This style is not in the plan file. Pick one from the list, or use "New style".'
    : total === 0 ? 'Enter at least one machine.' : '';

  const save = async (toFile) => {
    setBusy(true); setMsg(null);
    try {
      const bytes = await src.readBytes();
      const { bytes: out, row } = await editStyleInPlan(bytes, { key: key.trim(), product: product.trim(), counts, isNew }, CONFIG.layoutTab);
      if (toFile) { await src.writeBytes(out); setMsg({ ok: true, text: `Saved into your Excel file (Layout MC, row ${row}). The board updates in a few seconds.` }); }
      else { download(out, 'plan.xlsx'); setMsg({ ok: true, text: 'Downloaded plan.xlsx with your change. Replace your plan file with it.' }); }
      if (isNew) setIsNew(false);
    } catch (e) {
      const busyFile = /NoModification|Access|denied|locked|in use/i.test(e.name + e.message);
      setMsg({ ok: false, text: busyFile ? 'Could not write the file. If it is open in Excel, close it and try again.' : e.message });
    }
    setBusy(false);
  };

  const names = M.machines.filter(m => !find || nm(m).includes(nm(find)));
  const styleList = useMemo(() => M.styles.map(s => s.k), [M]);

  return (
    <>
      {!src.canWrite && (
        <div className="notice">
          To save straight into your Excel file, link the plan file first: click the button below and choose your plan.xlsx (the one in <b>public/data</b>). Use Chrome or Edge on a computer.{' '}
          {src.linkFile && <button className="btn" onClick={src.linkFile}>Pick a file from my computer</button>}<br />
          Until then you can still use <b>Download updated file</b> below.
        </div>
      )}

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="seg" role="group" aria-label="What do you want to do">
          <button aria-pressed={!isNew} onClick={() => switchMode(false)}>Change a style</button>
          <button aria-pressed={isNew} onClick={() => switchMode(true)}>New style</button>
        </div>

        <div className="formgrid">
          <label>Style name
            <input className="search" list="stylelist" value={key} placeholder={isNew ? 'e.g. S-250999' : 'Type or pick a style'} onChange={e => (isNew ? setKey(e.target.value) : pickExisting(e.target.value))} />
            {!isNew && <datalist id="stylelist">{styleList.map(k => <option key={k} value={k} />)}</datalist>}
          </label>
          <label>Product
            <input className="search" value={product} placeholder="e.g. 5 POCKET BASIC" onChange={e => setProduct(e.target.value)} />
          </label>
          {isNew && (
            <label>Copy the numbers from an existing style (optional)
              <select className="search" value="" onChange={e => { const s = M.styles.find(x => x.k === e.target.value); if (s) { setCounts(Object.fromEntries(Object.entries(s.m).map(([k, v]) => [k, String(v)]))); if (!product) setProduct(s.p || ''); } }}>
                <option value="">Start empty</option>
                {M.styles.map(s => <option key={s.k} value={s.k}>{s.k}{s.p ? ` · ${s.p}` : ''}</option>)}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Machines this style needs</h2>
        <div className="sub">How many of each machine one line of this style needs. Leave empty or 0 when it is not used.</div>
        <div className="bar2">
          <input className="search" placeholder="Search machine type" value={find} onChange={e => setFind(e.target.value)} aria-label="Search machine type" />
          <span className="muted">Total machines: <b>{total}</b></span>
        </div>
        <div className="machgrid">
          {names.map(m => (
            <label key={m} className={'mcell' + (Number(counts[m]) > 0 ? ' on' : '')}>
              <span title={m}>{m}</span>
              <input type="number" min="0" step="1" inputMode="numeric" value={counts[m] ?? ''} onChange={e => setCounts({ ...counts, [m]: e.target.value })} />
            </label>
          ))}
          {!names.length && <div className="empty">No machine type matches.</div>}
        </div>

        {problem && <div className="notice" style={{ marginTop: 14, marginBottom: 0 }}>{problem}</div>}
        {msg && <div className={'notice' + (msg.ok ? ' okmsg' : '')} style={{ marginTop: 14, marginBottom: 0 }}>{msg.text}</div>}
        <div className="formbtns">
          <button className="btn" disabled={!!problem || busy || !src.canWrite} onClick={() => save(true)} title={src.canWrite ? '' : 'Link your plan file first (see the note above)'}>{busy ? 'Saving…' : isNew ? 'Add style to Excel' : 'Save changes to Excel'}</button>
          <button className="btn ghost" disabled={!!problem || busy} onClick={() => save(false)}>Download updated file</button>
        </div>
      </div>
    </>
  );
}
