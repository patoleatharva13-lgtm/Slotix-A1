import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Camera,
  CircleAlert,
  IndianRupee,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { SaOverview } from './types';
import {
  CardHeader,
  LoadingBlock,
  Pill,
  card,
  ghostBtn,
  innerCard,
  inr,
  microLabel,
  primaryBtn,
} from './SuperAdminUI';
import type { SuperAdminSection } from './SuperAdminLayout';

interface PlatformDashboardProps {
  locationFilter: number | null;
  onNavigate: (section: SuperAdminSection) => void;
}

export function PlatformDashboard({ locationFilter, onNavigate }: PlatformDashboardProps) {
  const [data, setData] = useState<SaOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<SaOverview>('/api/super-admin/overview'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the platform overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = data?.summary;
  const cameras = data?.cameras;
  const occupancyPercent =
    summary && summary.totalSlots > 0
      ? Math.round((summary.occupiedSlots / summary.totalSlots) * 100)
      : 0;
  const alerts = data?.alerts ?? [];
  const filtered = Boolean(locationFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-white">Platform Dashboard</h1>
          <p className="mt-0.5 text-[11.5px] text-zinc-500">
            Global platform telemetry across all registered parking locations
          </p>
        </div>
        <button type="button" onClick={() => void load()} className={ghostBtn}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F43F5E]/25 bg-[#F43F5E]/10 px-4 py-3 text-xs text-[#F43F5E]">
          {error}
        </div>
      )}

      {/* Hero banner */}
      <section className={`relative overflow-hidden p-6 ${card}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.14) 0 1px, transparent 1px 46px)',
          }}
        />
        <div className="relative grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Pill dot>Live platform feed</Pill>
              <Pill tone="slate">{(summary?.activeLocations ?? 0)} active locations</Pill>
              {filtered && <Pill tone="amber">Filtered by location</Pill>}
            </div>
            <h2 className="mt-4 text-[26px] font-bold leading-tight text-white sm:text-[30px]">
              Platform operations <span className="text-[#00E5BE]">at a glance</span>
            </h2>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-zinc-400">
              Every facility, owner, camera and customer case in one control room. Live occupancy,
              verified revenue and abnormal activity update as they happen.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={() => onNavigate('infrastructure')}>
                <Plus className="h-3.5 w-3.5" />
                Onboard New Location
              </button>
              <button type="button" className={ghostBtn} onClick={() => onNavigate('users')}>
                <UserPlus className="h-3.5 w-3.5" />
                Invite Owner / Manager
              </button>
              <button type="button" className={ghostBtn} onClick={() => onNavigate('security')}>
                <ShieldAlert className="h-3.5 w-3.5" />
                System Health &amp; Alerts
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              {
                label: 'Total capacity',
                value: `${summary?.occupiedSlots ?? 0}/${summary?.totalSlots ?? 0}`,
                note: 'Occupied vs total slots',
              },
              {
                label: 'Active owners',
                value: `${summary?.activeOwners ?? 0}`,
                note: `${summary?.managers ?? 0} managers assigned`,
              },
              {
                label: 'Pending invites',
                value: `${summary?.pendingInvites ?? 0}`,
                note: 'Awaiting acceptance',
              },
              {
                label: 'Camera health',
                value: `${cameras?.online ?? 0}/${cameras?.total ?? 0}`,
                note: `${cameras?.offline ?? 0} offline`,
              },
            ].map((stat) => (
              <div key={stat.label} className={`${innerCard} p-3.5`}>
                <div className={microLabel}>{stat.label}</div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-white">
                  {stat.value}
                </div>
                <div className="mt-0.5 text-[10px] text-zinc-500">{stat.note}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Live occupancy"
          value={`${occupancyPercent}%`}
          note={`${summary?.occupiedSlots ?? 0} of ${summary?.totalSlots ?? 0} slots engaged`}
          icon={TrendingUp}
          footer={
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#00E5BE]"
                style={{ width: `${Math.min(100, occupancyPercent)}%` }}
              />
            </div>
          }
        />
        <KpiCard
          label="Active locations"
          value={`${summary?.activeLocations ?? 0}`}
          note={`${summary?.inactiveLocations ?? 0} inactive facilities`}
          icon={MapPin}
        />
        <KpiCard
          label="Platform revenue"
          value={inr(summary?.verifiedRevenueCents ?? 0)}
          note={`Verified lifetime ${inr(summary?.verifiedRevenueCents ?? 0)}`}
          icon={IndianRupee}
        />
        <KpiCard
          label="System & camera alerts"
          value={`${(cameras?.offline ?? 0) + (summary?.openReports ?? 0)}`}
          note={
            (cameras?.offline ?? 0) + (summary?.openReports ?? 0) === 0
              ? 'All cameras & services nominal'
              : `${cameras?.offline ?? 0} offline cameras · ${summary?.openReports ?? 0} open cases`
          }
          icon={CircleAlert}
          tone={(cameras?.offline ?? 0) + (summary?.openReports ?? 0) > 0 ? 'rose' : 'mint'}
        />
      </div>

      {/* Live abnormal activity feed */}
      <section className={card}>
        <CardHeader
          title="System Health & Abnormal Activity Monitor"
          subtitle="Offline cameras, service failures and abnormal platform events"
          right={
            <div className="flex items-center gap-2">
              <Pill dot>Live</Pill>
              <Pill tone={alerts.length > 0 ? 'rose' : 'slate'}>{alerts.length} alerts</Pill>
            </div>
          }
        />
        {loading ? (
          <LoadingBlock />
        ) : alerts.length === 0 ? (
          <div className="flex items-center justify-between gap-3 px-5 py-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#00E5BE]/20 bg-[#00E5BE]/10 text-[#00E5BE]">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-zinc-300">No abnormal activity right now</p>
                <p className="text-[11px] text-zinc-600">
                  Cameras and platform services report healthy.
                </p>
              </div>
            </div>
            <span className="text-[10px] uppercase tracking-widest text-zinc-600">● Idle</span>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex items-center gap-3 px-5 py-3">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    alert.tone === 'critical'
                      ? 'bg-[#F43F5E]'
                      : alert.tone === 'warn'
                        ? 'bg-amber-400'
                        : 'bg-[#00E5BE]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-zinc-200">{alert.title}</p>
                  <p className="truncate text-[11px] text-zinc-600">{alert.detail}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                    alert.tone === 'critical'
                      ? 'border-[#F43F5E]/25 bg-[#F43F5E]/10 text-[#F43F5E]'
                      : 'border-amber-400/25 bg-amber-400/10 text-amber-300'
                  }`}
                >
                  {alert.tone === 'critical' ? 'Critical' : 'Attention'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('infrastructure')}
          className={`${card} flex items-center justify-between p-5 text-left transition-colors hover:border-[#00E5BE]/30`}
        >
          <div>
            <div className={microLabel}>Infrastructure</div>
            <div className="mt-1 text-sm font-semibold text-white">
              Manage locations and map pins
            </div>
          </div>
          <Building2 className="h-5 w-5 text-[#00E5BE]" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('security')}
          className={`${card} flex items-center justify-between p-5 text-left transition-colors hover:border-[#00E5BE]/30`}
        >
          <div>
            <div className={microLabel}>Security</div>
            <div className="mt-1 text-sm font-semibold text-white">
              Cross-location ANPR and audit trail
            </div>
          </div>
          <Camera className="h-5 w-5 text-[#00E5BE]" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[10px] text-zinc-600">
        <span className="flex items-center gap-1.5">
          <Users className="h-3 w-3" /> {summary?.activeOwners ?? 0} owners
        </span>
        <span className="flex items-center gap-1.5">
          <Building2 className="h-3 w-3" /> {summary?.totalLocations ?? 0} facilities
        </span>
        <span className="flex items-center gap-1.5">
          <Camera className="h-3 w-3" /> {cameras?.scanning ?? 0} cameras scanning
        </span>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  note,
  icon: Icon,
  footer,
  tone = 'mint',
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ComponentType<{ className?: string }>;
  footer?: React.ReactNode;
  tone?: 'mint' | 'rose';
}) {
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-start justify-between gap-2">
        <div className={microLabel}>{label}</div>
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
            tone === 'rose'
              ? 'border-[#F43F5E]/25 bg-[#F43F5E]/10 text-[#F43F5E]'
              : 'border-[#00E5BE]/20 bg-[#00E5BE]/10 text-[#00E5BE]'
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums text-white">{value}</div>
      <div className="mt-1 text-[11px] text-zinc-500">{note}</div>
      {footer}
    </div>
  );
}
