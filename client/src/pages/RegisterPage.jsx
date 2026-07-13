import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { registerSchema } from '../features/auth/schemas.js';
import { applyServerErrors } from '../features/auth/applyServerErrors.js';
import { Button } from '../components/Button.jsx';
import { FormField } from '../components/FormField.jsx';
import { AuthShell } from '../features/auth/AuthShell.jsx';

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
    <AuthShell mode="register" next={next}>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
        <FormField
          label="Full name"
          autoComplete="name"
          placeholder="Your full name"
          error={errors.name?.message}
          {...register('name')}
        />
        <FormField
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a secure password"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormField
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
          placeholder="+92 300 0000000"
          error={errors.phone?.message}
          {...register('phone')}
        />

        {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}

        <Button type="submit" loading={isSubmitting} className="h-12 w-full text-sm font-bold">
          Create Account
        </Button>
      </form>
    </AuthShell>
  );
}

export default RegisterPage;
