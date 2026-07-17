import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../../components/Button.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DataState } from '../../components/DataState.jsx';
import { ProviderFormModal } from '../../features/admin/ProviderFormModal.jsx';
import { listAdminProviders, updateProvider } from '../../api/catalog.js';
import {
  AdminIcon,
  AdminPageHeader,
  AdminPanel,
  AdminSearch,
  AdminStatCard,
  AdminStatusPill,
  InitialAvatar,
} from '../../components/admin/AdminUi.jsx';

function hoursValue(weeklyHours = []) {
  return weeklyHours.reduce((total, h) => {
    const [sh, sm] = h.start.split(':').map(Number);
    const [eh, em] = h.end.split(':').map(Number);
    return total + Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
  }, 0);
}

function providerStatus(provider) {
  if (!provider.isActive) return 'leave';
  const hours = hoursValue(provider.weeklyHours);
  if (hours >= 40) return 'booked';
  return 'available';
}

export function AdminProvidersPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('all');

  const toggleMutation = useMutation({
    mutationFn: (p) => updateProvider(p._id, { isActive: !p.isActive }),
    onSuccess: (_d, p) => {
      qc.invalidateQueries({ queryKey: ['admin', 'providers'] });
      toast.success(p.isActive ? 'Provider deactivated.' : 'Provider activated.');
      setToggling(null);
    },
    onError: () => {
      toast.error('Could not update the provider.');
      setToggling(null);
    },
  });

  const providers = query.data ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return providers.filter((p) => {
      const status = providerStatus(p);
      const matchesTab =
        tab === 'all' ||
        (tab === 'available' && status === 'available') ||
        (tab === 'leave' && status === 'leave');
      const matchesSearch = !q || [p.name, p.title].some((v) => String(v || '').toLowerCase().includes(q));
      return matchesTab && matchesSearch;
    });
  }, [providers, search, tab]);
  const available = providers.filter((p) => providerStatus(p) === 'available').length;
  const leave = providers.filter((p) => providerStatus(p) === 'leave').length;
  const utilization = providers.length ? Math.round((available / providers.length) * 100) : 0;

  return (
    <div>
      <AdminPageHeader
        title="Provider Management"
        actions={
          <>
            <div className="w-72"><AdminSearch value={search} onChange={setSearch} placeholder="Search providers..." /></div>
            <Button
              className="h-11 gap-2"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <AdminIcon name="providers" />
              Add Provider
            </Button>
          </>
        }
      />

      <section className="mb-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_290px]">
        <AdminPanel className="p-6">
          <div className="flex flex-wrap items-center gap-3">
            {[
              ['all', `All Providers (${providers.length})`],
              ['available', `Available (${available})`],
              ['leave', `On Leave (${leave})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-full px-8 py-3 text-sm font-semibold transition ${tab === key ? 'bg-teal-50 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                {label}
              </button>
            ))}
            <button type="button" className="ml-auto inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-600 hover:text-primary">
              <AdminIcon name="search" className="h-4 w-4" />
              Advanced Filters
            </button>
          </div>
        </AdminPanel>
        <AdminStatCard label="Capacity Utilization" value={`${utilization}%`} icon="trend" tone="dark" />
      </section>

      <DataState query={query} isEmpty={filtered.length === 0} emptyProps={{ icon: 'providers', message: 'No providers match these filters.' }}>
        <AdminPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left">
              <thead className="bg-slate-100 text-xs uppercase tracking-[0.14em] text-slate-700">
                <tr>
                  <th className="px-6 py-4 font-semibold">Provider</th>
                  <th className="px-6 py-4 font-semibold">Specialization</th>
                  <th className="px-6 py-4 font-semibold">Assigned Services</th>
                  <th className="px-6 py-4 font-semibold">Weekly Hours</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 bg-white">
                {filtered.map((p) => {
                  const hrs = hoursValue(p.weeklyHours);
                  const status = providerStatus(p);
                  return (
                    <tr key={p._id}>
                      <td className="px-6 py-6">
                        <div className="flex items-center gap-4">
                          <InitialAvatar name={p.name} image={p.photoUrl} />
                          <button type="button" className="text-left" onClick={() => { setEditing(p); setFormOpen(true); }}>
                            <p className="font-semibold text-slate-950">{p.name}</p>
                            <p className="text-sm text-slate-600">{p.title || 'Provider'}</p>
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-6 text-slate-950">{p.title || 'General Practice'}</td>
                      <td className="px-6 py-6">
                        <div className="flex max-w-44 flex-wrap gap-1">
                          {(p.services ?? []).slice(0, 2).map((s) => (
                            <span key={String(s._id ?? s)} className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                              {s.name ?? 'Service'}
                            </span>
                          ))}
                          {(p.services?.length ?? 0) > 2 && <span className="text-xs text-slate-500">+{p.services.length - 2} more</span>}
                        </div>
                      </td>
                      <td className="px-6 py-6">
                        <p className="font-medium text-slate-950">{hrs.toFixed(1)} hrs / week</p>
                        <div className="mt-2 h-1.5 w-32 rounded-full bg-slate-200">
                          <div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.min(100, (hrs / 45) * 100)}%` }} />
                        </div>
                      </td>
                      <td className="px-6 py-6"><AdminStatusPill status={status} /></td>
                      <td className="px-6 py-6 text-right">
                        <div className="inline-flex gap-2">
                          <Button variant="ghost" onClick={() => { setEditing(p); setFormOpen(true); }}>Edit</Button>
                          <Button variant={p.isActive ? 'secondary' : 'primary'} onClick={() => setToggling(p)}>
                            {p.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between bg-slate-50 px-6 py-4 text-sm text-slate-600">
            <span>Showing {filtered.length} of {providers.length} providers</span>
            <div className="flex gap-2">
              <button className="rounded-lg border border-slate-300 px-3 py-2 text-slate-400">‹</button>
              <button className="rounded-lg border border-slate-300 px-3 py-2">›</button>
            </div>
          </div>
        </AdminPanel>
      </DataState>

      <ProviderFormModal open={formOpen} onClose={() => setFormOpen(false)} provider={editing} />

      <ConfirmDialog
        open={Boolean(toggling)}
        onCancel={() => setToggling(null)}
        onConfirm={() => toggleMutation.mutate(toggling)}
        loading={toggleMutation.isPending}
        danger={toggling?.isActive}
        title={toggling?.isActive ? 'Deactivate provider?' : 'Activate provider?'}
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
        message={toggling?.isActive ? 'Existing bookings are kept; this provider stops appearing in new bookings.' : 'This provider will appear in the booking flow again.'}
      />
    </div>
  );
}

export default AdminProvidersPage;
