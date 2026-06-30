import { useEffect, useState } from "react";
import { Plus, Trash2, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, API_BASE, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

const EMPTY_ITEM = { medicine: "", dosage: "", frequency: "", duration: "", notes: "" };

export default function Prescriptions() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patient_id: "", diagnosis: "", symptoms: "", advice: "", items: [{ ...EMPTY_ITEM }] });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await api.get("/prescriptions");
    setRows(data);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (["admin", "doctor"].includes(user?.role)) {
      api.get("/patients").then((r) => setPatients(r.data));
      api.get("/medicines").then((r) => setMedicines(r.data));
    }
  }, [user?.role]);

  const canCreate = ["admin", "doctor"].includes(user?.role);

  const updateItem = (i, k, v) => {
    const next = [...form.items];
    next[i] = { ...next[i], [k]: v };
    setForm({ ...form, items: next });
  };
  const addItem = () => setForm({ ...form, items: [...form.items, { ...EMPTY_ITEM }] });
  const removeItem = (i) => setForm({ ...form, items: form.items.filter((_, idx) => idx !== i) });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/prescriptions", form);
      toast.success("Prescription saved");
      setOpen(false);
      setForm({ patient_id: "", diagnosis: "", symptoms: "", advice: "", items: [{ ...EMPTY_ITEM }] });
      load();
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="prescriptions-page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Clinical</p>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Prescriptions</h1>
        </div>
        {canCreate && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button data-testid="add-rx-btn"><Plus className="mr-1 h-4 w-4" /> New prescription</Button></DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>New prescription</DialogTitle></DialogHeader>
              <form onSubmit={submit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Patient</Label>
                    <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                      <SelectTrigger data-testid="rx-patient"><SelectValue placeholder="Select patient" /></SelectTrigger>
                      <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Diagnosis</Label>
                    <Input data-testid="rx-diagnosis" required value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Symptoms</Label>
                  <Textarea data-testid="rx-symptoms" value={form.symptoms} onChange={(e) => setForm({ ...form, symptoms: e.target.value })} />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Medications</Label>
                    <Button type="button" size="sm" variant="outline" onClick={addItem} data-testid="rx-add-item"><Plus className="mr-1 h-3 w-3" /> Add</Button>
                  </div>
                  {form.items.map((it, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 rounded-md border p-3" data-testid={`rx-item-${i}`}>
                      <div className="col-span-4">
                        <Input list={`meds-list-${i}`} placeholder="Medicine" value={it.medicine} onChange={(e) => updateItem(i, "medicine", e.target.value)} required />
                        <datalist id={`meds-list-${i}`}>{medicines.map((m) => <option key={m.id} value={m.name} />)}</datalist>
                      </div>
                      <Input className="col-span-2" placeholder="Dosage" value={it.dosage} onChange={(e) => updateItem(i, "dosage", e.target.value)} required />
                      <Input className="col-span-2" placeholder="Frequency" value={it.frequency} onChange={(e) => updateItem(i, "frequency", e.target.value)} required />
                      <Input className="col-span-3" placeholder="Duration" value={it.duration} onChange={(e) => updateItem(i, "duration", e.target.value)} required />
                      <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => removeItem(i)} disabled={form.items.length === 1}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label>Advice</Label>
                  <Textarea data-testid="rx-advice" value={form.advice} onChange={(e) => setForm({ ...form, advice: e.target.value })} placeholder="Rest, hydration, follow-up in 7 days…" />
                </div>

                <DialogFooter><Button type="submit" disabled={saving || !form.patient_id} data-testid="rx-save">{saving ? "Saving…" : "Save prescription"}</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {rows.length === 0 && <Card className="md:col-span-2"><CardContent className="p-10 text-center text-sm text-muted-foreground">No prescriptions yet.</CardContent></Card>}
        {rows.map((p) => (
          <Card key={p.id} data-testid={`rx-${p.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-display text-lg font-bold">{p.diagnosis}</p>
                  <p className="text-sm text-muted-foreground">{p.patient_name} · {p.doctor_name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</span>
                  <Button size="sm" variant="ghost" data-testid={`rx-pdf-${p.id}`} onClick={async () => {
                    const token = localStorage.getItem("access_token");
                    const res = await fetch(`${API_BASE}/prescriptions/${p.id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "include" });
                    if (!res.ok) { toast.error("Failed to download"); return; }
                    const blob = await res.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a"); a.href = url; a.download = `rx-${p.id.slice(0,8)}.pdf`; a.click(); URL.revokeObjectURL(url);
                  }}><FileDown className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              <ul className="mt-4 space-y-1 text-sm">
                {p.items.map((m, i) => (
                  <li key={i} className="border-l-2 border-primary/40 pl-3"><strong>{m.medicine}</strong> · {m.dosage} · {m.frequency} · {m.duration}</li>
                ))}
              </ul>
              {p.advice && <p className="mt-3 text-sm text-muted-foreground">Advice: {p.advice}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
