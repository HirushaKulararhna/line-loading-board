import { useState } from 'react';
import DateRange from './DateRange';
import { fmtDay } from '../lib/model';

const full = d => `${fmtDay(d)} ${d.slice(0, 4)}`;

// From / To filter for the damage sheet. Returns the filter box and the lines inside the chosen dates.
export default function useDamageDates(manual) {
  const [f, setF] = useState(''), [t, setT] = useState('');
  const all = manual ? manual.rows : [];
  const dates = [...new Set(all.map(e => e.date).filter(Boolean))].sort();
  if (!dates.length) return { filter: null, entries: all };
  const min = dates[0], max = dates[dates.length - 1], from = f || min, to = t || max;
  const entries = f || t ? all.filter(e => e.date && e.date >= from && e.date <= to) : all;
  const filter = (
    <DateRange from={from} to={to} setFrom={setF} setTo={setT} min={min} max={max}
      onAll={() => { setF(''); setT(''); }} onLast={() => { setF(max); setT(max); }}
      note={`Damage sheet lines from ${full(from)} to ${full(to)}. The system report numbers are totals up to the report date and do not change with these dates.`} />
  );
  return { filter, entries };
}
