import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { loginSchema } from '../features/auth/schemas.js';
import { applyServerErrors } from '../features/auth/applyServerErrors.js';
import { Button } from '../components/Button.jsx';
import { FormField } from '../components/FormField.jsx';
import { AuthShell } from '../features/auth/AuthShell.jsx';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) });

  // Already logged in → don't show the form (FE §3).
  if (user) return <Navigate to={next} replace />;

  const onSubmit = async (values) => {
    try {
      await login(values);
      navigate(next, { replace: true });
    } catch (err) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <AuthShell mode="login" next={next}>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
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
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register('password')}
        />

        {errors.root && <p className="text-sm text-red-600">{errors.root.message}</p>}

        <div className="flex justify-end">
          <Link to="/login" className="text-xs font-bold text-primary hover:text-primary-dark">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={isSubmitting} className="h-12 w-full text-sm font-bold">
          Sign In
        </Button>
      </form>
    </AuthShell>
  );
}

export default LoginPage;
