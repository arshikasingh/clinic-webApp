import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Trash2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function Patients() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", age: "", gender: "", address: "", blood_group: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = async (q = "") => {
    const { data } = await api.get("/patients", { params: q ? { search: q } : {} });
    setRows(data);
  };
  useEffect(() => { load(); }, []);

  const onSearch = async (e) => {
    setSearch(e.target.value);
    load(e.target.value);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, age: form.age ? Number(form.age) : undefined };
      if (!payload.email) delete payload.email;
      if (!payload.gender) delete payload.gender;
      await api.post("/patients", payload);
      toast.success("Patient added");
      setOpen(false);
      setForm({ name: "", phone: "", email: "", age: "", gender: "", address: "", blood_group: "", notes: "" });
      load(search);
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this patient?")) return;
    try {
      await api.delete(`/patients/${id}`);
      toast.success("Removed");
      load(search);
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    }
  };

  const canCreate = ["admin", "reception", "doctor"].includes(user?.role);
  const canDelete = ["admin", "reception"].includes(user?.role);

  return (
    <div className="space-y-6" data-testid="patients-page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Records</p>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Patients</h1>
        </div>
        {canCreate && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="add-patient-btn"><Plus className="mr-1 h-4 w-4" /> New patient</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Add patient</DialogTitle>
              </DialogHeader>
              <form onSubmit={submit} className="grid grid-cols-2 gap-4">
                <Field label="Name" required testid="patient-name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} className="col-span-2" />
                <Field label="Phone" required testid="patient-phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
                <Field label="Email" testid="patient-email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} type="email" />
                <Field label="Age" testid="patient-age" value={form.age} onChange={(v) => setForm({ ...form, age: v })} type="number" />
                <div className="space-y-2">
                  <Label>Gender</Label>
                  <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                    <SelectTrigger data-testid="patient-gender"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Field label="Blood group" testid="patient-blood" value={form.blood_group} onChange={(v) => setForm({ ...form, blood_group: v })} />
                <Field label="Address" testid="patient-address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} className="col-span-2" />
                <Field label="Notes" testid="patient-notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} className="col-span-2" />
                <DialogFooter className="col-span-2">
                  <Button type="submit" disabled={saving} data-testid="patient-save">{saving ? "Saving…" : "Save patient"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input data-testid="patient-search" placeholder="Search name, phone or email" value={search} onChange={onSearch} className="pl-9" />
          </div>
          <div className="mt-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Age / Gender</TableHead>
                  <TableHead>Blood</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">No patients yet.</TableCell></TableRow>
                )}
                {rows.map((p) => (
                  <TableRow key={p.id} data-testid={`patient-row-${p.id}`}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.phone}</TableCell>
                    <TableCell className="capitalize">{p.age || "—"} · {p.gender || "—"}</TableCell>
                    <TableCell>{p.blood_group || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Link to={`/app/patients/${p.id}`}>
                        <Button size="sm" variant="ghost" data-testid={`patient-view-${p.id}`}>View <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
                      </Link>
                      {canDelete && (
                        <Button size="sm" variant="ghost" onClick={() => remove(p.id)} data-testid={`patient-del-${p.id}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required, testid, className = "" }) {
  return (
    <div className={`space-y-2 ${className}`}>
      <Label>{label}{required ? " *" : ""}</Label>
      <Input data-testid={testid} type={type} required={required} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
