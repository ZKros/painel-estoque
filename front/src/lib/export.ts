import type { Cell, Row } from 'write-excel-file/browser';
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

/**
 * Texto que começa com = + - @ (ou tab/CR) é interpretado como fórmula pelo Excel.
 * Um cliente chamado `=HYPERLINK(...)` viraria um link malicioso no relatório
 * ("CSV injection"). O apóstrofo na frente faz o Excel tratar como texto.
 */
export function neutralizeFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/** CSV com ";" e BOM UTF-8, que é o que o Excel em português abre corretamente. */
export function exportCsv(report: Report) {
  const escape = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const raw = (row: ReportRow, col: ReportColumn) => {
    const v = row[col.key];
    if (v === undefined) return '';
    if (col.type === 'money' && typeof v === 'number') return (v / 100).toFixed(2).replace('.', ',');
    if (col.type === 'date') return formatDate(String(v));
    if (typeof v === 'number') return String(v);
    return neutralizeFormula(String(v));
  };
  const lines = [
    report.columns.map((c) => escape(c.label)).join(';'),
    ...report.rows.map((r) => report.columns.map((c) => escape(raw(r, c))).join(';')),
  ];
  if (report.totals) lines.push(report.columns.map((c) => escape(raw(report.totals!, c))).join(';'));
  download(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), fileName(report, 'csv'));
}

/**
 * Excel de verdade (.xlsx), com números e datas como valores, formato de moeda e cabeçalho fixo.
 * Textos são gravados como texto (nunca como fórmula), então não há injeção de fórmula aqui.
 */
export async function exportXlsx(report: Report) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const formatFor = (col: ReportColumn) => (col.type === 'money' ? '"R$" #,##0.00' : col.type === 'date' ? 'dd/mm/yyyy' : undefined);
  const toCell = (row: ReportRow, col: ReportColumn, bold = false): Cell => {
    const v = row[col.key];
    const style = { fontWeight: bold ? ('bold' as const) : undefined, format: formatFor(col) };
    if (v === undefined || v === '') return null;
    if (col.type === 'money' && typeof v === 'number') return { ...style, value: v / 100, type: Number };
    if (col.type === 'date') return { ...style, value: new Date(String(v)), type: Date };
    if (typeof v === 'number') return { ...style, value: v, type: Number };
    return { ...style, value: String(v), type: String };
  };

  const rows: Row[] = [
    [{ value: report.title, fontWeight: 'bold', fontSize: 14 }],
    [{ value: report.subtitle, textColor: '#64748B' }],
    [],
    report.columns.map((c): Cell => ({ value: c.label, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: '#4F46E5' })),
    ...report.rows.map((r) => report.columns.map((c) => toCell(r, c))),
    ...(report.totals ? [report.columns.map((c) => toCell(report.totals!, c, true))] : []),
  ];

  const blob = await writeXlsxFile(rows, {
    sheet: report.title.slice(0, 31),
    stickyRowsCount: 4,
    columns: report.columns.map((col) => ({ width: Math.max(col.label.length + 4, col.type === 'text' ? 28 : 14) })),
  }).toBlob();
  download(blob, fileName(report, 'xlsx'));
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
