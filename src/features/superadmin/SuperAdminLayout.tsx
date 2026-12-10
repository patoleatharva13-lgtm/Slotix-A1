import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronLeft,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserProfile } from '../../types/slotix';
import { SaLocation } from './types';
import { PlatformDashboard } from './PlatformDashboard';
import { InfrastructureManager } from './InfrastructureManager';
import { UserRoleAdmin } from './UserRoleAdmin';
import { SecurityAuditLogs } from './SecurityAuditLogs';
import { DisputesCenter } from './DisputesCenter';
import { PlatformFinancials } from './PlatformFinancials';

export type SuperAdminSection =
  | 'dashboard'
  | 'infrastructure'
  | 'users'
  | 'security'
  | 'disputes'
  | 'finance';

interface NavEntry {
  id: SuperAdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Platform overview',
    items: [
      { id: 'dashboard', label: 'Platform Dashboard', icon: LayoutDashboard },
      { id: 'infrastructure', label: 'Infrastructure & Map', icon: MapPin },
    ],
  },
  {
    label: 'Access & governance',
    items: [
      { id: 'users', label: 'Users, Owners & Staff', icon: Users },
      { id: 'security', label: 'Security & Audit Trails', icon: ShieldCheck },
    ],
  },
  {
    label: 'Support & operations',
    items: [
      { id: 'disputes', label: 'Reports & Disputes', icon: LifeBuoy },
      { id: 'finance', label: 'Platform Financials', icon: BarChart3 },
    ],
  },
];

const SECTION_LABEL: Record<SuperAdminSection, string> = {
  dashboard: 'Platform Dashboard',
  infrastructure: 'Infrastructure & Map',
  users: 'Users, Owners & Staff',
  security: 'Security & Audit Trails',
  disputes: 'Reports & Disputes',
  finance: 'Platform Financials',
};

function readSectionFromHash(): SuperAdminSection {
  const hash = typeof window === 'undefined' ? '' : window.location.hash;
  const match = Object.entries(SECTION_LABEL).find(([, label]) => {
    const slug = label.toLowerCase().replace(/[^a-z]+/g, '-');
    return hash === `#super-admin/${slug}`;
  });
  return (match?.[0] as SuperAdminSection) || 'dashboard';
}

interface SuperAdminLayoutProps {
  profile: UserProfile;
  onLogout: () => void;
}

