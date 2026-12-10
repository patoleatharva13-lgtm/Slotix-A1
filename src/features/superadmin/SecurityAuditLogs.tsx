import { useCallback, useEffect, useState } from 'react';
import { Camera, RefreshCw, ScrollText, ShieldCheck, Sliders } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { SaAnprLog, SaAuditLog, SaSetting } from './types';
import {
  CardHeader,
  EmptyBlock,
  LoadingBlock,
  Pill,
  card,
  ghostBtn,
  innerCard,
  inputClass,
  microLabel,
  when,
} from './SuperAdminUI';

interface SecurityAuditLogsProps {
  locationFilter: number | null;
}

export function SecurityAuditLogs({ locationFilter }: SecurityAuditLogsProps) {
  const [anpr, setAnpr] = useState<SaAnprLog[]>([]);
  const [logs, setLogs] = useState<SaAuditLog[]>([]);
  const [settings, setSettings] = useState<SaSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [anprRes, auditRes, settingsRes] = await Promise.all([
        apiRequest<{ logs: SaAnprLog[] }>('/api/super-admin/anpr-logs'),
        apiRequest<{ logs: SaAuditLog[] }>('/api/super-admin/audit-logs'),
        apiRequest<{ settings: SaSetting[] }>('/api/super-admin/settings'),
      ]);
      setAnpr(anprRes.logs);
      setLogs(auditRes.logs);
      setSettings(settingsRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load security data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSetting = async (setting: SaSetting, value: string) => {
    if (value === setting.value) return;
    setBusyKey(setting.key);
    try {
      const res = await apiRequest<{ setting: SaSetting }>(
        `/api/super-admin/settings/${encodeURIComponent(setting.key)}`,
        { method: 'PATCH', body: { value } }
      );
      setSettings((rows) => rows.map((row) => (row.key === setting.key ? res.setting : row)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the policy.');
    } finally {
      setBusyKey(null);
    }
  };

  const visibleAnpr = locationFilter
    ? anpr.filter((row) => row.locationId === locationFilter)
    : anpr;

  const categories = Array.from(new Set(settings.map((s) => s.category)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-white">Security &amp; Audit Trails</h1>
          <p className="mt-0.5 text-[11.5px] text-zinc-500">
            Cross-location ANPR reads, immutable action history and global platform policies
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

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        {/* ANPR feed */}
        <section className={`${card} overflow-hidden`}>
          <CardHeader
            title="Cross-location ANPR plate reads"
            subtitle="Latest plate detections from every facility camera"
            right={
              <div className="flex items-center gap-2">
                <Pill dot>Live</Pill>
                <Pill tone="slate">{visibleAnpr.length} reads</Pill>
              </div>
            }
          />
          {loading ? (
            <LoadingBlock />
          ) : visibleAnpr.length === 0 ? (
            <EmptyBlock icon={Camera} title="No plate reads recorded" hint="ANPR reads appear as cameras scan." />
          ) : (
            <ul className="max-h-[420px] divide-y divide-white/[0.05] overflow-y-auto">
              {visibleAnpr.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="rounded-md border border-[#00E5BE]/25 bg-[#00E5BE]/10 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-[#00E5BE]">
                    {row.plateText || 'UNREAD'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] text-zinc-300">{row.locationName}</div>
                    <div className="truncate text-[10px] text-zinc-600">
                      Detected by {row.cameraName}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] tabular-nums text-zinc-400">
                      {when(row.eventTimestamp)}
                    </div>
                    <div className="text-[9px] text-zinc-600">
                      {Math.round(row.confidence * 100)}% confidence
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Policies */}
        <section className={card}>
          <CardHeader
            title="Global system & security policies"
            subtitle="Platform-wide rules applied to every location"
            right={<Sliders className="h-4 w-4 text-[#00E5BE]" />}
          />
          {loading ? (
            <LoadingBlock />
          ) : settings.length === 0 ? (
            <EmptyBlock icon={Sliders} title="No policies configured" hint="Seed system_settings to manage rules here." />
          ) : (
            <div className="max-h-[420px] space-y-4 overflow-y-auto p-5">
              {categories.map((category) => (
                <div key={category}>
                  <div className={`${microLabel} mb-2`}>{category.replace(/_/g, ' ')}</div>
                  <div className="space-y-2">
                    {settings
                      .filter((setting) => setting.category === category)
                      .map((setting) => {
                        const isBoolean =
                          setting.value === 'true' || setting.value === 'false';
                        return (
                          <div
                            key={setting.key}
                            className={`${innerCard} flex items-center justify-between gap-3 px-3 py-2.5`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-mono text-[11px] text-zinc-200">
                                {setting.key}
                              </div>
                              {setting.description && (
                                <div className="truncate text-[10px] text-zinc-600">
                                  {setting.description}
                                </div>
                              )}
                            </div>
                            {isBoolean ? (
                              <button
                                type="button"
                                role="switch"
                                aria-checked={setting.value === 'true'}
                                disabled={busyKey === setting.key}
                                onClick={() =>
                                  void saveSetting(setting, setting.value === 'true' ? 'false' : 'true')
                                }
                                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                                  setting.value === 'true' ? 'bg-[#00E5BE]' : 'bg-white/[0.12]'
                                }`}
                              >
                                <span
                                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#0B100F] transition-all ${
                                    setting.value === 'true' ? 'left-[18px]' : 'left-0.5'
                                  }`}
                                />
                              </button>
                            ) : (
                              <input
                                defaultValue={setting.value}
                                key={setting.value}
                                disabled={busyKey === setting.key}
                                onBlur={(event) => void saveSetting(setting, event.target.value.trim())}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') event.currentTarget.blur();
                                }}
                                className={`${inputClass} h-7 w-24 shrink-0 px-2 text-[11px]`}
                              />
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Audit trail */}
      <section className={`${card} overflow-hidden`}>
        <CardHeader
          title="Sensitive actions audit trail"
          subtitle="Immutable log of admin, manager and owner actions"
          right={<Pill tone="slate">{logs.length} entries</Pill>}
        />
        {loading ? (
          <LoadingBlock />
        ) : logs.length === 0 ? (
          <EmptyBlock icon={ScrollText} title="No audit entries yet" />
        ) : (
          <div className="max-h-[460px] overflow-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="sticky top-0 bg-[#101715]">
                <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5 font-medium">Actor</th>
                  <th className="px-3 py-2.5 font-medium">Role</th>
                  <th className="px-3 py-2.5 font-medium">Action</th>
                  <th className="px-3 py-2.5 font-medium">Target</th>
                  <th className="px-5 py-2.5 text-right font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-white/[0.04] text-xs last:border-0">
                    <td className="px-5 py-2.5 text-zinc-200">{log.actorEmail}</td>
                    <td className="px-3 py-2.5">
                      <Pill tone={log.actorRole === 'super_admin' ? 'mint' : 'slate'}>
                        {log.actorRole.replace(/_/g, ' ')}
                      </Pill>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[10px] text-zinc-300">{log.action}</td>
                    <td className="px-3 py-2.5 text-[10px] text-zinc-500">
                      {log.entityType} #{log.entityId}
                    </td>
                    <td className="px-5 py-2.5 text-right text-[10px] tabular-nums text-zinc-500">
                      {when(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex items-center gap-2 text-[10px] text-zinc-600">
        <ShieldCheck className="h-3 w-3 text-[#00E5BE]" />
        Audit entries are append-only. Every console action writes one.
      </div>
    </div>
  );
}
