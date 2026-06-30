import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Stethoscope } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatApiError } from "@/lib/api";
import { toast } from "sonner";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ clinic_name: "", admin_name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const onChange = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await register(form);
      toast.success("Clinic created — welcome!");
      navigate("/app");
    } catch (e2) {
      const msg = formatApiError(e2.response?.data?.detail) || e2.message;
      setErr(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex items-center justify-center p-6 sm:p-12 order-2 lg:order-1">
        <Card className="w-full max-w-md border-border">
          <CardHeader>
            <CardTitle className="font-display text-2xl">Create your clinic</CardTitle>
            <p className="text-sm text-muted-foreground">A fresh, isolated workspace for your whole team in under a minute.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="clinic_name">Clinic name</Label>
                <Input id="clinic_name" required data-testid="register-clinic" value={form.clinic_name} onChange={onChange("clinic_name")} placeholder="Verdant Family Clinic" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin_name">Your name</Label>
                <Input id="admin_name" required data-testid="register-name" value={form.admin_name} onChange={onChange("admin_name")} placeholder="Dr. Alex Doe" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Work email</Label>
                <Input id="email" type="email" required data-testid="register-email" value={form.email} onChange={onChange("email")} placeholder="alex@clinic.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" minLength={6} required data-testid="register-password" value={form.password} onChange={onChange("password")} placeholder="Min. 6 characters" />
              </div>

              {err && <p className="text-sm text-destructive">{err}</p>}

              <Button data-testid="register-submit" type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating workspace…" : "Create clinic workspace"}
              </Button>

              <p className="text-sm text-muted-foreground">
                Already have a clinic?{" "}
                <Link to="/login" className="text-primary underline-offset-4 hover:underline">Sign in</Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between p-12 order-1 lg:order-2">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-primary-foreground/10">
            <Stethoscope className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold">Verdant Clinic</span>
        </Link>
        <div>
          <h2 className="font-display text-3xl font-bold leading-tight lg:text-4xl">Set up your clinic in one minute.</h2>
          <p className="mt-4 max-w-md text-primary-foreground/80">
            We&apos;ll spin up an isolated workspace just for your clinic. Invite your doctors and front-desk team next.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-primary-foreground/60">Multi-tenant · Secure · Mobile-first</p>
      </div>
    </div>
  );
}
