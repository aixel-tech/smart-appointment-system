import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../../components/Button.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DataState } from '../../components/DataState.jsx';
import { ServiceFormModal } from '../../features/admin/ServiceFormModal.jsx';
import { listAdminServices, updateService } from '../../api/catalog.js';
import { formatPrice } from '../../lib/format.js';
import {
  AdminIcon,
  AdminPageHeader,
  AdminPanel,
  AdminSearch,
  AdminSelect,
  AdminStatCard,
  AdminStatusPill,
  InitialAvatar,
} from '../../components/admin/AdminUi.jsx';

function serviceCategory(service) {
  const text = `${service.name} ${service.description}`.toLowerCase();
  if (text.includes('consult')) return 'Consultation';
  if (text.includes('wellness') || text.includes('therapy') || text.includes('massage')) return 'Wellness';
  if (text.includes('dental') || text.includes('teeth') || text.includes('root')) return 'Dental';
  return 'Medical';
}

export function AdminServicesPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'services'], queryFn: listAdminServices });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const toggleMutation = useMutation({
    mutationFn: (svc) => updateService(svc._id, { isActive: !svc.isActive }),
    onSuccess: (_data, svc) => {
      qc.invalidateQueries({ queryKey: ['admin', 'services'] });
      toast.success(svc.isActive ? 'Service deactivated.' : 'Service activated.');
      setToggling(null);
    },
    onError: () => {
      toast.error('Could not update the service.');
      setToggling(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (svc) => {
    setEditing(svc);
    setFormOpen(true);
  };

  const services = query.data ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      const cat = serviceCategory(s);
      const matchesSearch = !q || [s.name, s.description, cat].some((v) => String(v || '').toLowerCase().includes(q));
      const matchesCategory = !category || cat === category;
      const matchesStatus = !status || (status === 'active' ? s.isActive : !s.isActive);
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [category, search, services, status]);
  const activeCount = services.filter((s) => s.isActive).length;
  const averagePrice = services.length ? Math.round(services.reduce((sum, s) => sum + s.price, 0) / services.length) : 0;
  const popular = services[0]?.name ?? '—';

  return (
    <div>
      <AdminPageHeader
        title="Services Management"
        subtitle="Configure your available services, pricing, and operational durations."
        actions={<Button onClick={openCreate} className="h-11 gap-2"><AdminIcon name="plus" />Add Service</Button>}
      />

      <section className="mb-7 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Total Services" value={services.length || '—'} icon="services" />
        <AdminStatCard label="Active Now" value={activeCount || '—'} icon="trend" />
        <AdminStatCard label="Most Popular" value={popular} icon="trend" />
        <AdminStatCard label="Average Price" value={averagePrice ? formatPrice(averagePrice) : '—'} icon="money" />
      </section>

      <AdminPanel className="mb-6 p-4">
        <div className="grid gap-4 lg:grid-cols-[minmax(280px,1fr)_170px_150px]">
          <AdminSearch value={search} onChange={setSearch} placeholder="Search services by name or category..." />
          <AdminSelect value={category} onChange={setCategory}>
            <option value="">All Categories</option>
            <option value="Medical">Medical</option>
            <option value="Wellness">Wellness</option>
            <option value="Dental">Dental</option>
            <option value="Consultation">Consultation</option>
          </AdminSelect>
          <AdminSelect value={status} onChange={setStatus}>
            <option value="">Status: All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </AdminSelect>
        </div>
      </AdminPanel>

      <DataState query={query} isEmpty={filtered.length === 0} emptyProps={{ icon: 'services', message: 'No services match these filters.', action: <Button onClick={openCreate}>Add Service</Button> }}>
        <AdminPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead className="bg-slate-100 text-sm text-slate-700">
                <tr>
                  <th className="px-6 py-4 font-semibold">Service Name</th>
                  <th className="px-6 py-4 font-semibold">Category</th>
                  <th className="px-6 py-4 font-semibold">Duration</th>
                  <th className="px-6 py-4 font-semibold">Price</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 bg-white">
                {filtered.map((s, index) => (
                  <tr key={s._id} className={!s.isActive ? 'opacity-55' : ''}>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-4">
                        <InitialAvatar name={s.name} tone={index % 2 ? 'peach' : 'teal'} />
                        <button type="button" className="text-left" onClick={() => openEdit(s)}>
                          <p className="font-semibold text-slate-950">{s.name}</p>
                          <p className="mt-1 max-w-xs text-sm text-slate-600 line-clamp-2">{s.description || 'No description'}</p>
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-5"><span className="rounded-md bg-slate-100 px-2 py-1 text-sm font-medium uppercase text-slate-600">{serviceCategory(s)}</span></td>
                    <td className="px-6 py-5 text-slate-950">{s.durationMinutes} mins</td>
                    <td className="px-6 py-5 font-semibold text-primary">{formatPrice(s.price)}</td>
                    <td className="px-6 py-5"><AdminStatusPill status={s.isActive ? 'active' : 'inactive'} /></td>
                    <td className="px-6 py-5 text-right">
                      <div className="inline-flex gap-2">
                        <Button variant="ghost" onClick={() => openEdit(s)}>Edit</Button>
                        <Button variant={s.isActive ? 'secondary' : 'primary'} onClick={() => setToggling(s)}>
                          {s.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between bg-slate-50 px-6 py-4 text-sm text-slate-600">
            <span>Showing 1 to {filtered.length} of {services.length} services</span>
            <div className="flex items-center gap-2">
              <button className="rounded-lg border border-slate-300 px-3 py-2 text-slate-400">‹</button>
              <button className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">1</button>
              <button className="rounded-lg border border-slate-300 px-3 py-2">›</button>
            </div>
          </div>
        </AdminPanel>
      </DataState>

      <ServiceFormModal open={formOpen} onClose={() => setFormOpen(false)} service={editing} />

      <ConfirmDialog
        open={Boolean(toggling)}
        onCancel={() => setToggling(null)}
        onConfirm={() => toggleMutation.mutate(toggling)}
        loading={toggleMutation.isPending}
        danger={toggling?.isActive}
        title={toggling?.isActive ? 'Deactivate service?' : 'Activate service?'}
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
        message={toggling?.isActive ? 'Existing bookings are kept; new bookings will be disabled for this service.' : 'This service will appear in the booking flow again.'}
      />
    </div>
  );
}

export default AdminServicesPage;
