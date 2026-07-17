import { Link } from 'react-router-dom';

function BrandMark() {
  return (
    <div className="flex items-center justify-center gap-3 text-primary">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
          <path
            fill="currentColor"
            d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12A2.5 2.5 0 0 1 19.5 21h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .28.22.5.5.5h15a.5.5 0 0 0 .5-.5V10ZM4.5 6a.5.5 0 0 0-.5.5V8h16V6.5a.5.5 0 0 0-.5-.5h-15Z"
          />
        </svg>
      </span>
      <span className="text-2xl font-bold tracking-normal">Smart Appointments</span>
    </div>
  );
}

function InsightCard({ icon, value, label }) {
  return (
    <div className="rounded-lg border border-white/15 bg-white/10 p-6 text-center shadow-sm backdrop-blur">
      <div className="mx-auto mb-3 flex h-8 w-8 items-center justify-center text-teal-200">{icon}</div>
      <div className="text-3xl font-bold text-white">{value}</div>
      <div className="mt-1 text-xs font-bold uppercase tracking-widest text-teal-100/80">{label}</div>
    </div>
  );
}

export function AuthShell({ mode = 'login', children, next = '/' }) {
  const isLogin = mode === 'login';
  const switchTo = isLogin ? '/register' : '/login';
  const switchHref = `${switchTo}${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`;

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-primary px-8 py-10 text-white lg:flex lg:flex-col lg:justify-center xl:px-14">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(45,212,191,0.22),transparent_34%),linear-gradient(145deg,#0f766e_0%,#0b5f59_54%,#0a4f4a_100%)]" />
        <div className="relative max-w-xl">
          <h1 className="max-w-lg text-4xl font-bold leading-tight tracking-normal xl:text-5xl">
            The smartest way to manage your time.
          </h1>
          <p className="mt-6 max-w-md text-base font-medium leading-7 text-teal-100/85">
            Automate scheduling, reduce no-shows, and give clients a premium booking
            experience with one appointment workspace.
          </p>

          <div className="mt-10 rounded-lg border border-white/15 bg-white/10 p-5 shadow-lg shadow-teal-950/20 backdrop-blur">
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs font-bold uppercase tracking-widest text-teal-100/75">
                Next Appointment
              </div>
              <span className="rounded-full bg-teal-200 px-3 py-1 text-xs font-bold text-teal-900">
                Confirmed
              </span>
            </div>
            <div className="mt-5 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-primary ring-4 ring-white/10">
                SJ
              </div>
              <div>
                <div className="font-semibold text-white">Dr. Sarah Jenkins</div>
                <div className="mt-1 text-sm text-teal-100/75">
                  Executive Health Consult - 09:30 AM
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <InsightCard
              value="24%"
              label="Efficiency gain"
              icon={
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
                  <path
                    fill="currentColor"
                    d="M4 17.5 9.2 12l3.2 3.1L19 8.1V12h2V4h-8v2h4.5l-5.2 5.5-3.2-3.1L2.5 16 4 17.5Z"
                  />
                </svg>
              }
            />
            <InsightCard
              value="142"
              label="Slots booked"
              icon={
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
                  <path
                    fill="currentColor"
                    d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12A2.5 2.5 0 0 1 19.5 21h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .28.22.5.5.5h15a.5.5 0 0 0 .5-.5V10Zm-5.3 2.3-3.6 3.6-1.8-1.8-1.4 1.4 3.2 3.2 5-5-1.4-1.4Z"
                  />
                </svg>
              }
            />
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <BrandMark />

          <div className="mt-10">
            <h2 className="text-3xl font-bold tracking-normal text-slate-900">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-2 text-sm font-medium text-slate-500">
              {isLogin
                ? 'Enter your credentials to access your dashboard.'
                : 'Start booking and managing appointments in minutes.'}
            </p>
          </div>

          {children}

          <div className="mt-7 flex items-center gap-4">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Or continue with
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-400 text-xs">
                G
              </span>
              Google
            </button>
            <button
              type="button"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 text-slate-600">
                <path
                  fill="currentColor"
                  d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2v10h16V7H4Zm3 3h6v2H7v-2Zm0 4h4v2H7v-2Zm8.5-.5L13 11h2v-1h2v1h2v2h-2v1h-2v-1Z"
                />
              </svg>
              SSO
            </button>
          </div>

          <p className="mt-7 text-center text-sm font-semibold text-slate-500">
            {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
            <Link to={switchHref} className="font-bold text-primary hover:text-primary-dark">
              {isLogin ? 'Create account' : 'Sign in'}
            </Link>
          </p>

          <p className="mt-14 text-center text-xs font-semibold text-slate-300">
            (c) 2026 Smart Appointments. Trusted by growing service teams.
          </p>
        </div>
      </section>
    </div>
  );
}

export default AuthShell;
