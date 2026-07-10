import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Card } from '../../components/Card.jsx';
import { Button } from '../../components/Button.jsx';
import { FormField } from '../../components/FormField.jsx';
import { Select } from '../../components/Select.jsx';
import { DataState } from '../../components/DataState.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { blockFormSchema } from '../../features/admin/schemas.js';
import { listAdminProviders, listBlocks, createBlock, deleteBlock } from '../../api/catalog.js';

// NOTE: block times are entered in the single business time zone (D-09) and
// combined into UTC instants. This uses the admin's browser locale for the
// conversion; the dedicated business-TZ helper arrives with the booking flow.
function toUtcIso(date, hhmm) {
  return new Date(`${date}T${hhmm}:00`).toISOString();
}
const fmt = (iso) => new Date(iso).toLocaleString();

export function AdminBlocksPage() {
  const qc = useQueryClient();
  const providersQuery = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });
  const blocksQuery = useQuery({ queryKey: ['admin', 'blocks'], queryFn: () => listBlocks() });

  const [deleting, setDeleting] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(blockFormSchema) });

  const createMutation = useMutation({
    mutationFn: (values) =>
      createBlock({
        provider: values.provider,
        start: toUtcIso(values.date, values.start),
        end: toUtcIso(values.date, values.end),
        reason: values.reason || '',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'blocks'] });
      toast.success('Block added.');
      reset();
    },
    onError: () => toast.error('Could not create the block.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteBlock(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'blocks'] });
      toast.success('Block removed.');
      setDeleting(null);
    },
    onError: () => {
      toast.error('Could not remove the block.');
      setDeleting(null);
    },
  });

  const providers = providersQuery.data ?? [];
  const blocks = blocksQuery.data ?? [];
  const providerName = (id) => providers.find((p) => p._id === id)?.name ?? 'Unknown';

  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">Blocked time</h1>

      <Card className="p-4 mb-6">
        <form
          onSubmit={handleSubmit((v) => createMutation.mutate(v))}
          className="grid gap-4 sm:grid-cols-2"
          noValidate
        >
          <Select label="Provider" error={errors.provider?.message} {...register('provider')}>
            <option value="">Select a provider…</option>
            {providers.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>
          <FormField label="Date" type="date" error={errors.date?.message} {...register('date')} />
          <FormField label="Start" type="time" step="1800" error={errors.start?.message} {...register('start')} />
          <FormField label="End" type="time" step="1800" error={errors.end?.message} {...register('end')} />
          <FormField label="Reason" placeholder="Lunch, holiday…" {...register('reason')} className="sm:col-span-2" />
          <div className="sm:col-span-2">
            <Button type="submit" loading={createMutation.isPending}>
              Add block
            </Button>
          </div>
        </form>
      </Card>

      <DataState
        query={blocksQuery}
        isEmpty={blocks.length === 0}
        emptyProps={{ icon: '🚫', message: 'No blocked time.' }}
      >
        <Card className="divide-y divide-slate-100">
          {blocks.map((b) => (
            <div key={b._id} className="p-4 flex justify-between items-center">
              <div>
                <p className="text-sm font-medium text-slate-900">{providerName(b.provider)}</p>
                <p className="text-sm text-slate-500">
                  {fmt(b.start)} → {fmt(b.end)}
                  {b.reason ? ` · ${b.reason}` : ''}
                </p>
              </div>
              <Button variant="danger" onClick={() => setDeleting(b)}>
                Delete
              </Button>
            </div>
          ))}
        </Card>
      </DataState>

      <ConfirmDialog
        open={Boolean(deleting)}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleteMutation.mutate(deleting._id)}
        loading={deleteMutation.isPending}
        danger
        title="Remove block?"
        confirmLabel="Delete"
        message="This frees the time for new bookings."
      />
    </div>
  );
}

export default AdminBlocksPage;
