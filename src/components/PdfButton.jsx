import { useState } from 'react';

// "Download PDF" button: runs make() (which builds and saves the PDF) and shows a message if it fails.
export default function PdfButton({ make, disabled }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    try { await make(); } catch (e) { setErr('Could not make the PDF. Reload the page and try again. (' + e.message + ')'); }
    setBusy(false);
  };
  return (
    <div className="row" style={{ justifyContent: 'flex-end', margin: '0 0 12px' }}>
      {err && <span className="muted" style={{ color: '#d9482b' }}>{err}</span>}
      <button className="btn" onClick={go} disabled={busy || disabled}>{busy ? 'Making PDF…' : 'Download PDF'}</button>
    </div>
  );
}
