import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  CalendarClock,
  FileText,
  Receipt,
  Pill,
  BarChart3,
  UserCog,
  LogOut,
  Moon,
  Sun,
  Menu,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "doctor", "reception", "patient"], end: true },
  { to: "/app/patients", label: "Patients", icon: Users, roles: ["admin", "doctor", "reception"] },
  { to: "/app/appointments", label: "Appointments", icon: CalendarClock, roles: ["admin", "doctor", "reception", "patient"] },
  { to: "/app/prescriptions", label: "Prescriptions", icon: FileText, roles: ["admin", "doctor", "patient"] },
  { to: "/app/invoices", label: "Invoices", icon: Receipt, roles: ["admin", "reception", "patient"] },
  { to: "/app/doctors", label: "Doctors", icon: Stethoscope, roles: ["admin", "reception"] },
  { to: "/app/staff", label: "Staff & Roles", icon: UserCog, roles: ["admin"] },
  { to: "/app/medicines", label: "Medicines", icon: Pill, roles: ["admin", "doctor"] },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3, roles: ["admin"] },
];

export default function DashboardLayout() {
  const { user, org, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [openMobile, setOpenMobile] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navItems = NAV.filter((n) => n.roles.includes(user?.role));

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Sidebar */}
      <aside
        data-testid="sidebar"
        className={`fixed inset-y-0 left-0 z-30 w-64 transform border-r bg-card transition-transform lg:static lg:translate-x-0 ${openMobile ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-16 items-center gap-2 border-b px-5">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-bold">{org?.name || "Clinic"}</p>
            <p className="text-xs text-muted-foreground">Verdant Workspace</p>
          </div>
        </div>
        <nav className="space-y-1 p-3">
          {navItems.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={`nav-${n.label.toLowerCase().replace(/\s+/g, "-")}`}
              onClick={() => setOpenMobile(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`
              }
            >
              <n.icon className="h-4 w-4" />
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="absolute bottom-4 left-3 right-3 rounded-md border bg-muted/40 p-3">
          <p className="text-sm font-semibold">{user?.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          <div className="mt-2 flex items-center justify-between">
            <Badge variant="secondary" className="capitalize">{user?.role}</Badge>
            <Button data-testid="logout-btn" size="sm" variant="ghost" onClick={handleLogout}>
              <LogOut className="mr-1 h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex w-full flex-1 flex-col lg:pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <Button size="icon" variant="ghost" className="lg:hidden" onClick={() => setOpenMobile((v) => !v)} data-testid="mobile-menu-btn">
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <p className="eyebrow">Workspace</p>
              <p className="font-display text-base font-bold">{org?.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="ghost"
              data-testid="theme-toggle"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {openMobile && (
        <div className="fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setOpenMobile(false)} />
      )}
    </div>
  );
}
