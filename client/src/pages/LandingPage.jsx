import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button.jsx';
import { listPublicServices } from '../api/catalog.js';
import { formatPrice } from '../lib/format.js';

const serviceVisuals = [
  {
    category: 'Medical',
    image:
      'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=900&q=80',
  },
  {
    category: 'Wellness',
    image:
      'https://images.unsplash.com/photo-1600618528240-fb9fc964b853?auto=format&fit=crop&w=900&q=80',
  },
  {
    category: 'Dental',
    image:
      'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=900&q=80',
  },
];

const featureCards = [
  {
    title: 'Online Booking',
    body: 'Let clients book 24/7 with a personalized link that syncs directly with your schedule.',
    icon: 'calendar',
  },
  {
    title: 'Secure Payments',
    body: 'Accept deposits or full payments upfront to reduce no-shows and stabilize cash flow.',
    icon: 'payment',
  },
  {
    title: 'Instant Confirmation',
    body: 'Automated SMS and email notifications keep you and your clients perfectly informed.',
    icon: 'bell',
  },
  {
    title: 'Flexible Rescheduling',
    body: 'Empower clients to reschedule within your set rules, saving hours of back-and-forth.',
    icon: 'refresh',
  },
];

const calendarDays = [
  { weekday: 'M', date: '12', label: 'Monday', appointments: 6 },
  { weekday: 'T', date: '13', label: 'Tuesday', appointments: 8 },
  { weekday: 'W', date: '14', label: 'Wednesday', appointments: 11 },
  { weekday: 'T', date: '15', label: 'Thursday', appointments: 7 },
  { weekday: 'F', date: '16', label: 'Friday', appointments: 10 },
  { weekday: 'S', date: '17', label: 'Saturday', appointments: 5 },
  { weekday: 'S', date: '18', label: 'Sunday', appointments: 4 },
];

const revenueBars = [22, 34, 48, 64, 78];

function FeatureIcon({ type }) {
  const paths = {
    calendar:
      'M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-12A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10Zm-5.3 2.3 1.4 1.4-4.4 4.4-2.8-2.8 1.4-1.4 1.4 1.4 3-3Z',
    payment:
      'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 3v2h16V9H4Zm2 5v2h5v-2H6Z',
    bell:
      'M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6h-1V11a6 6 0 0 0-5-5.9V3h-2v2.1A6 6 0 0 0 6 11v5H5v2h14v-2Z',
    refresh:
      'M17.7 6.3A8 8 0 0 0 4.3 10H2l3.5 3.5L9 10H6.4a6 6 0 0 1 9.9-2.3l1.4-1.4ZM18.5 10 15 13.5h2.6a6 6 0 0 1-9.9 2.3l-1.4 1.4A8 8 0 0 0 19.7 14H22l-3.5-4Z',
  };

  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-primary transition duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-white">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
        <path fill="currentColor" d={paths[type]} />
      </svg>
    </div>
  );
}

