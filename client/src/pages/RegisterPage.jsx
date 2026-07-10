import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { registerSchema } from '../features/auth/schemas.js';
import { applyServerErrors } from '../features/auth/applyServerErrors.js';
import { Button } from '../components/Button.jsx';
import { FormField } from '../components/FormField.jsx';

export function RegisterPage() {
  const { user, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registerSchema) });

  if (user) return <Navigate to={next} replace />;

  const onSubmit = async (values) => {
    // Drop an empty optional phone rather than sending "".
    const payload = { ...values };
    if (!payload.phone) delete payload.phone;
    try {
      await registerUser(payload);
      navigate(next, { replace: true });
    } catch (err) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-8 bg-white rounded-xl shadow-sm p-8">
      <h1 className="text-2xl font-semibold text-slate-900">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">Book appointments in seconds.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <FormField
          label="Full name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormField
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />

        {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}

        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign up
        </Button>
      </form>

      <p className="mt-6 text-sm text-slate-600 text-center">
        Already have an account?{' '}
        <Link
          to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="text-primary hover:text-primary-dark font-medium"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}

export default RegisterPage;