export function SuperAdminLayout({ profile, onLogout }: SuperAdminLayoutProps) {
  const [section, setSection] = useState<SuperAdminSection>(readSectionFromHash);
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState<number | null>(null);
  const [locations, setLocations] = useState<SaLocation[]>([]);
  const [syncedAt, setSyncedAt] = useState<Date>(new Date());
  const [profileOpen, setProfileOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const initials = profile.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'SA';

  useEffect(() => {
    void apiRequest<{ locations: SaLocation[] }>('/api/super-admin/locations')
      .then((data) => {
        setLocations(data.locations);
        setSyncedAt(new Date());
      })
      .catch(() => undefined);
  }, [section]);

  // ⌘K / Ctrl+K focuses the quick switch field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (next: SuperAdminSection) => {
    setSection(next);
    const slug = SECTION_LABEL[next].toLowerCase().replace(/[^a-z]+/g, '-');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#super-admin/${slug}`);
    }
  };

  const visibleGroups = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.label.toLowerCase().includes(term)),
    })).filter((group) => group.items.length > 0);
  }, [search]);

  const page = (() => {
    switch (section) {
      case 'infrastructure':
        return <InfrastructureManager locationFilter={locationFilter} />;
      case 'users':
        return <UserRoleAdmin locationFilter={locationFilter} />;
      case 'security':
        return <SecurityAuditLogs locationFilter={locationFilter} />;
      case 'disputes':
        return <DisputesCenter locationFilter={locationFilter} />;
      case 'finance':
        return <PlatformFinancials locationFilter={locationFilter} />;
      default:
        return <PlatformDashboard locationFilter={locationFilter} onNavigate={go} />;
    }
  })();

  return (
    <div className="flex min-h-screen bg-[#0B100F] text-zinc-200">
      {/* Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-white/[0.07] bg-[#0D1312] transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex h-14 items-center gap-2 border-b border-white/[0.07] px-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00E5BE] text-sm font-bold text-[#061A17]">
            P
          </span>
          {!collapsed && (
            <span className="truncate text-sm font-bold tracking-tight text-white">
              Slotix <span className="text-[#00E5BE]">AI</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="ml-auto flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] text-zinc-500 transition-colors hover:text-white"
          >
            <ChevronLeft className={`h-3.5 w-3.5 ${collapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {!collapsed && (
          <div className="px-4 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-widest text-[#00E5BE]">
            Super Admin Ops
          </div>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto px-2 pb-4">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <div className="px-2 pb-1.5 text-[10px] uppercase tracking-widest text-zinc-500">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = section === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => go(item.id)}
                      title={collapsed ? item.label : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'border-[#00E5BE]/40 bg-[#00E5BE]/10 text-white'
                          : 'border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-[#00E5BE]' : 'text-zinc-500'}`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.07] p-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#00E5BE]/30 bg-[#00E5BE]/10 text-[11px] font-semibold text-[#00E5BE]">
              {initials}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-white">{profile.fullName}</div>
                <span className="mt-0.5 inline-flex rounded-full border border-[#00E5BE]/20 bg-[#00E5BE]/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#00E5BE]">
                  Super Admin
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="ml-auto flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-[#F43F5E]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0B100F] px-4">
          <div className="hidden min-w-0 items-center gap-1.5 text-[11px] text-zinc-500 md:flex">
            <span className="font-medium uppercase tracking-wider text-[#00E5BE]">Super Admin Ops</span>
            <span className="text-zinc-700">·</span>
            <span className="truncate text-zinc-300">{SECTION_LABEL[section]}</span>
          </div>

          <div className="relative ml-auto hidden w-56 items-center sm:flex">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-600" />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Quick switch…"
              className="w-full rounded-lg border border-white/[0.08] bg-[#101715] py-1.5 pl-8 pr-12 text-[11px] text-white placeholder:text-zinc-600 outline-none focus:border-[#00E5BE]/40"
            />
            <span className="pointer-events-none absolute right-2 rounded border border-white/[0.08] px-1 text-[9px] text-zinc-600">
              ⌘K
            </span>
          </div>

          <div className="relative">
            <select
              value={locationFilter ?? ''}
              onChange={(event) =>
                setLocationFilter(event.target.value ? Number(event.target.value) : null)
              }
              aria-label="Filter by location"
              className="appearance-none rounded-lg border border-white/[0.08] bg-[#101715] py-1.5 pl-3 pr-8 text-[11px] text-zinc-300 outline-none focus:border-[#00E5BE]/40"
            >
              <option value="">All locations</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
          </div>

          <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-400 md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00E5BE]" />
            Synced {syncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5BE]/20 bg-[#00E5BE]/10 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#00E5BE]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#00E5BE]" />
            Live
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((value) => !value)}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#101715] px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-300"
            >
              <span className="text-[#00E5BE]">{initials}</span>
              super_admin
              <ChevronDown className="h-3 w-3 text-zinc-500" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-10 z-20 w-48 rounded-xl border border-white/[0.08] bg-[#141D1B] p-1.5 shadow-xl">
                <div className="px-2 py-1.5">
                  <div className="truncate text-[11px] font-medium text-white">
                    {profile.fullName}
                  </div>
                  <div className="truncate text-[10px] text-zinc-500">{profile.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-[#F43F5E]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Small-screen section picker */}
        <div className="flex gap-1 overflow-x-auto border-b border-white/[0.07] bg-[#0B100F] px-3 py-2 lg:hidden">
          {NAV_GROUPS.flatMap((group) => group.items).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${
                section === item.id
                  ? 'bg-[#00E5BE]/10 text-[#00E5BE]'
                  : 'text-zinc-500 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-[1400px]">{page}</div>
        </main>

        <footer className="flex items-center gap-3 border-t border-white/[0.07] px-5 py-2.5 text-[10px] text-zinc-600">
          <Building2 className="h-3 w-3" />
          Slotix AI · Platform Owner Console
          <span className="ml-auto flex items-center gap-3">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> RBAC enforced server-side
            </span>
            <span className="flex items-center gap-1">
              <Wallet className="h-3 w-3" /> INR
            </span>
          </span>
        </footer>
      </div>
    </div>
  );
}
