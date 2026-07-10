import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '../../components/Modal.jsx';
import { Button } from '../../components/Button.jsx';
import { FormField } from '../../components/FormField.jsx';
import { WeeklyHoursEditor } from '../../components/WeeklyHoursEditor.jsx';
import { providerFormSchema } from './schemas.js';
import { listAdminServices, createProvider, updateProvider } from '../../api/catalog.js';
import { applyServerErrors } from '../auth/applyServerErrors.js';

// Create/edit modal for a provider (FE §6.4): text fields via RHF, services
// multi-checkbox + WeeklyHoursEditor as local state, all validated together.
export function ProviderFormModal({ open, onClose, provider }) {
  const editing = Boolean(provider);
  const qc = useQueryClient();

  const servicesQuery = useQuery({
    queryKey: ['admin', 'services'],
    queryFn: listAdminServices,
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm();

  const [selectedServices, setSelectedServices] = useState([]);
  const [weeklyHours, setWeeklyHours] = useState([]);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    if (!open) return;
    reset({
      name: provider?.name ?? '',
      title: provider?.title ?? '',
      photoUrl: provider?.photoUrl ?? '',
    });
    setSelectedServices(provider?.services?.map(String) ?? []);
    setWeeklyHours(provider?.weeklyHours?.map((h) => ({ weekday: h.weekday, start: h.start, end: h.end })) ?? []);
    setFormError(null);
  }, [open, provider, reset]);

  const mutation = useMutation({
    mutationFn: (payload) =>
      editing ? updateProvider(provider._id, payload) : createProvider(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'providers'] });
      toast.success(editing ? 'Provider updated.' : 'Provider created.');
      onClose();
    },
    onError: (err) => applyServerErrors(err, setError),
  });

  const onSubmit = (fields) => {
    const payload = {
      name: fields.name,
      title: fields.title || '',
      photoUrl: fields.photoUrl || '',
      services: selectedServices,
      weeklyHours,
    };
    const parsed = providerFormSchema.safeParse(payload);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      setFormError(first?.message ?? 'Please check the form.');
      return;
    }
    setFormError(null);
    mutation.mutate(payload);
  };

  const toggleService = (id) =>
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );

  const services = servicesQuery.data ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit provider' : 'New provider'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="provider-form" loading={mutation.isPending}>
            {editing ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="provider-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          label="Name"
          error={errors.name?.message}
          {...register('name', { required: 'Name is required' })}
        />
        <FormField label="Title" placeholder="Dentist" {...register('title')} />
        <FormField label="Photo URL" placeholder="https://…" {...register('photoUrl')} />

        <div>
          <p className="text-sm font-medium text-slate-700 mb-1">Services offered</p>
          {services.length === 0 ? (
            <p className="text-sm text-slate-400">Create a service first.</p>
          ) : (
            <div className="space-y-1">
              {services.map((s) => (
                <label key={s._id} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={selectedServices.includes(String(s._id))}
                    onChange={() => toggleService(String(s._id))}
                  />
                  {s.name} {!s.isActive && <span className="text-slate-400">(inactive)</span>}
                </label>
              ))}
            </div>
          )}
        </div>

        <WeeklyHoursEditor value={weeklyHours} onChange={setWeeklyHours} />

        {formError && <p className="text-sm text-red-600">{formError}</p>}
        {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}
      </form>
    </Modal>
  );
}

export default ProviderFormModal;
