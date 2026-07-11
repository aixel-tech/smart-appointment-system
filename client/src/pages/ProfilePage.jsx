import { useForm } from 'react-hook-form';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { updateMe } from '../api/auth.js';
import { applyServerErrors } from '../features/auth/applyServerErrors.js';
import { Card } from '../components/Card.jsx';
import { Button } from '../components/Button.jsx';
import { FormField } from '../components/FormField.jsx';
import toast from 'react-hot-toast';

// Profile view + edit (name/phone only — email/role immutable, T-014).
export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' } });

  const onSubmit = async (values) => {
    try {
      const { user: updated } = await updateMe({ name: values.name, phone: values.phone || undefined });
      updateUser(updated);
      toast.success('Profile updated.');
    } catch (err) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">Your profile</h1>
      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Name" error={errors.name?.message} {...register('name', { required: 'Name is required' })} />
          <FormField label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
          <div>
            <p className="block text-sm font-medium text-slate-700 mb-1">Email</p>
            <p className="text-sm text-slate-500">{user?.email} (cannot be changed)</p>
          </div>
          {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Save changes
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default ProfilePage;
