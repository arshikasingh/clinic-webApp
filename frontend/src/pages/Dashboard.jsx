import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, CalendarClock, FileText, Receipt, ArrowRight, Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const greetings = ["Good day", "Welcome back", "Hello again"];

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [appts, setAppts] = useState([]);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    (async () => {
      try {
        if (user?.role !== "patient") {
          const { data } = await api.get("/analytics/overview");
          setStats(data);
        }
        const { data: a } = await api.get("/appointments", { params: { date: today } });
        setAppts(a);
      } catch (_e) { /* noop */ }
    })();
  }, [user?.role, today]);

  const g = greetings[Math.floor(Math.random() * greetings.length)];

  return (
    <div className="space-y-8" data-testid="dashboard-root">
      <div>
        <p className="eyebrow">{g}</p>
        <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">Hi, {user?.name?.split(" ")[0]}.</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s what&apos;s happening in your clinic today.</p>
      </div>

      {user?.role !== "patient" && stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard testid="stat-patients" icon={Users} label="Patients" value={stats.patients} hint="Total registered" />
          <StatCard testid="stat-appts-today" icon={CalendarClock} label="Today" value={stats.appointments_today} hint="Appointments" />
          <StatCard testid="stat-revenue" icon={Receipt} label="Revenue" value={`₹${stats.revenue_total.toLocaleString()}`} hint="Collected" />
          <StatCard testid="stat-pending" icon={Activity} label="Pending" value={`₹${stats.revenue_pending.toLocaleString()}`} hint="Unpaid invoices" />
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold">Today&apos;s appointments</h2>
              <p className="text-sm text-muted-foreground">{today}</p>
            </div>
            <Link to="/app/appointments">
              <Button size="sm" variant="outline" data-testid="view-all-appointments">View all <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
            </Link>
          </div>
          {appts.length === 0 ? (
            <p className="rounded-md border border-dashed py-10 text-center text-sm text-muted-foreground">No appointments scheduled today.</p>
          ) : (
            <ul className="divide-y">
              {appts.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-3" data-testid={`appt-row-${a.id}`}>
                  <div className="flex items-center gap-4">
                    <div className="grid h-10 w-10 place-items-center rounded-md bg-primary/10 text-primary text-sm font-bold">#{a.token_no}</div>
                    <div>
                      <p className="font-semibold">{a.patient_name}</p>
                      <p className="text-xs text-muted-foreground">{a.doctor_name} · {new Date(a.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                    </div>
                  </div>
                  <Badge variant={a.status === "completed" ? "secondary" : "default"} className="capitalize">{a.status.replace("_", " ")}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {user?.role === "admin" && stats?.doctor_stats?.length > 0 && (
        <Card>
          <CardContent className="p-6">
            <h2 className="font-display text-lg font-bold">Doctor activity</h2>
            <p className="text-sm text-muted-foreground">Appointments per doctor (all-time)</p>
            <div className="mt-5 space-y-3">
              {stats.doctor_stats.map((d) => (
                <div key={d.doctor} className="flex items-center gap-3">
                  <div className="w-40 truncate text-sm">{d.doctor}</div>
                  <div className="h-2 flex-1 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, d.count * 6)}%` }} />
                  </div>
                  <div className="w-10 text-right text-sm font-semibold">{d.count}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint, testid }) {
  return (
    <Card className="transition-transform hover:-translate-y-1" data-testid={testid}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <p className="eyebrow">{label}</p>
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <p className="font-display mt-3 text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
