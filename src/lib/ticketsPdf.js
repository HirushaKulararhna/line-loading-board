// PDFs for the three Breakdown tickets pages. jsPDF is loaded only when a button is clicked.
import { dt, fmtDay, todayStr, ymd } from './model';
import { approvals, fmtMin, fmtStamp, hours, mechanicHours, waiting } from './tickets';

const BLUE = [43, 58, 140], LINE = [217, 220, 234];
const nameOf = s => s || 'Not known';

async function start(title, sub) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold').setFontSize(16).text(title, 8, 13);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90).text(`${sub}  |  made ${todayStr()}`, 8, 19);
  return { doc, autoTable, y: 24 };
}
const heading = (S, text) => {
  const { doc } = S;
  if (S.y > 185) { doc.addPage(); S.y = 14; }
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(30).text(text, 8, S.y + 4);
  S.y += 7;
};
const table = (S, opts) => {
  S.autoTable(S.doc, {
    startY: S.y, margin: { left: 8, right: 8, top: 10, bottom: 10 }, theme: 'grid', rowPageBreak: 'avoid',
    styles: { fontSize: 8, cellPadding: 1.3, valign: 'middle', lineColor: LINE, lineWidth: 0.15 },
    headStyles: { fillColor: BLUE, textColor: 255 }, footStyles: { fillColor: [232, 234, 246], textColor: 20, fontStyle: 'bold' },
    ...opts,
  });
  S.y = S.doc.lastAutoTable.finalY + 8;
};
const finish = (S, file) => {
  const { doc } = S, pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) doc.setPage(p), doc.setFontSize(8).setTextColor(130).text(`Page ${p} of ${pages}`, 289, 205, { align: 'right' });
  doc.save(file);
};
const kpiLine = (S, items) => { S.doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(30).text(items.join('     '), 8, S.y + 3); S.y += 9; };

/* ---------- Mechanic hours: yesterday only (hours worked and tickets per mechanic) ---------- */
export async function downloadMechanicsPdf({ T }) {
  const y = dt(todayStr()); y.setDate(y.getDate() - 1);
  const day = ymd(y);
  const H = mechanicHours(T.tickets, day, day);
  const S = await start('Mechanic hours', `${fmtDay(day)} ${day.slice(0, 4)} (yesterday)`);
  kpiLine(S, [`Mechanics: ${H.rows.length}`, `Tickets: ${H.tickets}`, `Total hours: ${hours(H.total)}`]);
  table(S, {
    head: [['Mechanic', 'Hours worked', 'Tickets']],
    body: H.rows.length ? H.rows.map(r => [r.name, hours(r.total), r.tickets]) : [[{ content: 'No repairs finished on this day. Check that the ticket report includes this date.', colSpan: 3 }]],
    foot: [['All mechanics', hours(H.total), H.tickets]],
    showFoot: 'lastPage', tableWidth: 140,
    columnStyles: { 0: { cellWidth: 80 }, 1: { halign: 'center' }, 2: { halign: 'center' } },
    headStyles: { fillColor: BLUE, textColor: 255, halign: 'center' },
    didParseCell: h => { if (h.column.index === 0) h.cell.styles.halign = 'left'; },
  });
  const top = T.tickets.filter(t => t.mechanic && t.repairEnd && t.repairEnd.date === day).sort((a, b) => b.repairMin - a.repairMin).slice(0, 5);
  if (top.length) {
    heading(S, '5 tickets that took the longest');
    table(S, {
      head: [['Mechanic', 'Ticket', 'Machine type', 'Serial', 'Line', 'Repair time', 'Finished']],
      body: top.map(t => [t.mechanic + (t.mechGuess ? ' (waiting approval)' : ''), t.id, t.machine, t.serial || '-', t.line, fmtMin(t.repairMin), fmtStamp(t.repairEnd.min)]),
      columnStyles: { 0: { cellWidth: 45 }, 2: { cellWidth: 70 } },
    });
  }
  finish(S, `mechanic-hours_${day}.pdf`);
}

/* ---------- Waiting for approval ---------- */
export async function downloadWaitingPdf({ T }) {
  const W = waiting(T);
  const S = await start('Waiting for approval', `Repaired tickets that a supervisor has not approved  |  counted up to ${fmtStamp(T.asOf)}`);
  kpiLine(S, [`Waiting for approval: ${W.pending.length}`, `Waiting the longest: ${W.pending.length ? fmtMin(W.longest) : '-'}`, `Not repaired yet: ${W.notRepaired}`]);
  if (W.sups.length) {
    heading(S, 'Which supervisor has not approved');
    table(S, {
      head: [['Supervisor', 'Line no', 'Tickets waiting', 'Waiting the longest']],
      body: W.sups.map(s => [nameOf(s.name), s.lines, s.n, fmtMin(s.longest)]),
    });
    heading(S, 'All tickets waiting');
    table(S, {
      head: [['Ticket', 'Supervisor', 'Line no', 'Machine', 'Mechanic', 'Repair finished', 'Waiting']],
      body: W.pending.map(t => [t.id, nameOf(t.supervisor), t.line, t.machine + (t.serial ? ` - ${t.serial}` : ''), t.mechanic || '-', t.repairEnd ? fmtStamp(t.repairEnd.min) : '-', fmtMin(t.waitMin)]),
    });
  } else {
    S.doc.setFontSize(11).setTextColor(30).text('Every repaired ticket has been approved.', 8, S.y + 4);
  }
  finish(S, `waiting-for-approval_${todayStr()}.pdf`);
}

/* ---------- Approval time ---------- */
export async function downloadApprovalsPdf({ T, from, to }) {
  const A = approvals(T.tickets, from, to);
  const waitingN = T.tickets.filter(x => x.status === 'Pending for Approval').length;
  const S = await start('Approval time', `Tickets whose repair finished ${fmtDay(from)} to ${fmtDay(to)}`);
  kpiLine(S, [`Tickets approved: ${A.done.length}`, `Average approval time: ${A.done.length ? fmtMin(A.avg) : '-'}`, `Slowest approval: ${A.done.length ? fmtMin(A.longest) : '-'}`, `Not approved yet: ${waitingN}`]);
  heading(S, 'Approval time by supervisor (slowest average first)');
  table(S, {
    head: [['Supervisor', 'Line no', 'Tickets approved', 'Average time', 'Slowest']],
    body: A.sups.length ? A.sups.map(s => [s.name, s.lines, s.n, fmtMin(s.avg), fmtMin(s.longest)]) : [[{ content: 'No approved tickets in these dates.', colSpan: 5 }]],
  });
  if (A.slowest.length) {
    heading(S, '10 slowest approvals');
    table(S, {
      head: [['Ticket', 'Supervisor', 'Line no', 'Machine', 'Repair finished', 'Approval time']],
      body: A.slowest.map(x => [x.id, x.approver, x.line, x.machine + (x.serial ? ` - ${x.serial}` : ''), x.repairEnd ? fmtStamp(x.repairEnd.min) : '-', fmtMin(x.approvalMin)]),
    });
  }
  finish(S, `approval-time_${from}_to_${to}.pdf`);
}
