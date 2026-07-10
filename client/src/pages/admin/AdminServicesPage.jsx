import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Card } from '../../components/Card.jsx';
import { Button } from '../../components/Button.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DataState } from '../../components/DataState.jsx';
import { ServiceFormModal } from '../../features/admin/ServiceFormModal.jsx';
import { listAdminServices, updateService } from '../../api/catalog.js';
import { formatPrice } from '../../lib/format.js';

export function AdminServicesPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'services'], queryFn: listAdminServices });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null); // service pending activate/deactivate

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

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Services</h1>
        <Button onClick={openCreate}>New service</Button>
      </div>

      <DataState
        query={query}
        isEmpty={services.length === 0}
        emptyProps={{
          icon: '🩺',
          message: 'No services yet.',
          action: <Button onClick={openCreate}>Create your first service</Button>,
        }}
      >
        <Card className="overflow-hidden">
          {/* Table on md+, stacked cards below (FE §2). */}
          <table className="hidden md:table w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-3 text-slate-900">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.durationMinutes} min</td>
                  <td className="px-4 py-3 text-slate-600">{formatPrice(s.price)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button variant="ghost" onClick={() => openEdit(s)}>
                      Edit
                    </Button>
                    <Button
                      variant={s.isActive ? 'secondary' : 'primary'}
                      onClick={() => setToggling(s)}
                    >
                      {s.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="md:hidden divide-y divide-slate-100">
            {services.map((s) => (
              <div key={s._id} className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-slate-900">{s.name}</p>
                    <p className="text-sm text-slate-500">
                      {s.durationMinutes} min · {formatPrice(s.price)}
                    </p>
                  </div>
                  <StatusBadge status={s.isActive ? 'active' : 'inactive'} />
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="ghost" onClick={() => openEdit(s)}>
                    Edit
                  </Button>
                  <Button
                    variant={s.isActive ? 'secondary' : 'primary'}
                    onClick={() => setToggling(s)}
                  >
                    {s.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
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
        message={
          toggling?.isActive
            ? 'Existing bookings are kept; new bookings will be disabled for this service.'
            : 'This service will appear in the booking flow again.'
        }
      />
    </div>
  );
}

export default AdminServicesPage;
