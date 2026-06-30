import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  Stethoscope,
  Users,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const HERO_IMG =
  "https://images.unsplash.com/photo-1762625570087-6d98fca29531?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzl8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBjbGluaWMlMjB3YWl0aW5nJTIwcm9vbXxlbnwwfHx8fDE3ODI4MDMyNTZ8MA&ixlib=rb-4.1.0&q=85";

const FEATURE_IMG =
  "https://images.unsplash.com/photo-1631217873436-b0fa88e71f0a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzh8MHwxfHNlYXJjaHwzfHxkb2N0b3IlMjBzbWlsaW5nJTIwcGF0aWVudHxlbnwwfHx8fDE3ODI4MDMyNTZ8MA&ixlib=rb-4.1.0&q=85";

const FEATURES = [
  { icon: Users, title: "Patient records, organized", body: "Search, history, prescriptions, lab files — every detail in one calm timeline." },
  { icon: CalendarClock, title: "Smart scheduling", body: "Bookings, calendars and token queues that just work, from front desk to clinic." },
  { icon: Stethoscope, title: "Digital prescriptions", body: "A medicine database, dosage shortcuts, and printable Rx in seconds." },
  { icon: ClipboardList, title: "Invoices & payments", body: "Generate invoices, track payments, and watch revenue without spreadsheets." },
  { icon: ShieldCheck, title: "Multi-tenant by default", body: "Each clinic gets its own isolated workspace, users, and settings." },
  { icon: Activity, title: "Built-in analytics", body: "Doctor performance, daily revenue, patient growth — at a glance." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 hero-grain opacity-60" aria-hidden />
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-12 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7"
          >
            <span className="eyebrow inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5" /> Multi-tenant Clinic SaaS
            </span>
            <h1 className="font-display mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Run your clinic like a <span className="text-primary">calm, modern practice</span>.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Verdant is the operating system for independent clinics — patients, doctors,
              appointments, prescriptions, billing and analytics, all under one roof. Built
              multi-tenant from day one so every clinic stays beautifully isolated.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/register">
                <Button data-testid="cta-start-clinic" size="lg" className="rounded-md">
                  Start your clinic free <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button data-testid="cta-login" size="lg" variant="outline" className="rounded-md">
                  Sign in
                </Button>
              </Link>
            </div>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-6 text-sm">
              <Stat k="No setup" v="Sign up & go" />
              <Stat k="Isolated" v="Per-clinic data" />
              <Stat k="Roles" v="Admin · Dr · Reception" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="lg:col-span-5"
          >
            <div className="relative overflow-hidden rounded-2xl border bg-card">
              <img src={HERO_IMG} alt="Modern clinic" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1c241e]/70 via-[#1c241e]/10 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 rounded-xl border bg-card/95 p-4 backdrop-blur">
                <p className="eyebrow">Today · Demo Clinic</p>
                <p className="font-display mt-1 text-lg font-bold">12 appointments · 3 active doctors</p>
                <p className="text-sm text-muted-foreground">Token #007 — Dr. Sarah Patel</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-muted/40 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <span className="eyebrow">Everything you need</span>
          <h2 className="font-display mt-3 max-w-2xl text-2xl font-bold leading-snug sm:text-3xl lg:text-4xl">
            One quiet system for everyone in the clinic.
          </h2>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="rounded-xl border bg-card p-6 transition-transform hover:-translate-y-1"
              >
                <f.icon className="h-6 w-6 text-primary" />
                <h3 className="font-display mt-4 text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Split */}
      <section className="py-20">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border">
              <img src={FEATURE_IMG} alt="Doctor" className="h-full w-full object-cover" />
            </div>
          </div>
          <div className="lg:col-span-6">
            <span className="eyebrow">Built for clinic teams</span>
            <h2 className="font-display mt-3 text-2xl font-bold sm:text-3xl lg:text-4xl">
              Four roles. One calm workflow.
            </h2>
            <ul className="mt-8 space-y-5">
              {[
                { t: "Admin", b: "Owns the clinic, manages staff, billing and analytics." },
                { t: "Doctor", b: "Sees today's queue, writes digital prescriptions, completes consults." },
                { t: "Reception", b: "Registers patients, books appointments and processes payments." },
                { t: "Patient", b: "Views appointments, prescriptions, and invoices in a private portal." },
              ].map((r) => (
                <li key={r.t} className="flex gap-4 border-l-2 border-primary/30 pl-4">
                  <div>
                    <p className="font-display text-base font-bold">{r.t}</p>
                    <p className="text-sm text-muted-foreground">{r.b}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Link to="/register" className="mt-10 inline-block">
              <Button data-testid="cta-register-bottom" size="lg">
                Create your clinic workspace <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
              <Stethoscope className="h-4 w-4" />
            </div>
            <span className="font-display font-bold">Verdant Clinic</span>
          </div>
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Verdant. Built for clinics.</p>
        </div>
      </footer>
    </div>
  );
}

function Stat({ k, v }) {
  return (
    <div>
      <p className="eyebrow">{k}</p>
      <p className="font-display mt-1 text-sm font-bold">{v}</p>
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Stethoscope className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold">Verdant</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/login">
            <Button data-testid="nav-login" variant="ghost" size="sm">Sign in</Button>
          </Link>
          <Link to="/register">
            <Button data-testid="nav-register" size="sm">Start free</Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
