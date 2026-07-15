import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Button } from '../../components/Button.jsx';
import { FormField } from '../../components/FormField.jsx';
import { Select } from '../../components/Select.jsx';
import { DataState } from '../../components/DataState.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { blockFormSchema } from '../../features/admin/schemas.js';
import { listAdminProviders, listBlocks, createBlock, deleteBlock } from '../../api/catalog.js';
import {
  AdminIcon,
  AdminPageHeader,
  AdminPanel,
  AdminSelect,
} from '../../components/admin/AdminUi.jsx';
import { formatInBusinessTz } from '../../lib/time.js';

function toUtcIso(date, hhmm) {
  return new Date(`${date}T${hhmm}:00`).toISOString();
}

function reasonTone(reason = '') {
  const r = reason.toLowerCase();
  if (r.includes('holiday')) return ['Public Holiday', 'bg-red-100 text-red-700', 'bg-red-600'];
  if (r.includes('vacation') || r.includes('leave')) return ['Personal Leave', 'bg-orange-100 text-orange-700', 'bg-orange-700'];
  return ['General Block', 'bg-slate-100 text-slate-600', 'bg-slate-400'];
}

export function AdminBlocksPage() {
  const qc = useQueryClient();
  const providersQuery = useQuery({ queryKey: ['admin', 'providers'], queryFn: listAdminProviders });
  const [providerFilter, setProviderFilter] = useState('');
  const [reasonFilter, setReasonFilter] = useState('');
  const blocksQuery = useQuery({ queryKey: ['admin', 'blocks', providerFilter], queryFn: () => listBlocks(providerFilter ? { provider: providerFilter } : undefined) });

  const [deleting, setDeleting] = useState(null);
  const [showForm, setShowForm] = useState(false);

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
      setShowForm(false);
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
  const filteredBlocks = useMemo(() => {
    if (!reasonFilter) return blocks;
    return blocks.filter((b) => reasonTone(b.reason)[0] === reasonFilter);
  }, [blocks, reasonFilter]);
  const providerName = (id) => providers.find((p) => String(p._id) === String(id))?.name ?? 'All Providers';
  const blockedDays = Math.max(0, filteredBlocks.reduce((sum, b) => sum + (new Date(b.end) - new Date(b.start)) / 86400000, 0));
  const availability = providers.length ? Math.max(0, Math.round(100 - (blockedDays / Math.max(1, providers.length * 7)) * 100)) : 100;

  return (
    <div>
      <AdminPageHeader
        title="Blocked Time Management"
        subtitle="Configure operational downtime, staff holidays, and recurring breaks."
        actions={<Button className="h-14 gap-2 px-8" onClick={() => setShowForm((v) => !v)}><AdminIcon name="plus" />Add Blocked Time</Button>}
      />

      <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex rounded-xl border border-slate-300 bg-slate-100 p-1">
          <button className="rounded-lg bg-white px-8 py-3 text-sm font-semibold text-primary shadow-sm">Hybrid View</button>
          <button className="px-8 py-3 text-sm font-semibold text-slate-700">Table View</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminSelect value={providerFilter} onChange={setProviderFilter}>
            <option value="">All Providers</option>
            {providers.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </AdminSelect>
          <AdminSelect value={reasonFilter} onChange={setReasonFilter}>
            <option value="">Reason: All</option>
            <option value="General Block">General Block</option>
            <option value="Personal Leave">Personal Leave</option>
            <option value="Public Holiday">Public Holiday</option>
          </AdminSelect>
        </div>
      </div>

      {showForm && (
        <AdminPanel className="mb-7 p-5">
          <form onSubmit={handleSubmit((v) => createMutation.mutate(v))} className="grid gap-4 md:grid-cols-5" noValidate>
            <Select label="Provider" error={errors.provider?.message} {...register('provider')}>
              <option value="">Select provider…</option>
              {providers.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </Select>
            <FormField label="Date" type="date" error={errors.date?.message} {...register('date')} />
            <FormField label="Start" type="time" step="1800" error={errors.start?.message} {...register('start')} />
            <FormField label="End" type="time" step="1800" error={errors.end?.message} {...register('end')} />
            <FormField label="Reason" placeholder="Holiday, vacation…" {...register('reason')} />
            <div className="md:col-span-5">
              <Button type="submit" loading={createMutation.isPending}>Save Block</Button>
            </div>
          </form>
        </AdminPanel>
      )}

      <AdminPanel className="mb-7 p-7">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="flex items-center gap-3 text-lg font-semibold text-slate-950"><AdminIcon name="calendar" />December 2024 Schedule Overview</h2>
          <div className="flex gap-8 text-2xl">‹ ›</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          {[15, 16, 17, 18].map((day, index) => (
            <div key={day} className={`flex h-32 items-center justify-center rounded-lg border text-sm font-semibold ${index === 2 ? 'border-2 border-primary bg-teal-50 text-primary' : index === 3 ? 'border-slate-200 bg-slate-100' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
              {day}
            </div>
          ))}
        </div>
        <div className="mt-7 flex flex-wrap gap-6 rounded-lg bg-slate-100 p-4 text-sm text-slate-700">
          <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-slate-400" />General Block</span>
          <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-orange-700" />Personal</span>
          <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-red-600" />Public Holiday</span>
        </div>
      </AdminPanel>

      <section className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_360px]">
        <DataState query={blocksQuery} isEmpty={filteredBlocks.length === 0} emptyProps={{ icon: 'blocks', message: 'No blocked time.' }}>
          <div className="space-y-5">
            {filteredBlocks.map((b) => {
              const [label, badge, dot] = reasonTone(b.reason);
              return (
                <AdminPanel key={b._id} className="p-6">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-5">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 text-center text-slate-600">
                        <p className="text-sm uppercase">{formatInBusinessTz(b.start, 'MMM')}</p>
                        <p className="text-xl">{formatInBusinessTz(b.start, 'dd')}</p>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold text-slate-950">{b.reason || label}</h3>
                          <span className={`rounded px-2 py-1 text-xs font-medium uppercase ${badge}`}>{label}</span>
                        </div>
                        <p className="mt-2 text-slate-700">{formatInBusinessTz(b.start, 'MMM d, yyyy hh:mm a')} - {formatInBusinessTz(b.end, 'MMM d, yyyy hh:mm a')}</p>
                        <p className="mt-2 text-slate-600">{providerName(b.provider)}</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setDeleting(b)} className="rounded-lg p-2 text-slate-600 hover:bg-red-50 hover:text-red-600">
                      <AdminIcon name="blocks" />
                    </button>
                  </div>
                </AdminPanel>
              );
            })}
          </div>
        </DataState>

        <aside className="space-y-6">
          <AdminPanel className="border-teal-200 bg-teal-50 p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Operational Impact</p>
            <p className="mt-6 text-slate-700">Blocked Days (This Month)</p>
            <div className="mt-2 flex items-end justify-between">
              <p className="text-4xl font-semibold text-slate-950">{blockedDays.toFixed(1)} <span className="text-lg font-normal">days</span></p>
              <div className="rounded-lg bg-teal-100 p-3 text-primary"><AdminIcon name="trend" /></div>
            </div>
            <div className="mt-7 flex justify-between text-sm font-semibold"><span>Staff Availability</span><span>{availability}%</span></div>
            <div className="mt-2 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-primary" style={{ width: `${availability}%` }} /></div>
          </AdminPanel>
          <AdminPanel className="p-6">
            <h3 className="text-lg font-semibold text-slate-950">Staff Capacity Note</h3>
            <p className="mt-3 leading-7 text-slate-700">Multiple staff members may have overlapping downtime. Consider adjusting service availability during holidays.</p>
            <button type="button" className="mt-5 inline-flex items-center gap-2 font-semibold text-primary">Manage Schedules →</button>
          </AdminPanel>
        </aside>
      </section>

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
