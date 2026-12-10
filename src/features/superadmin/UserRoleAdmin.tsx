import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  MailPlus,
  RefreshCw,
  ShieldCheck,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { SaInvite, SaLocationOption, SaUser } from './types';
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

const ROLE_TONE: Record<string, 'mint' | 'rose' | 'amber' | 'slate'> = {
  super_admin: 'mint',
  admin: 'mint',
  parking_manager: 'amber',
  normal_user: 'slate',
};

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Parking Owner',
  parking_manager: 'Manager',
  normal_user: 'Customer',
};

interface UserRoleAdminProps {
  locationFilter: number | null;
}

export function UserRoleAdmin({ locationFilter }: UserRoleAdminProps) {
  const [users, setUsers] = useState<SaUser[]>([]);
  const [invites, setInvites] = useState<SaInvite[]>([]);
  const [locations, setLocations] = useState<SaLocationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<SaUser | null>(null);

  const [inviteForm, setInviteForm] = useState({
    email: '',
    fullName: '',
    role: 'parking_manager' as 'admin' | 'parking_manager',
    locationId: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        users: SaUser[];
        invites: SaInvite[];
        locations: SaLocationOption[];
      }>('/api/super-admin/users');
      setUsers(data.users);
      setInvites(data.invites);
      setLocations(data.locations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleUsers = useMemo(
    () =>
      users.filter((user) => {
        if (roleFilter !== 'all' && user.role !== roleFilter) return false;
        if (statusFilter !== 'all' && user.status !== statusFilter) return false;
        if (locationFilter && user.locationId !== locationFilter) return false;
        return true;
      }),
    [users, roleFilter, statusFilter, locationFilter]
  );

  const visibleInvites = useMemo(
    () => invites.filter((invite) => !locationFilter || invite.locationId === locationFilter),
    [invites, locationFilter]
  );

  const sendInvite = async () => {
    setError(null);
    setNotice(null);
    if (!inviteForm.email.trim() || !inviteForm.fullName.trim()) {
      setError('Enter the invitee name and email address.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/api/super-admin/invites', {
        method: 'POST',
        body: {
          email: inviteForm.email.trim(),
          fullName: inviteForm.fullName.trim(),
          role: inviteForm.role,
          locationId: inviteForm.locationId ? Number(inviteForm.locationId) : null,
        },
      });
      setNotice(`Invite created for ${inviteForm.email.trim()}.`);
      setInviteForm({ email: '', fullName: '', role: 'parking_manager', locationId: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create the invite.');
    } finally {
      setBusy(false);
    }
  };

  const revokeInvite = async (invite: SaInvite) => {
    setBusy(true);
    try {
      await apiRequest(`/api/super-admin/invites/${invite.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke the invite.');
    } finally {
      setBusy(false);
    }
  };

  const updateUser = async (
    user: SaUser,
    changes: { role?: string; status?: string; locationId?: number | null }
  ) => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/super-admin/users/${user.id}`, { method: 'PATCH', body: changes });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update the user.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-white">Users, Owners &amp; Staff</h1>
          <p className="mt-0.5 text-[11.5px] text-zinc-500">
            Invite owners and managers, set roles and control account access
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
      {notice && (
        <div className="rounded-xl border border-[#00E5BE]/25 bg-[#00E5BE]/10 px-4 py-3 text-xs text-[#00E5BE]">
          {notice}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        {/* Invite card */}
        <section className={card}>
          <CardHeader
            title="Invite owner or manager"
            subtitle="The invite is held as a pending account until accepted"
            right={<MailPlus className="h-4 w-4 text-[#00E5BE]" />}
          />
          <div className="space-y-3 p-5">
            <Field label="Full name">
              <input
                className={inputClass}
                value={inviteForm.fullName}
                onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
                placeholder="Priya Nair"
              />
            </Field>
            <Field label="Email address">
              <input
                className={inputClass}
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                placeholder="priya@example.com"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Role">
                <select
                  className={inputClass}
                  value={inviteForm.role}
                  onChange={(e) =>
                    setInviteForm({
                      ...inviteForm,
                      role: e.target.value as 'admin' | 'parking_manager',
                    })
                  }
                >
                  <option value="parking_manager">Parking Manager</option>
                  <option value="admin">Parking Owner</option>
                </select>
              </Field>
              <Field label="Facility">
                <select
                  className={inputClass}
                  value={inviteForm.locationId}
                  onChange={(e) => setInviteForm({ ...inviteForm, locationId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <button
              type="button"
              className={`${primaryBtn} w-full`}
              disabled={busy}
              onClick={() => void sendInvite()}
            >
              <UserPlus className="h-3.5 w-3.5" /> Send invite
            </button>
          </div>
        </section>

        {/* Pending invites */}
        <section className={`${card} overflow-hidden`}>
          <CardHeader
            title="Pending invites"
            subtitle="Unaccepted owner and manager invites"
            right={<Pill tone={visibleInvites.length > 0 ? 'amber' : 'slate'}>{visibleInvites.length} pending</Pill>}
          />
          {loading ? (
            <LoadingBlock />
          ) : visibleInvites.length === 0 ? (
            <EmptyBlock icon={MailPlus} title="No pending invites" hint="Invited staff appear here until they accept." />
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {visibleInvites.map((invite) => (
                <li key={invite.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-white">{invite.fullName}</div>
                    <div className="truncate text-[10px] text-zinc-500">{invite.email}</div>
                  </div>
                  <Pill tone={ROLE_TONE[invite.role] ?? 'slate'}>
                    {ROLE_LABEL[invite.role] ?? invite.role}
                  </Pill>
                  <span className="hidden text-[10px] text-zinc-600 sm:block">
                    {invite.locationName ?? 'Unassigned'}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void revokeInvite(invite)}
                    className="flex items-center gap-1 rounded-lg border border-[#F43F5E]/25 px-2 py-1 text-[10px] font-semibold text-[#F43F5E] hover:bg-[#F43F5E]/10"
                  >
                    <X className="h-3 w-3" /> Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Directory */}
      <section className={`${card} overflow-hidden`}>
        <CardHeader
          title="All users & staff directory"
          subtitle="Change a role, reassign a facility or suspend an account"
          right={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-white/[0.08] bg-[#0B100F] px-2 py-1.5 text-[10px] text-zinc-300 outline-none"
              >
                <option value="all">All roles</option>
                <option value="normal_user">Customers</option>
                <option value="parking_manager">Managers</option>
                <option value="admin">Owners</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-white/[0.08] bg-[#0B100F] px-2 py-1.5 text-[10px] text-zinc-300 outline-none"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          }
        />
        {loading ? (
          <LoadingBlock />
        ) : visibleUsers.length === 0 ? (
          <EmptyBlock icon={UserCog} title="No users match these filters" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5 font-medium">Name</th>
                  <th className="px-3 py-2.5 font-medium">Role</th>
                  <th className="px-3 py-2.5 font-medium">Facility</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Joined</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-white/[0.04] text-xs last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-white">{user.fullName}</div>
                      <div className="text-[10px] text-zinc-500">{user.email}</div>
                    </td>
                    <td className="px-3 py-3">
                      <Pill tone={ROLE_TONE[user.role] ?? 'slate'}>
                        {ROLE_LABEL[user.role] ?? user.role}
                      </Pill>
                    </td>
                    <td className="px-3 py-3 text-zinc-300">{user.locationName ?? '—'}</td>
                    <td className="px-3 py-3">
                      <Pill tone={user.status === 'active' ? 'mint' : 'rose'}>{user.status}</Pill>
                    </td>
                    <td className="px-3 py-3 text-[10px] text-zinc-500">{when(user.createdAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditing(user)}
                          className="flex items-center gap-1 rounded-md border border-white/[0.08] px-2 py-1 text-[10px] text-zinc-300 hover:text-[#00E5BE]"
                        >
                          <UserCog className="h-3 w-3" /> Manage
                        </button>
                        <button
                          type="button"
                          disabled={busy || user.role === 'super_admin'}
                          onClick={() =>
                            void updateUser(user, {
                              status: user.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className={`flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] disabled:opacity-40 ${
                            user.status === 'active'
                              ? 'text-zinc-400 hover:text-[#F43F5E]'
                              : 'text-[#00E5BE]'
                          }`}
                          title={user.status === 'active' ? 'Suspend account' : 'Reactivate account'}
                        >
                          {user.status === 'active' ? (
                            <Ban className="h-3 w-3" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Manage drawer */}
      {editing && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-sm flex-col border-l border-white/[0.08] bg-[#101715]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold text-white">{editing.fullName}</h3>
                <p className="text-[11px] text-zinc-500">{editing.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-zinc-500 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ManageUserForm user={editing} locations={locations} busy={busy} onSave={updateUser} />
          </div>
        </div>
      )}
    </div>
  );
}

function ManageUserForm({
  user,
  locations,
  busy,
  onSave,
}: {
  user: SaUser;
  locations: SaLocationOption[];
  busy: boolean;
  onSave: (
    user: SaUser,
    changes: { role?: string; status?: string; locationId?: number | null }
  ) => Promise<void>;
}) {
  const [role, setRole] = useState(user.role);
  const [status, setStatus] = useState(user.status);
  const [locationId, setLocationId] = useState(user.locationId ? String(user.locationId) : '');
  const protectedOwner = user.role === 'super_admin';

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-3 p-5">
        <Field label="Role">
          <select
            className={inputClass}
            value={role}
            disabled={protectedOwner}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="normal_user">Customer</option>
            <option value="parking_manager">Parking Manager</option>
            <option value="admin">Parking Owner</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </Field>
        <Field label="Assigned facility">
          <select
            className={inputClass}
            value={locationId}
            disabled={protectedOwner}
            onChange={(e) => setLocationId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Account status">
          <select
            className={inputClass}
            value={status}
            disabled={protectedOwner}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </Field>
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#141D1B] p-3">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00E5BE]" />
          <p className="text-[10px] leading-relaxed text-zinc-500">
            Role and status changes take effect on the next request. A suspended account cannot sign
            in or use the API.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] p-4">
        <span className={microLabel}>Audit logged</span>
        <button
          type="button"
          className={primaryBtn}
          disabled={busy || protectedOwner}
          onClick={() =>
            void onSave(user, {
              role,
              status,
              locationId: locationId ? Number(locationId) : null,
            })
          }
        >
          Save changes
        </button>
      </div>
    </div>
  );
}
