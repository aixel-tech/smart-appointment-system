import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { updateMe } from '../api/auth.js';
import { applyServerErrors } from '../features/auth/applyServerErrors.js';
import { Button } from '../components/Button.jsx';
import { FormField } from '../components/FormField.jsx';

function PreferenceRow({ title, description, checked = true }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3">
      <div>
        <p className="font-semibold text-slate-950">{title}</p>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          checked ? 'bg-primary' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </span>
    </div>
  );
}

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
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Settings</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-normal text-slate-950">Profile & preferences</h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Manage your personal details, contact information, and appointment notifications.
          </p>
        </div>
      </div>

      <section className="mt-10 grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-2xl font-semibold text-white">
                {(user?.name?.[0] || user?.email?.[0] || 'U').toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold text-slate-950">{user?.name || 'Customer'}</h2>
                <p className="mt-1 truncate text-sm text-slate-500">{user?.email}</p>
                <span className="mt-3 inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold uppercase text-primary">
                  {user?.role || 'customer'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 p-6">
            <h3 className="text-lg font-semibold text-primary">Booking profile</h3>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              Your saved details are used to prefill future appointment bookings and reminders.
            </p>
          </div>
        </aside>

        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-xl font-semibold text-slate-950">Personal information</h2>
                <p className="mt-1 text-sm text-slate-500">Update your customer profile details.</p>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 grid gap-5 md:grid-cols-2" noValidate>
              <FormField
                label="Full name"
                error={errors.name?.message}
                {...register('name', { required: 'Name is required' })}
              />
              <FormField label="Phone number" type="tel" error={errors.phone?.message} {...register('phone')} />
              <div className="md:col-span-2">
                <p className="mb-1 block text-sm font-medium text-slate-700">Email address</p>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                  {user?.email} <span className="text-slate-400">(cannot be changed)</span>
                </div>
              </div>
              {errors.root && <p className="text-sm text-red-600 md:col-span-2">{errors.root.message}</p>}
              <div className="md:col-span-2">
                <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
                  Save changes
                </Button>
              </div>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-950">Notification preferences</h2>
            <p className="mt-1 text-sm text-slate-500">Choose how Smart Appointments keeps you updated.</p>
            <div className="mt-5 space-y-3">
              <PreferenceRow title="Appointment reminders" description="Receive reminders before upcoming bookings." />
              <PreferenceRow title="Booking confirmations" description="Get notified when a booking is confirmed." />
              <PreferenceRow title="Promotions and offers" description="Occasional service discounts and updates." checked={false} />
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-950">Security</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Password and session controls can be added here as the account area grows.
              </p>
              <Button variant="secondary" className="mt-5" disabled>
                Change password
              </Button>
            </div>
            <div className="rounded-xl bg-primary p-6 text-white shadow-sm">
              <h2 className="text-lg font-semibold">Need help?</h2>
              <p className="mt-3 text-sm leading-6 text-teal-50">
                Contact support if your account details need manual correction.
              </p>
              <button type="button" className="mt-5 font-semibold underline">
                Contact Support
              </button>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

export default ProfilePage;
