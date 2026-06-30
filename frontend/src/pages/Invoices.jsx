import { useEffect, useState } from "react";
import { Plus, Trash2, Receipt as ReceiptIcon, FileDown, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, API_BASE, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

const EMPTY_LINE = { description: "", qty: 1, amount: 0 };

export default function Invoices() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [open, setOpen] = useState(false);
  const [payDlg, setPayDlg] = useState(null);
  const [form, setForm] = useState({ patient_id: "", lines: [{ ...EMPTY_LINE }], tax_pct: 0, discount: 0 });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await api.get("/invoices");
    setRows(data);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (["admin", "reception"].includes(user?.role)) api.get("/patients").then((r) => setPatients(r.data));
  }, [user?.role]);

  const canCreate = ["admin", "reception"].includes(user?.role);

  const updateLine = (i, k, v) => {
    const next = [...form.lines];
    next[i] = { ...next[i], [k]: k === "description" ? v : Number(v) };
    setForm({ ...form, lines: next });
  };

  const totals = (() => {
    const sub = form.lines.reduce((s, l) => s + (Number(l.amount) || 0) * (Number(l.qty) || 0), 0);
    const tax = sub * (Number(form.tax_pct) / 100);
    return { sub, tax, total: sub + tax - Number(form.discount || 0) };
  })();

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/invoices", { ...form, tax_pct: Number(form.tax_pct), discount: Number(form.discount) });
      toast.success("Invoice created");
      setOpen(false);
      setForm({ patient_id: "", lines: [{ ...EMPTY_LINE }], tax_pct: 0, discount: 0 });
      load();
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const submitPay = async (e) => {
    e.preventDefault();
    const amt = Number(payDlg.amount);
    const method = payDlg.method;
    try {
      await api.post(`/invoices/${payDlg.id}/pay`, { amount: amt, method });
      toast.success("Payment recorded");
      setPayDlg(null);
      load();
    } catch (e2) {
      toast.error(formatApiError(e2.response?.data?.detail));
    }
  };

  const downloadPdf = async (id, number) => {
    const token = localStorage.getItem("access_token");
    const res = await fetch(`${API_BASE}/invoices/${id}/pdf`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "include" });
    if (!res.ok) { toast.error("Failed to download PDF"); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${number || "invoice"}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadRazorpayScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  const payOnline = async (inv) => {
    try {
      const { data } = await api.post(`/invoices/${inv.id}/payment-link`);
      const ok = await loadRazorpayScript();
      if (!ok) { toast.error("Razorpay checkout failed to load"); return; }
      const rzp = new window.Razorpay({
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        order_id: data.order_id,
        name: "Verdant Clinic",
        description: inv.number,
        handler: async (resp) => {
          try {
            await api.post(`/invoices/payment-verify`, { invoice_id: inv.id, ...resp });
            toast.success("Payment successful");
            load();
          } catch (e3) { toast.error(formatApiError(e3.response?.data?.detail)); }
        },
        theme: { color: "#3A5A40" },
      });
      rzp.open();
    } catch (e2) {
      const d = e2.response?.data?.detail;
      if (d && typeof d === "object" && d.hint) toast.error(d.hint);
      else toast.error(formatApiError(d) || e2.message);
    }
  };

  return (
    <div className="space-y-6" data-testid="invoices-page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Billing</p>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Invoices</h1>
        </div>
        {canCreate && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button data-testid="add-invoice-btn"><Plus className="mr-1 h-4 w-4" /> New invoice</Button></DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Create invoice</DialogTitle></DialogHeader>
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Patient</Label>
                  <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                    <SelectTrigger data-testid="inv-patient"><SelectValue placeholder="Select patient" /></SelectTrigger>
                    <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Line items</Label>
                    <Button type="button" size="sm" variant="outline" onClick={() => setForm({ ...form, lines: [...form.lines, { ...EMPTY_LINE }] })} data-testid="inv-add-line"><Plus className="mr-1 h-3 w-3" /> Add</Button>
                  </div>
                  {form.lines.map((l, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2" data-testid={`inv-line-${i}`}>
                      <Input className="col-span-6" placeholder="Description (e.g. Consultation fee)" value={l.description} onChange={(e) => updateLine(i, "description", e.target.value)} required />
                      <Input className="col-span-2" type="number" min={1} placeholder="Qty" value={l.qty} onChange={(e) => updateLine(i, "qty", e.target.value)} />
                      <Input className="col-span-3" type="number" min={0} step="0.01" placeholder="Amount" value={l.amount} onChange={(e) => updateLine(i, "amount", e.target.value)} required />
                      <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => setForm({ ...form, lines: form.lines.filter((_, idx) => idx !== i) })} disabled={form.lines.length === 1}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>Tax %</Label><Input type="number" min={0} step="0.01" value={form.tax_pct} onChange={(e) => setForm({ ...form, tax_pct: e.target.value })} /></div>
                  <div className="space-y-2"><Label>Discount</Label><Input type="number" min={0} step="0.01" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
                </div>
                <div className="rounded-md border bg-muted/30 p-3 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><span>₹{totals.sub.toFixed(2)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>₹{totals.tax.toFixed(2)}</span></div>
                  <div className="mt-1 flex justify-between font-display font-bold"><span>Total</span><span>₹{totals.total.toFixed(2)}</span></div>
                </div>
                <DialogFooter><Button type="submit" disabled={saving || !form.patient_id} data-testid="inv-save">{saving ? "Saving…" : "Create"}</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Invoice #</TableHead><TableHead>Patient</TableHead><TableHead>Date</TableHead><TableHead>Total</TableHead><TableHead>Paid</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">No invoices yet.</TableCell></TableRow>}
              {rows.map((i) => (
                <TableRow key={i.id} data-testid={`inv-${i.id}`}>
                  <TableCell className="font-medium">{i.number}</TableCell>
                  <TableCell>{i.patient_name}</TableCell>
                  <TableCell>{new Date(i.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>₹{i.total.toFixed(2)}</TableCell>
                  <TableCell>₹{(i.paid || 0).toFixed(2)}</TableCell>
                  <TableCell><Badge variant={i.status === "paid" ? "secondary" : "default"} className="capitalize">{i.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => downloadPdf(i.id, i.number)} data-testid={`inv-pdf-${i.id}`}>
                      <FileDown className="mr-1 h-3.5 w-3.5" /> PDF
                    </Button>
                    {i.status !== "paid" && (
                      <Button size="sm" variant="ghost" onClick={() => payOnline(i)} data-testid={`inv-online-${i.id}`}>
                        <CreditCard className="mr-1 h-3.5 w-3.5" /> Pay online
                      </Button>
                    )}
                    {canCreate && i.status !== "paid" && (
                      <Button size="sm" variant="outline" onClick={() => setPayDlg({ id: i.id, amount: (i.total - (i.paid || 0)).toFixed(2), method: "cash" })} data-testid={`inv-pay-${i.id}`}>
                        <ReceiptIcon className="mr-1 h-3.5 w-3.5" /> Record payment
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!payDlg} onOpenChange={(o) => !o && setPayDlg(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record payment</DialogTitle></DialogHeader>
          {payDlg && (
            <form onSubmit={submitPay} className="space-y-4">
              <div className="space-y-2"><Label>Amount</Label><Input data-testid="pay-amount" type="number" step="0.01" min="0.01" value={payDlg.amount} onChange={(e) => setPayDlg({ ...payDlg, amount: e.target.value })} required /></div>
              <div className="space-y-2">
                <Label>Method</Label>
                <Select value={payDlg.method} onValueChange={(v) => setPayDlg({ ...payDlg, method: v })}>
                  <SelectTrigger data-testid="pay-method"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter><Button type="submit" data-testid="pay-save">Save payment</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
