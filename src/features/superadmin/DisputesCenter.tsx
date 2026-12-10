import { useCallback, useEffect, useMemo, useState } from 'react';
import { LifeBuoy, RefreshCw, Send, X } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { SaReport } from './types';
import {
  CardHeader,
  EmptyBlock,
  Field,
  LoadingBlock,
  Pill,
  card,
  ghostBtn,
  inputClass,
  microLabel,
  primaryBtn,
  when,
} from './SuperAdminUI';

type StatusFilter = 'all' | 'open' | 'in_review' | 'resolved';

const FILTERS: { id: StatusFilter; label: string; tone: 'mint' | 'rose' | 'amber' | 'slate' }[] = [
  { id: 'all', label: 'All', tone: 'slate' },
  { id: 'open', label: 'Open', tone: 'rose' },
  { id: 'in_review', label: 'In review', tone: 'amber' },
  { id: 'resolved', label: 'Resolved', tone: 'mint' },
];

const STATUS_TONE: Record<string, 'mint' | 'rose' | 'amber' | 'slate'> = {
  open: 'rose',
  in_review: 'amber',
  resolved: 'mint',
  closed: 'slate',
};

interface DisputesCenterProps {
  locationFilter: number | null;
}

export function DisputesCenter({ locationFilter }: DisputesCenterProps) {
  const [reports, setReports] = useState<SaReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [active, setActive] = useState<SaReport | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ reports: SaReport[] }>('/api/super-admin/reports');
      setReports(data.reports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(
    () =>
      reports.filter((report) => {
        if (filter !== 'all' && report.status !== filter) return false;
        if (locationFilter && report.locationId !== locationFilter) return false;
        return true;
      }),
    [reports, filter, locationFilter]
  );

  const counts = useMemo(
    () => ({
      open: reports.filter((r) => r.status === 'open').length,
      in_review: reports.filter((r) => r.status === 'in_review').length,
      resolved: reports.filter((r) => r.status === 'resolved' || r.status === 'closed').length,
    }),
    [reports]
  );

  const applyUpdate = (updated: SaReport) => {
    setReports((rows2) => rows2.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)));
    setActive(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-white">Reports &amp; Disputes</h1>
          <p className="mt-0.5 text-[11.5px] text-zinc-500">
            Driver problems, help requests and booking disputes handled at platform level
          </p>
        </div>
        <button type="button" className={ghostBtn} onClick={() => void load()}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F43F5E]/25 bg-[#F43F5E]/10 px-4 py-3 text-xs text-[#F43F5E]">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => {
          const selected = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                selected
                  ? item.tone === 'rose'
                    ? 'border-[#F43F5E]/30 bg-[#F43F5E]/10 text-[#F43F5E]'
                    : item.tone === 'amber'
                      ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
                      : item.tone === 'mint'
                        ? 'border-[#00E5BE]/25 bg-[#00E5BE]/10 text-[#00E5BE]'
                        : 'border-white/[0.12] bg-white/[0.05] text-zinc-200'
                  : 'border-white/[0.08] text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {item.label}
              {item.id === 'open' && counts.open > 0 && ` (${counts.open})`}
              {item.id === 'in_review' && counts.in_review > 0 && ` (${counts.in_review})`}
              {item.id === 'resolved' && counts.resolved > 0 && ` (${counts.resolved})`}
            </button>
          );
        })}
      </div>

      <section className={`${card} overflow-hidden`}>
        <CardHeader
          title="Disputes & help requests queue"
          subtitle="Open a case to read the driver report and post resolution notes"
          right={<Pill tone="slate">{rows.length} cases</Pill>}
        />
        {loading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyBlock icon={LifeBuoy} title="No cases in this view" hint="New driver reports appear here." />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {rows.map((report) => (
              <li key={report.id}>
                <button
                  type="button"
                  onClick={() => setActive(report)}
                  className="flex w-full flex-wrap items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-white/[0.02]"
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      report.status === 'open'
                        ? 'bg-[#F43F5E]'
                        : report.status === 'in_review'
                          ? 'bg-amber-400'
                          : 'bg-[#00E5BE]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-zinc-600">{report.reportRef}</span>
                      <span className="truncate text-xs font-medium text-white">{report.subject}</span>
                    </div>
                    <div className="truncate text-[10px] text-zinc-500">
                      {report.customerName} · {report.locationName} ·{' '}
                      {report.category.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <Pill tone={STATUS_TONE[report.status] ?? 'slate'}>
                    {report.status.replace(/_/g, ' ')}
                  </Pill>
                  <span className="w-24 shrink-0 text-right text-[10px] text-zinc-600">
                    {when(report.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {active && (
        <ResolutionDrawer report={active} onClose={() => setActive(null)} onUpdated={applyUpdate} />
      )}
    </div>
  );
}

function ResolutionDrawer({
  report,
  onClose,
  onUpdated,
}: {
  report: SaReport;
  onClose: () => void;
  onUpdated: (updated: SaReport) => void;
}) {
  const [status, setStatus] = useState(report.status === 'closed' ? 'resolved' : report.status);
  const [notes, setNotes] = useState(report.resolutionNotes ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ report: SaReport }>(
        `/api/super-admin/reports/${report.id}`,
        { method: 'PATCH', body: { status, resolutionNotes: notes } }
      );
      onUpdated({ ...report, ...res.report, customerName: report.customerName, locationName: report.locationName });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update the report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/[0.08] bg-[#101715]">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="min-w-0">
            <div className="font-mono text-[10px] text-zinc-600">{report.reportRef}</div>
            <h3 className="truncate text-sm font-semibold text-white">{report.subject}</h3>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              {report.customerName} · {report.customerEmail}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-zinc-500 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <Info label="Facility" value={report.locationName} />
            <Info label="Priority" value={report.priority} />
            <Info label="Category" value={report.category.replace(/_/g, ' ')} />
            <Info label="Booking" value={report.bookingId ? `#${report.bookingId}` : 'Not linked'} />
            <Info label="Raised" value={when(report.createdAt)} />
            <Info label="Status" value={report.status.replace(/_/g, ' ')} />
          </div>

          <div>
            <div className={`${microLabel} mb-1.5`}>Driver report</div>
            <p className="rounded-xl border border-white/[0.08] bg-[#141D1B] p-3 text-[11.5px] leading-relaxed text-zinc-300">
              {report.description || 'No description provided.'}
            </p>
          </div>

          <Field label="Status">
            <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="open">Open</option>
              <option value="in_review">In review</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </Field>

          <Field label="Resolution notes">
            <textarea
              className={`${inputClass} min-h-[110px] resize-y`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What did you check and what did you decide?"
            />
          </Field>

          {error && (
            <div className="rounded-lg border border-[#F43F5E]/25 bg-[#F43F5E]/10 px-3 py-2 text-[11px] text-[#F43F5E]">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] p-4">
          <span className={microLabel}>Audit logged</span>
          <button type="button" className={primaryBtn} disabled={busy} onClick={() => void save()}>
            <Send className="h-3.5 w-3.5" /> {busy ? 'Saving…' : 'Post resolution'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-[#141D1B] px-2.5 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-zinc-600">{label}</div>
      <div className="truncate capitalize text-zinc-300">{value}</div>
    </div>
  );
}
