import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Phone, Mail, MapPin, Droplet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";

export default function PatientDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/patients/${id}`).then((r) => setData(r.data));
  }, [id]);

  if (!data) return <p className="text-muted-foreground">Loading…</p>;
  const { patient, appointments, prescriptions, invoices } = data;

  return (
    <div className="space-y-6">
      <Link to="/app/patients" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Back to patients
      </Link>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">Patient</p>
              <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">{patient.name}</h1>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Phone className="h-4 w-4" /> {patient.phone}</span>
                {patient.email && <span className="inline-flex items-center gap-1"><Mail className="h-4 w-4" /> {patient.email}</span>}
                {patient.address && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" /> {patient.address}</span>}
                {patient.blood_group && <span className="inline-flex items-center gap-1"><Droplet className="h-4 w-4" /> {patient.blood_group}</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <Badge variant="secondary" className="capitalize">{patient.gender || "—"}</Badge>
              {patient.age && <Badge variant="outline">Age {patient.age}</Badge>}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="appointments">
        <TabsList>
          <TabsTrigger value="appointments" data-testid="tab-appointments">Appointments ({appointments.length})</TabsTrigger>
          <TabsTrigger value="prescriptions" data-testid="tab-prescriptions">Prescriptions ({prescriptions.length})</TabsTrigger>
          <TabsTrigger value="invoices" data-testid="tab-invoices">Invoices ({invoices.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="appointments">
          <Card><CardContent className="p-4">
            {appointments.length === 0 ? <Empty msg="No appointments yet" /> : (
              <ul className="divide-y">
                {appointments.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-semibold">{new Date(a.scheduled_at).toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">Token #{a.token_no} · {a.reason || "—"}</p>
                    </div>
                    <Badge className="capitalize">{a.status.replace("_", " ")}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="prescriptions">
          <Card><CardContent className="p-4">
            {prescriptions.length === 0 ? <Empty msg="No prescriptions" /> : (
              <ul className="space-y-4">
                {prescriptions.map((p) => (
                  <li key={p.id} className="rounded-md border p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{p.diagnosis}</p>
                      <span className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">by {p.doctor_name}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {p.items.map((m, i) => (
                        <li key={i} className="border-l-2 border-primary/30 pl-3">
                          <span className="font-medium">{m.medicine}</span> — {m.dosage}, {m.frequency}, {m.duration}
                        </li>
                      ))}
                    </ul>
                    {p.advice && <p className="mt-3 text-sm text-muted-foreground">Advice: {p.advice}</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="invoices">
          <Card><CardContent className="p-4">
            {invoices.length === 0 ? <Empty msg="No invoices" /> : (
              <ul className="divide-y">
                {invoices.map((i) => (
                  <li key={i.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-semibold">{i.number}</p>
                      <p className="text-xs text-muted-foreground">{new Date(i.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-lg font-bold">₹{i.total.toLocaleString()}</p>
                      <Badge variant={i.status === "paid" ? "secondary" : "default"} className="capitalize">{i.status}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

const Empty = ({ msg }) => <p className="py-10 text-center text-sm text-muted-foreground">{msg}</p>;
