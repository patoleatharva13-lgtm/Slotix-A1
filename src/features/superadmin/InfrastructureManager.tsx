import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdvancedMarker, APIProvider, Map as GoogleMap } from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import {
  Building2,
  List,
  Map as MapIcon,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { SaLocation } from './types';
import {
  CardHeader,
  EmptyBlock,
  Field,
  LoadingBlock,
  Pill,
  card,
  ghostBtn,
  inputClass,
  inr,
  microLabel,
  primaryBtn,
} from './SuperAdminUI';

const MAP_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

interface InfrastructureManagerProps {
  locationFilter: number | null;
}

interface FormState {
  name: string;
  code: string;
  address: string;
  city: string;
  latitude: string;
  longitude: string;
  totalSlots: string;
  hourlyRate: string;
  status: 'active' | 'maintenance' | 'inactive';
}

const EMPTY_FORM: FormState = {
  name: '',
  code: '',
  address: '',
  city: 'Mumbai',
  latitude: '19.0760',
  longitude: '72.8777',
  totalSlots: '20',
  hourlyRate: '40',
  status: 'active',
};

export function InfrastructureManager({ locationFilter }: InfrastructureManagerProps) {
  const [locations, setLocations] = useState<SaLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [busy, setBusy] = useState(false);

  const [drawer, setDrawer] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<SaLocation | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [removeTarget, setRemoveTarget] = useState<SaLocation | null>(null);
  const [mapPick, setMapPick] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ locations: SaLocation[] }>('/api/super-admin/locations');
      setLocations(data.locations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(
    () => (locationFilter ? locations.filter((l) => l.id === locationFilter) : locations),
    [locations, locationFilter]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setMapPick(true);
    setDrawer('create');
  };

  const openEdit = (location: SaLocation) => {
    setEditing(location);
    setForm({
      name: location.name,
      code: location.code,
      address: location.address,
      city: location.city,
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      totalSlots: String(location.totalSlots),
      hourlyRate: String(location.hourlyRateCents / 100),
      status: (location.status as FormState['status']) || 'active',
    });
    setMapPick(false);
    setDrawer('edit');
  };

  const submitForm = async () => {
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    const hourlyRateCents = Math.round(Number(form.hourlyRate) * 100);
    if (!form.name.trim() || !form.address.trim()) {
      setError('Location name and address are required.');
      return;
    }
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) {
      setError('Enter valid latitude and longitude.');
      return;
    }
    if (!Number.isFinite(hourlyRateCents) || hourlyRateCents < 100) {
      setError('Hourly rate must be at least ₹1.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (drawer === 'edit' && editing) {
        await apiRequest(`/api/super-admin/locations/${editing.id}`, {
          method: 'PATCH',
          body: {
            name: form.name.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            latitude,
            longitude,
            hourlyRateCents,
            status: form.status,
          },
        });
      } else {
        await apiRequest('/api/super-admin/locations', {
          method: 'POST',
          body: {
            name: form.name.trim(),
            code: form.code.trim() || undefined,
            address: form.address.trim(),
            city: form.city.trim(),
            latitude,
            longitude,
            totalSlots: Math.max(2, Number(form.totalSlots) || 20),
            hourlyRateCents,
          },
        });
      }
      setDrawer(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the location.');
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (location: SaLocation) => {
    setBusy(true);
    try {
      await apiRequest(`/api/super-admin/locations/${location.id}`, {
        method: 'PATCH',
        body: { status: location.status === 'active' ? 'inactive' : 'active' },
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change the location status.');
    } finally {
      setBusy(false);
    }
  };

  const removeLocation = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/super-admin/locations/${removeTarget.id}`, { method: 'DELETE' });
      setRemoveTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove the location.');
      setRemoveTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const mapPoints = rows.filter((l) => l.latitude && l.longitude);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-white">Parking Infrastructure &amp; Locations</h1>
          <p className="mt-0.5 text-[11.5px] text-zinc-500">
            Every facility on the platform with capacity, owner assignment and hourly rate
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] bg-[#101715] p-0.5">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${
                view === 'list' ? 'bg-[#00E5BE]/10 text-[#00E5BE]' : 'text-zinc-500'
              }`}
            >
              <List className="h-3 w-3" /> List
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${
                view === 'map' ? 'bg-[#00E5BE]/10 text-[#00E5BE]' : 'text-zinc-500'
              }`}
            >
              <MapIcon className="h-3 w-3" /> Map
            </button>
          </div>
          <button type="button" className={ghostBtn} onClick={() => void load()}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button type="button" className={primaryBtn} onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" /> Onboard New Location
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F43F5E]/25 bg-[#F43F5E]/10 px-4 py-3 text-xs text-[#F43F5E]">
          {error}
        </div>
      )}

      {view === 'map' ? (
        <section className={`${card} overflow-hidden`}>
          <CardHeader
            title="Interactive map"
            subtitle="Mint pins are healthy, crimson pins are near full or offline"
            right={<Pill tone="slate">{mapPoints.length} pinned</Pill>}
          />
          <div className="h-[520px] w-full bg-[#0B100F]">
            {MAP_API_KEY ? (
              <APIProvider apiKey={MAP_API_KEY}>
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={{ lat: 19.076, lng: 72.8777 }}
                  defaultZoom={11}
                  disableDefaultUI={false}
                  colorScheme="DARK"
                  style={{ width: '100%', height: '100%' }}
                >
                  {mapPoints.map((location) => {
                    const risky =
                      location.status !== 'active' ||
                      location.camerasOnline < location.cameraCount;
                    return (
                      <AdvancedMarker
                        key={location.id}
                        position={{ lat: location.latitude, lng: location.longitude }}
                      >
                        <div
                          className={`flex -translate-y-1/2 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-semibold shadow-lg ${
                            risky
                              ? 'border-[#F43F5E]/50 bg-[#3A121A] text-[#F43F5E]'
                              : 'border-[#00E5BE]/40 bg-[#06231F] text-[#00E5BE]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              risky ? 'bg-[#F43F5E]' : 'bg-[#00E5BE]'
                            }`}
                          />
                          {location.name}
                          <span className="text-[9px] font-normal opacity-80">
                            {location.occupiedSlots}/{location.totalSlots}
                          </span>
                        </div>
                      </AdvancedMarker>
                    );
                  })}
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <MapIcon className="h-7 w-7 text-zinc-600" />
                <p className="text-xs font-medium text-zinc-300">Google Maps key not configured</p>
                <p className="max-w-sm text-[11px] text-zinc-600">
                  Set VITE_GOOGLE_MAPS_API_KEY to show the dark interactive map. The list view works
                  without it.
                </p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className={`${card} overflow-hidden`}>
          <CardHeader
            title="Locations"
            subtitle="Capacity, ownership, rate and status for every facility"
            right={<Pill tone="slate">{rows.length} facilities</Pill>}
          />
          {loading ? (
            <LoadingBlock />
          ) : rows.length === 0 ? (
            <EmptyBlock icon={Building2} title="No locations yet" hint="Onboard the first facility to start." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-zinc-500">
                    <th className="px-5 py-2.5 font-medium">Location &amp; coordinates</th>
                    <th className="px-3 py-2.5 font-medium">Assigned owner</th>
                    <th className="px-3 py-2.5 font-medium">Slots</th>
                    <th className="px-3 py-2.5 font-medium">Hourly rate</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((location) => (
                    <tr
                      key={location.id}
                      className="border-b border-white/[0.04] text-xs last:border-0 hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-white">{location.name}</div>
                        <div className="mt-0.5 text-[10px] text-zinc-600">
                          {location.code} · {location.address}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-zinc-600">
                          {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-zinc-300">
                        {location.ownerNames.length > 0 ? location.ownerNames.join(', ') : '—'}
                      </td>
                      <td className="px-3 py-3">
                        <span className="tabular-nums text-zinc-200">{location.totalSlots}</span>
                        <span className="text-zinc-600"> / {location.occupiedSlots} occupied</span>
                      </td>
                      <td className="px-3 py-3 tabular-nums text-zinc-200">
                        {inr(location.hourlyRateCents)}
                        <span className="text-zinc-600">/hr</span>
                      </td>
                      <td className="px-3 py-3">
                        <Pill tone={location.status === 'active' ? 'mint' : 'rose'}>
                          {location.status}
                        </Pill>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(location)}
                            title="Edit location"
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] text-zinc-400 hover:text-[#00E5BE]"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleStatus(location)}
                            title={location.status === 'active' ? 'Deactivate' : 'Activate'}
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] text-zinc-400 hover:text-[#00E5BE]"
                          >
                            <Power className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoveTarget(location)}
                            title="Remove location"
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] text-zinc-400 hover:text-[#F43F5E]"
                          >
                            <Trash2 className="h-3 w-3" />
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
      )}

      {/* Onboard / edit drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/[0.08] bg-[#101715]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {drawer === 'edit' ? 'Edit location' : 'Onboard new location'}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {drawer === 'edit'
                    ? 'Update coordinates, rate or operating status'
                    : 'Creates the facility, default slots and policy rows'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="text-zinc-500 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <Field label="Location name">
                <input
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Andheri East Multi-Level"
                />
              </Field>
              <Field label="Address">
                <input
                  className={inputClass}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Plot 12, Andheri East"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="City">
                  <input
                    className={inputClass}
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </Field>
                <Field label="Location code" hint={drawer === 'edit' ? 'Code is fixed' : 'Optional'}>
                  <input
                    className={inputClass}
                    value={form.code}
                    disabled={drawer === 'edit'}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="AND-MUM-01"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude">
                  <input
                    className={inputClass}
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  />
                </Field>
                <Field label="Longitude">
                  <input
                    className={inputClass}
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Total slots" hint={drawer === 'edit' ? 'Managed separately' : undefined}>
                  <input
                    className={inputClass}
                    type="number"
                    min={2}
                    value={form.totalSlots}
                    disabled={drawer === 'edit'}
                    onChange={(e) => setForm({ ...form, totalSlots: e.target.value })}
                  />
                </Field>
                <Field label="Hourly rate (₹/hr)">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    value={form.hourlyRate}
                    onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                  />
                </Field>
              </div>

              {drawer === 'edit' && (
                <Field label="Status">
                  <select
                    className={inputClass}
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as FormState['status'] })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </Field>
              )}

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setMapPick((value) => !value)}
                  className="text-[10px] font-semibold uppercase tracking-widest text-[#00E5BE]"
                >
                  {mapPick ? 'Hide map picker' : 'Pick coordinates on map'}
                </button>
                {mapPick && (
                  <div className="h-56 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B100F]">
                    {MAP_API_KEY ? (
                      <APIProvider apiKey={MAP_API_KEY}>
                        <GoogleMap
                          mapId="DEMO_MAP_ID"
                          defaultCenter={{
                            lat: Number(form.latitude) || 19.076,
                            lng: Number(form.longitude) || 72.8777,
                          }}
                          defaultZoom={12}
                          colorScheme="DARK"
                          style={{ width: '100%', height: '100%' }}
                          onClick={(event: MapMouseEvent) => {
                            const latLng = event.detail.latLng;
                            if (!latLng) return;
                            setForm((current) => ({
                              ...current,
                              latitude: latLng.lat.toFixed(6),
                              longitude: latLng.lng.toFixed(6),
                            }));
                          }}
                        />
                      </APIProvider>
                    ) : (
                      <div className="flex h-full items-center justify-center px-4 text-center text-[10px] text-zinc-600">
                        Set VITE_GOOGLE_MAPS_API_KEY to pick coordinates on the map. Type them above
                        instead.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] p-4">
              <span className={microLabel}>Changes are audit logged</span>
              <div className="flex gap-2">
                <button type="button" className={ghostBtn} onClick={() => setDrawer(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={primaryBtn}
                  disabled={busy}
                  onClick={() => void submitForm()}
                >
                  {busy ? 'Saving…' : drawer === 'edit' ? 'Save changes' : 'Create location'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Remove confirmation */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className={`${card} w-full max-w-sm p-5`}>
            <h3 className="text-sm font-semibold text-white">Remove {removeTarget.name}?</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              This deletes the facility, its zones, slots and camera mappings. Locations with booking
              history are protected — deactivate them instead.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={ghostBtn} onClick={() => setRemoveTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void removeLocation()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e11d48] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
