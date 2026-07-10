import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '../../components/Modal.jsx';
import { Button } from '../../components/Button.jsx';
import { FormField } from '../../components/FormField.jsx';
import { Select } from '../../components/Select.jsx';
import { serviceFormSchema } from './schemas.js';
import { createService, updateService } from '../../api/catalog.js';
import { applyServerErrors } from '../auth/applyServerErrors.js';
import { rupeesToPaisa, paisaToRupees } from '../../lib/format.js';

// Create/edit modal for a service. `service` present → edit mode.
export function ServiceFormModal({ open, onClose, service }) {
  const editing = Boolean(service);
  const qc = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(serviceFormSchema) });

  useEffect(() => {
    if (!open) return;
    reset({
      name: service?.name ?? '',
      description: service?.description ?? '',
      durationMinutes: service?.durationMinutes ?? 30,
      price: service ? paisaToRupees(service.price) : '',
    });
  }, [open, service, reset]);

  const mutation = useMutation({
    mutationFn: (values) => {
      const payload = {
        name: values.name,
        description: values.description || '',
        durationMinutes: values.durationMinutes,
        price: rupeesToPaisa(values.price),
      };
      return editing ? updateService(service._id, payload) : createService(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'services'] });
      toast.success(editing ? 'Service updated.' : 'Service created.');
      onClose();
    },
    onError: (err) => applyServerErrors(err, setError),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit service' : 'New service'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="service-form"
            loading={mutation.isPending}
          >
            {editing ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form
        id="service-form"
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
        className="space-y-4"
        noValidate
      >
        <FormField label="Name" error={errors.name?.message} {...register('name')} />
        <FormField
          label="Description"
          error={errors.description?.message}
          {...register('description')}
        />
        <Select
          label="Duration"
          error={errors.durationMinutes?.message}
          options={[30, 60, 90, 120].map((m) => ({ value: m, label: `${m} minutes` }))}
          {...register('durationMinutes')}
        />
        <FormField
          label="Price (Rs)"
          type="number"
          min="0"
          step="1"
          error={errors.price?.message}
          {...register('price')}
        />
        {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}
      </form>
    </Modal>
  );
}

export default ServiceFormModal;
