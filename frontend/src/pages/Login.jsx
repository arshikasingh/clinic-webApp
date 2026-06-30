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

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Welcome back");
      navigate("/app");
    } catch (e2) {
      const msg = formatApiError(e2.response?.data?.detail) || e2.message;
      setErr(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const pickDemo = (role) => {
    const map = {
      admin: ["admin@demo.clinic", "Admin@123"],
      doctor: ["doctor@demo.clinic", "Doctor@123"],
      reception: ["reception@demo.clinic", "Reception@123"],
      patient: ["patient@demo.clinic", "Patient@123"],
    };
    const [e, p] = map[role];
    setEmail(e);
    setPassword(p);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between p-12">
        <Link to="/" className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-primary-foreground/10">
            <Stethoscope className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold">Verdant Clinic</span>
        </Link>
        <div>
          <h2 className="font-display text-3xl font-bold leading-tight lg:text-4xl">A calmer way to run your clinic.</h2>
          <p className="mt-4 max-w-md text-primary-foreground/80">
            Sign in to your clinic workspace — patients, appointments, prescriptions and billing,
            all in one place.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-primary-foreground/60">v1 · Foundation release</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <Card className="w-full max-w-md border-border">
          <CardHeader>
            <CardTitle className="font-display text-2xl">Sign in</CardTitle>
            <p className="text-sm text-muted-foreground">Welcome back. Enter your details to continue.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  data-testid="login-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@clinic.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  data-testid="login-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              {err && <p className="text-sm text-destructive">{err}</p>}

              <Button data-testid="login-submit" type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in…" : "Sign in"}
              </Button>

              <div>
                <p className="eyebrow">Try demo</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <Button type="button" variant="outline" size="sm" data-testid="demo-admin" onClick={() => pickDemo("admin")}>Admin</Button>
                  <Button type="button" variant="outline" size="sm" data-testid="demo-doctor" onClick={() => pickDemo("doctor")}>Doctor</Button>
                  <Button type="button" variant="outline" size="sm" data-testid="demo-reception" onClick={() => pickDemo("reception")}>Reception</Button>
                  <Button type="button" variant="outline" size="sm" data-testid="demo-patient" onClick={() => pickDemo("patient")}>Patient</Button>
                </div>
              </div>

              <p className="text-sm text-muted-foreground">
                No clinic yet?{" "}
                <Link to="/register" className="text-primary underline-offset-4 hover:underline">
                  Create your workspace
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
