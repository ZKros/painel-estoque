import { REPORT_META, REPORT_TYPES, dayKey, type ReportType } from '@painel/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { exportCsv, exportPdf, exportXlsx, formatCell } from '@/lib/export';

const today = new Date();
const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

export function ReportsPage() {
  const [type, setType] = useState<ReportType>('sales');
  const [from, setFrom] = useState(dayKey(firstOfMonth));
  const [to, setTo] = useState(dayKey(today));
  const [exporting, setExporting] = useState<string | null>(null);
  const meta = REPORT_META[type];

  const params = meta.usesPeriod ? { type, from, to } : { type };
  const { data: report, isLoading, error, refetch } = useQuery({
    queryKey: ['report', params],
    queryFn: () => api.reports.get(params),
  });

  const run = async (format: string, fn: () => void | Promise<void>) => {
    setExporting(format);
    try {
      await fn();
    } catch (err) {
      toast.error(`Não foi possível gerar o arquivo: ${err instanceof Error ? err.message : 'erro inesperado'}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <>
      <PageHeader title="Relatórios" description="Visualize na tela e exporte em Excel, CSV ou PDF" />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {REPORT_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            aria-pressed={type === t}
            className={clsx(
              'rounded-xl border bg-white p-4 text-left shadow-sm transition',
              type === t ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-slate-200 hover:border-slate-300',
            )}
          >
            <p className="font-medium text-slate-900">{REPORT_META[t].title}</p>
            <p className="mt-1 text-xs text-slate-500">{REPORT_META[t].description}</p>
          </button>
        ))}
      </div>

      <Card>
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 lg:flex-row lg:items-end lg:justify-between">
          {meta.usesPeriod ? (
            <div className="flex flex-wrap gap-3">
              <Field label="De">{(id) => <Input id={id} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />}</Field>
              <Field label="Até">{(id) => <Input id={id} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />}</Field>
            </div>
          ) : (
            <p className="text-sm text-slate-500">{report?.subtitle}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!report?.rows.length} loading={exporting === 'xlsx'} onClick={() => report && run('xlsx', () => exportXlsx(report))}>
              <FileSpreadsheet className="size-4" /> Excel
            </Button>
            <Button variant="secondary" disabled={!report?.rows.length} loading={exporting === 'csv'} onClick={() => report && run('csv', () => exportCsv(report))}>
              <FileDown className="size-4" /> CSV
            </Button>
            <Button variant="secondary" disabled={!report?.rows.length} loading={exporting === 'pdf'} onClick={() => report && run('pdf', () => exportPdf(report))}>
              <FileText className="size-4" /> PDF
            </Button>
          </div>
        </div>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !report?.rows.length ? (
          <EmptyState title="Nenhum dado para este relatório" description={meta.usesPeriod ? 'Tente outro período.' : undefined} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {report.columns.map((c) => (
                    <Th key={c.key} className={c.type === 'money' || c.type === 'int' ? 'text-right' : ''}>
                      {c.label}
                    </Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.slice(0, 100).map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {report.columns.map((c) => (
                      <Td key={c.key} className={c.type === 'money' || c.type === 'int' ? 'text-right tabular-nums' : ''}>
                        {formatCell(row[c.key], c)}
                      </Td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {report.totals && (
                <tfoot>
                  <tr className="bg-slate-50 font-semibold">
                    {report.columns.map((c) => (
                      <Td key={c.key} className={c.type === 'money' || c.type === 'int' ? 'text-right tabular-nums' : ''}>
                        {formatCell(report.totals![c.key], c)}
                      </Td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </Table>
            <p className="px-4 py-3 text-xs text-slate-500">
              {report.rows.length > 100
                ? `Mostrando 100 de ${report.rows.length} linhas. Os arquivos exportados trazem todas.`
                : `${report.rows.length} ${report.rows.length === 1 ? 'linha' : 'linhas'}`}
            </p>
          </>
        )}
      </Card>
    </>
  );
}
