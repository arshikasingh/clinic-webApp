import { useEffect, useState } from "react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Stethoscope, CalendarClock, Receipt } from "lucide-react";
import { api } from "@/lib/api";

export default function Analytics() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/analytics/overview").then((r) => setData(r.data)); }, []);

  if (!data) return <p className="text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-6" data-testid="analytics-page">
      <div>
        <p className="eyebrow">Insights</p>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Analytics</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Users} label="Patients" value={data.patients} />
        <Kpi icon={Stethoscope} label="Doctors" value={data.doctors} />
        <Kpi icon={CalendarClock} label="Appointments" value={data.appointments_total} />
        <Kpi icon={Receipt} label="Revenue" value={`₹${data.revenue_total.toLocaleString()}`} />
      </div>

      <Card>
        <CardContent className="p-6">
          <h2 className="font-display text-lg font-bold">Revenue · last 7 days</h2>
          <p className="text-sm text-muted-foreground">Collected payments by day</p>
          <div className="mt-6 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.revenue_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <h2 className="font-display text-lg font-bold">Appointments by doctor</h2>
          <div className="mt-6 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.doctor_stats}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="doctor" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ icon: Icon, label, value }) {
  return (
    <Card><CardContent className="p-6">
      <div className="flex items-center justify-between"><p className="eyebrow">{label}</p><Icon className="h-4 w-4 text-primary" /></div>
      <p className="font-display mt-3 text-2xl font-bold">{value}</p>
    </CardContent></Card>
  );
}
