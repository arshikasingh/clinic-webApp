import { useEffect, useState } from "react";
import { Plus, CalendarDays, MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

const toDateStr = (d) => d.toISOString().slice(0, 10);

export default function Appointments() {
  const { user } = useAuth();
  const [date, setDate] = useState(new Date());
  const [rows, setRows] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patient_id: "", doctor_id: "", time: "10:00", reason: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await api.get("/appointments", { params: { date: toDateStr(date) } });
    setRows(data);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [date]);
  useEffect(() => {
    if (["admin", "reception", "doctor"].includes(user?.role)) {
      api.get("/users", { params: { role: "doctor" } }).then((r) => setDoctors(r.data));
      api.get("/patients").then((r) => setPatients(r.data));
    }
  }, [user?.role]);

  const canCreate = ["admin", "reception", "doctor"].includes(user?.role);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const iso = new Date(`${toDateStr(date)}T${form.time}:00`).toISOString();
      await api.post("/appointments", {
        patient_id: form.patient_id,
        doctor_id: form.doctor_id,
        scheduled_at: iso,
        reason: form.reason,
      });
      toast.success("Appointment booked");
      setOpen(false);
      setForm({ patient_id: "", doctor_id: "", time: "10:00", reason: "" });
      load();
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    await api.patch(`/appointments/${id}`, { status });
    load();
  };

  const sendReminder = async (appointment_id, channel) => {
    try {
      await api.post("/reminders/send", { appointment_id, channel });
      toast.success(`${channel === "sms" ? "SMS" : "WhatsApp"} reminder sent`);
    } catch (e2) {
      const d = e2.response?.data?.detail;
      if (d && typeof d === "object" && d.hint) toast.error(d.hint);
      else toast.error(formatApiError(d) || e2.message);
    }
  };

  return (
    <div className="space-y-6" data-testid="appointments-page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Calendar</p>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Appointments</h1>
        </div>
        {canCreate && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button data-testid="add-appt-btn"><Plus className="mr-1 h-4 w-4" /> Book appointment</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Book appointment for {toDateStr(date)}</DialogTitle></DialogHeader>
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Patient</Label>
                  <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                    <SelectTrigger data-testid="appt-patient"><SelectValue placeholder="Select patient" /></SelectTrigger>
                    <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} — {p.phone}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Doctor</Label>
                  <Select value={form.doctor_id} onValueChange={(v) => setForm({ ...form, doctor_id: v })}>
                    <SelectTrigger data-testid="appt-doctor"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                    <SelectContent>{doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.name} {d.specialization ? `· ${d.specialization}` : ""}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Time</Label>
                  <Input data-testid="appt-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>Reason</Label>
                  <Input data-testid="appt-reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Fever, consultation, follow-up…" />
                </div>
                <DialogFooter><Button type="submit" disabled={saving || !form.patient_id || !form.doctor_id} data-testid="appt-save">{saving ? "Booking…" : "Book"}</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardContent className="p-4">
            <p className="eyebrow mb-3"><CalendarDays className="mr-1 inline h-3.5 w-3.5" /> Select date</p>
            <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} className="rounded-md border" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardContent className="p-4">
            <h2 className="font-display text-lg font-bold">{date.toDateString()}</h2>
            <p className="text-sm text-muted-foreground">{rows.length} appointment{rows.length !== 1 ? "s" : ""}</p>
            <ul className="mt-4 divide-y">
              {rows.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">No appointments on this date.</li>}
              {rows.map((a) => (
                <li key={a.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between" data-testid={`appt-${a.id}`}>
                  <div className="flex items-center gap-4">
                    <div className="grid h-10 w-10 place-items-center rounded-md bg-primary/10 text-primary text-sm font-bold">#{a.token_no}</div>
                    <div>
                      <p className="font-semibold">{a.patient_name}</p>
                      <p className="text-xs text-muted-foreground">{new Date(a.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {a.doctor_name} · {a.reason || "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="capitalize">{a.status.replace("_", " ")}</Badge>
                    {["admin", "reception", "doctor"].includes(user?.role) && (
                      <>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="outline" data-testid={`appt-remind-${a.id}`}><Send className="mr-1 h-3.5 w-3.5" /> Remind</Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => sendReminder(a.id, "sms")} data-testid={`remind-sms-${a.id}`}><MessageSquare className="mr-2 h-4 w-4" /> SMS</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => sendReminder(a.id, "whatsapp")} data-testid={`remind-wa-${a.id}`}><MessageSquare className="mr-2 h-4 w-4" /> WhatsApp</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <Select value={a.status} onValueChange={(v) => updateStatus(a.id, v)}>
                          <SelectTrigger className="w-[150px]" data-testid={`appt-status-${a.id}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="scheduled">Scheduled</SelectItem>
                            <SelectItem value="in_progress">In progress</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="cancelled">Cancelled</SelectItem>
                          </SelectContent>
                        </Select>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