function HeroPreview() {
  const [selectedDate, setSelectedDate] = useState(2);
  const [selectedBar, setSelectedBar] = useState(4);
  const active = calendarDays[selectedDate];

  return (
    <div className="relative mx-auto max-w-2xl">
      <div className="grid gap-4 md:grid-cols-[1fr_190px]">
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xl shadow-slate-300/50 transition duration-300 hover:-translate-y-1 hover:shadow-teal-900/15">
          <div className="mb-5 flex items-center justify-between">
            <div className="text-sm font-medium text-slate-700">September 2024</div>
            <div className="flex gap-2 text-slate-500">
              <button type="button" className="rounded-md p-1 transition hover:bg-slate-100">
                &lt;
              </button>
              <button type="button" className="rounded-md p-1 transition hover:bg-slate-100">
                &gt;
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center">
            {calendarDays.map((day, index) => (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedDate(index)}
                className={`rounded-lg px-2 py-3 text-xs transition duration-200 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-primary ${
                  selectedDate === index
                    ? 'bg-primary text-white shadow-lg shadow-teal-900/20'
                    : 'text-slate-600 hover:bg-teal-50'
                }`}
                aria-label={`${day.label}, ${day.appointments} appointments`}
              >
                <span className="block font-semibold">{day.weekday}</span>
                <span className="mt-3 block">{day.date}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3">
          <button
            type="button"
            className="rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg"
          >
            <div className="text-[10px] font-bold uppercase text-primary">Upcoming</div>
            <div className="mt-2 text-sm font-semibold text-slate-950">Dental Checkup</div>
            <div className="mt-1 text-xs text-slate-500">09:30 AM</div>
          </button>
          <button
            type="button"
            className="rounded-lg border border-slate-200 bg-white/80 p-4 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg"
          >
            <div className="text-sm font-semibold text-slate-700">Yoga Class</div>
            <div className="mt-1 text-xs text-slate-500">02:00 PM</div>
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-slate-900 p-5 text-white shadow-2xl shadow-slate-400/60 transition duration-300 hover:-translate-y-1">
        <div className="flex items-end justify-between gap-6">
          <div>
            <div className="text-xs text-slate-300">Revenue Growth</div>
            <div className="mt-1 text-2xl font-bold">{active.appointments * 3 + selectedBar}.8%</div>
          </div>
          <div className="flex h-14 items-end gap-2">
            {revenueBars.map((height, index) => (
              <button
                key={height}
                type="button"
                onClick={() => setSelectedBar(index)}
                className={`w-3 rounded-sm transition duration-200 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-teal-200 ${
                  selectedBar === index ? 'bg-teal-300' : 'bg-primary/70'
                }`}
                style={{ height }}
                aria-label={`Revenue bar ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const navigate = useNavigate();
  const [selectedFeature, setSelectedFeature] = useState(0);
  const [selectedService, setSelectedService] = useState(null);
  const query = useQuery({ queryKey: ['services'], queryFn: listPublicServices });
  const services = (query.data ?? []).slice(0, 3);

  return (
    <div className="bg-white text-slate-950">
      <section className="relative overflow-hidden bg-slate-50">
        <div className="absolute left-10 top-16 h-40 w-40 rounded-full bg-teal-100/70 blur-3xl" />
        <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-slate-200/60 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[0.85fr_1.15fr] lg:px-10 lg:py-20">
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Trusted by 2,000+ businesses
            </div>
            <p className="mt-8 text-lg text-slate-700">
              Seamless Scheduling for Your <span className="text-primary">Business</span>
            </p>
            <h1 className="mt-6 max-w-xl text-4xl font-bold leading-tight tracking-normal text-slate-950 md:text-5xl">
              The all-in-one platform for clinics, salons, and consultants to automate booking,
              payments, and client management.
            </h1>
            <div className="mt-9 flex flex-wrap gap-4">
              <Button
                className="h-14 px-10 shadow-lg shadow-teal-900/20 transition duration-200 hover:-translate-y-1 active:translate-y-0"
                onClick={() => navigate('/book')}
              >
                Book Now
                <span aria-hidden="true">-&gt;</span>
              </Button>
              <Link to="/register">
                <Button variant="secondary" className="h-14 px-10 transition duration-200 hover:-translate-y-1">
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
          <HeroPreview />
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-8 px-6 text-sm font-semibold uppercase tracking-wider text-slate-500 lg:px-10">
          <span>Cliniq</span>
          <span>Salonflow</span>
          <span>Medhub</span>
          <span>Wellness+</span>
          <span>Dentax</span>
        </div>
      </section>

      <section id="features" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-xl font-medium text-slate-950">Why Smart Appointments?</h2>
            <p className="mt-5 text-sm leading-6 text-slate-600">
              Everything you need to manage your calendar and delight your clients without the
              administrative headache.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {featureCards.map((feature, index) => (
              <button
                key={feature.title}
                type="button"
                onClick={() => setSelectedFeature(index)}
                className={`group rounded-lg border bg-white p-8 text-left shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl hover:shadow-slate-200 focus:outline-none focus:ring-2 focus:ring-primary ${
                  selectedFeature === index ? 'border-teal-300 ring-2 ring-teal-100' : 'border-slate-200'
                }`}
              >
                <FeatureIcon type={feature.icon} />
                <h3 className="mt-8 text-base font-semibold text-slate-950 transition group-hover:text-primary">
                  {feature.title}
                </h3>
                <p className="mt-4 text-sm leading-6 text-slate-600">{feature.body}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="text-sm text-slate-700">Professional Services Made Simple</p>
              <h2 className="mt-5 max-w-2xl text-lg text-slate-950">
                Launch your booking page with standardized service cards designed for conversion.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="hidden items-center gap-2 text-sm font-medium text-primary transition hover:-translate-y-0.5 hover:text-primary-dark sm:inline-flex"
            >
              Explore all services <span aria-hidden="true">-&gt;</span>
            </button>
          </div>

          {query.isError ? (
            <div className="mt-10 rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
              Services could not be loaded right now.
            </div>
          ) : (
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {(services.length ? services : Array.from({ length: 3 })).map((service, index) => {
                const visual = serviceVisuals[index % serviceVisuals.length];
                const isSelected = selectedService === service?._id;
                return (
                  <article
                    key={service?._id ?? index}
                    onClick={() => service && setSelectedService(service._id)}
                    onKeyDown={(event) => {
                      if (service && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        setSelectedService(service._id);
                      }
                    }}
                    role="button"
                    tabIndex={service ? 0 : -1}
                    className={`group overflow-hidden rounded-lg border bg-white shadow-sm transition duration-300 hover:-translate-y-2 hover:shadow-xl hover:shadow-slate-200 focus:outline-none focus:ring-2 focus:ring-primary ${
                      isSelected ? 'border-teal-300 ring-2 ring-teal-100' : 'border-slate-200'
                    }`}
                  >
                    <div className="relative h-56 overflow-hidden bg-slate-100">
                      <img
                        src={visual.image}
                        alt=""
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                      <span className="absolute left-5 top-4 rounded-full bg-white px-3 py-1 text-[10px] font-bold uppercase text-slate-700 shadow-sm">
                        {visual.category}
                      </span>
                    </div>
                    <div className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <h3 className="text-lg font-semibold text-slate-950">
                          {service?.name ?? 'Loading service'}
                        </h3>
                        <span className="text-sm font-bold text-primary">
                          {service ? formatPrice(service.price) : ''}
                        </span>
                      </div>
                      <p className="mt-3 min-h-16 text-sm leading-6 text-slate-600">
                        {service?.description ?? 'Fetching current appointment details.'}
                      </p>
                      <Button
                        variant="secondary"
                        className="mt-5 h-11 w-full border-primary text-primary transition duration-200 group-hover:bg-primary group-hover:text-white"
                        disabled={!service}
                        onClick={(event) => {
                          event.stopPropagation();
                          navigate(`/book?serviceId=${service._id}`);
                        }}
                      >
                        Book Now
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="bg-slate-100/80 py-16">
        <div className="mx-auto max-w-7xl px-6 text-center lg:px-10">
          <h2 className="text-xl font-medium text-slate-950">Ready in Three Simple Steps</h2>
          <p className="mt-5 text-sm text-slate-600">
            Get your professional booking page live in under 15 minutes.
          </p>
          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {[
              ['1', 'Configure Your Profile', 'Connect your Google or Outlook calendar and set your working hours and buffer times.'],
              ['2', 'List Your Services', 'Define your offerings, durations, and pricing. Add custom intake forms for client data.'],
              ['3', 'Share & Automate', 'Embed the widget on your site or share your link. Watch your calendar fill up automatically.'],
            ].map(([number, title, body]) => (
              <div key={number} className="group">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary text-xl font-bold text-white shadow-lg shadow-teal-900/20 ring-8 ring-white transition duration-300 group-hover:-translate-y-2 group-hover:scale-105">
                  {number}
                </div>
                <h3 className="mt-8 text-base font-semibold text-slate-950 transition group-hover:text-primary">
                  {title}
                </h3>
                <p className="mx-auto mt-4 max-w-xs text-sm leading-6 text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl rounded-[28px] bg-primary p-10 text-white shadow-2xl shadow-teal-900/25 transition duration-300 hover:-translate-y-1 hover:shadow-teal-900/35 sm:p-12">
          <div className="text-2xl text-amber-300" aria-label="Five star rating">
            * * * * *
          </div>
          <blockquote className="mt-7 text-lg font-semibold leading-8">
            "Smart Appointments reduced our admin time by 70%. Our clients love the ease of
            booking, and the automated reminders have virtually eliminated our no-show problem."
          </blockquote>
          <div className="mt-8 flex items-center gap-4">
            <img
              src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=160&q=80"
              alt="Sarah Jenkins"
              className="h-12 w-12 rounded-full object-cover ring-2 ring-white/50"
            />
            <div>
              <div className="font-semibold">Sarah Jenkins</div>
              <div className="text-sm text-teal-100">Director at City Wellness Clinic</div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-16 text-center">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-xl font-medium text-slate-950">Ready to transform your workflow?</h2>
          <p className="mt-6 text-sm leading-6 text-slate-600">
            Join thousands of professionals who trust Smart Appointments to grow their business.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <Link to="/register">
              <Button className="h-12 px-10 shadow-lg shadow-teal-900/15 transition hover:-translate-y-1">
                Start Free Trial
              </Button>
            </Link>
            <Button variant="secondary" className="h-12 px-10 transition hover:-translate-y-1" onClick={() => navigate('/book')}>
              Book a Demo
            </Button>
          </div>
          <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
            No credit card required - 14-day free trial
          </p>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <div>
            <h2 className="font-semibold text-slate-950">Smart Appointments</h2>
            <p className="mt-2 text-xs text-slate-500">(c) 2026 Smart Appointments. All rights reserved.</p>
          </div>
          <div className="flex flex-wrap gap-8 text-sm text-slate-600">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Contact Support</span>
            <span>Security</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
