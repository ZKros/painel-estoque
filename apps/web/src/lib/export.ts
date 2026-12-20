import { dayKey, formatDate, formatInt, formatMoney, type Report, type ReportColumn, type ReportRow } from '@painel/shared';

function fileName(report: Report, ext: string) {
  const date = dayKey(new Date());
  const base = report.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return `${base}-${date}.${ext}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatCell(value: string | number | undefined, col: ReportColumn): string {
  if (value === undefined || value === '') return '';
  if (typeof value === 'string' && col.type !== 'date') return value;
  switch (col.type) {
    case 'money':
      return formatMoney(Number(value));
    case 'int':
      return formatInt(Number(value));
    case 'date':
      return formatDate(String(value));
    default:
      return String(value);
  }
}

/** CSV com ";" e BOM UTF-8, que é o que o Excel em português abre corretamente. */
export function exportCsv(report: Report) {
  const escape = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const raw = (row: ReportRow, col: ReportColumn) => {
    const v = row[col.key];
    if (v === undefined) return '';
    if (col.type === 'money' && typeof v === 'number') return (v / 100).toFixed(2).replace('.', ',');
    if (col.type === 'date') return formatDate(String(v));
    return String(v);
  };
  const lines = [
    report.columns.map((c) => escape(c.label)).join(';'),
    ...report.rows.map((r) => report.columns.map((c) => escape(raw(r, c))).join(';')),
  ];
  if (report.totals) lines.push(report.columns.map((c) => escape(raw(report.totals!, c))).join(';'));
  download(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), fileName(report, 'csv'));
}

/** Excel de verdade (.xlsx), com números e datas como valores, formatação de moeda e cabeçalho fixo. */
export async function exportXlsx(report: Report) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Gestão de Pedidos';
  const ws = wb.addWorksheet(report.title.slice(0, 31));

  ws.addRow([report.title]).font = { bold: true, size: 14 };
  ws.addRow([report.subtitle]).font = { color: { argb: 'FF64748B' } };
  ws.addRow([]);

  const header = ws.addRow(report.columns.map((c) => c.label));
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
  });
  ws.views = [{ state: 'frozen', ySplit: 4 }];

  const toCell = (row: ReportRow, col: ReportColumn) => {
    const v = row[col.key];
    if (v === undefined) return null;
    if (col.type === 'money' && typeof v === 'number') return v / 100;
    if (col.type === 'date') return new Date(String(v));
    return v;
  };

  for (const row of report.rows) ws.addRow(report.columns.map((c) => toCell(row, c)));
  if (report.totals) ws.addRow(report.columns.map((c) => toCell(report.totals!, c))).font = { bold: true };

  report.columns.forEach((col, i) => {
    const column = ws.getColumn(i + 1);
    if (col.type === 'money') column.numFmt = '"R$" #,##0.00';
    if (col.type === 'date') column.numFmt = 'dd/mm/yyyy';
    column.width = Math.max(col.label.length + 4, col.type === 'text' ? 28 : 14);
  });

  const buffer = await wb.xlsx.writeBuffer();
  download(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName(report, 'xlsx'));
}

export async function exportPdf(report: Report) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const landscape = report.columns.length > 6;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.text(report.title, 40, 48);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`${report.subtitle} · Gerado em ${new Date().toLocaleString('pt-BR')}`, 40, 66);

  const align = (col: ReportColumn) => (col.type === 'text' || col.type === 'date' ? 'left' : 'right');
  autoTable(doc, {
    startY: 84,
    head: [report.columns.map((c) => c.label)],
    body: report.rows.map((r) => report.columns.map((c) => formatCell(r[c.key], c))),
    foot: report.totals ? [report.columns.map((c) => formatCell(report.totals![c.key], c))] : undefined,
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [79, 70, 229] },
    footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: 'bold' },
    // Alinha cabeçalho, corpo e totais da mesma forma: números à direita.
    didParseCell: (cell) => {
      const col = report.columns[cell.column.index];
      if (col) cell.cell.styles.halign = align(col);
    },
  });

  // Numeração no fim, quando o total de páginas já é conhecido.
  const pages = doc.getNumberOfPages();
  const { width, height } = doc.internal.pageSize;
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Página ${i} de ${pages}`, width - 40, height - 20, { align: 'right' });
  }

  doc.save(fileName(report, 'pdf'));
}
