import { useEffect, useState } from "react";
import { Plus, Pill, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function Medicines() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", composition: "", type: "", manufacturer: "" });

  const load = async (q = "") => {
    const { data } = await api.get("/medicines", { params: q ? { search: q } : {} });
    setRows(data);
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/medicines", form);
      toast.success("Medicine added");
      setOpen(false);
      setForm({ name: "", composition: "", type: "", manufacturer: "" });
      load(search);
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    }
  };

  const del = async (id) => {
    await api.delete(`/medicines/${id}`);
    load(search);
  };

  return (
    <div className="space-y-6" data-testid="medicines-page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Inventory</p>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Medicines</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button data-testid="add-med-btn"><Plus className="mr-1 h-4 w-4" /> Add medicine</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add medicine</DialogTitle></DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2"><Label>Name</Label><Input data-testid="med-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-2"><Label>Composition</Label><Input data-testid="med-comp" value={form.composition} onChange={(e) => setForm({ ...form, composition: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Type</Label><Input data-testid="med-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} placeholder="Tablet, syrup, capsule" /></div>
                <div className="space-y-2"><Label>Manufacturer</Label><Input data-testid="med-mfr" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} /></div>
              </div>
              <DialogFooter><Button type="submit" data-testid="med-save">Add</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input data-testid="med-search" placeholder="Search medicines" value={search} onChange={(e) => { setSearch(e.target.value); load(e.target.value); }} className="pl-9" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.length === 0 && <p className="col-span-3 py-10 text-center text-sm text-muted-foreground">No medicines yet.</p>}
            {rows.map((m) => (
              <div key={m.id} className="rounded-md border p-4" data-testid={`med-${m.id}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="grid h-9 w-9 place-items-center rounded-md bg-primary/10 text-primary"><Pill className="h-4 w-4" /></div>
                    <div>
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.composition || "—"}</p>
                      <p className="text-xs text-muted-foreground">{[m.type, m.manufacturer].filter(Boolean).join(" · ") || "—"}</p>
                    </div>
                  </div>
                  {user?.role === "admin" && (
                    <Button size="icon" variant="ghost" onClick={() => del(m.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
