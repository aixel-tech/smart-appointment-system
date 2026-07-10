import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Card } from '../../components/Card.jsx';
import { Button } from '../../components/Button.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { DataState } from '../../components/DataState.jsx';
import { ProviderFormModal } from '../../features/admin/ProviderFormModal.jsx';
import { listAdminProviders, updateProvider } from '../../api/catalog.js';
import { WEEKDAYS } from '../../lib/format.js';

function hoursSummary(weeklyHours = []) {
  if (weeklyHours.length === 0) return 'No hours set';
  return weeklyHours
    .slice()
    .sort((a, b) => a.weekday - b.weekday)
    .map((h) => `${WEEKDAYS[h.weekday]} ${h.start}–${h.end}`)
    .join(', ');
}

export function AdminProvidersPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);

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

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Providers</h1>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          New provider
        </Button>
      </div>

      <DataState
        query={query}
        isEmpty={providers.length === 0}
        emptyProps={{
          icon: '👩‍⚕️',
          message: 'No providers yet.',
          action: (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              Add a provider
            </Button>
          ),
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {providers.map((p) => (
            <Card key={p._id} className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-slate-900">{p.name}</p>
                  <p className="text-sm text-slate-500">{p.title || '—'}</p>
                </div>
                <StatusBadge status={p.isActive ? 'active' : 'inactive'} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{hoursSummary(p.weeklyHours)}</p>
              <p className="mt-1 text-xs text-slate-400">
                {p.services?.length ?? 0} service(s) offered
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditing(p);
                    setFormOpen(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant={p.isActive ? 'secondary' : 'primary'}
                  onClick={() => setToggling(p)}
                >
                  {p.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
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
        message={
          toggling?.isActive
            ? 'Existing bookings are kept; this provider stops appearing in new bookings.'
            : 'This provider will appear in the booking flow again.'
        }
      />
    </div>
  );
}

export default AdminProvidersPage;
