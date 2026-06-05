import { useLocation, useNavigate, Link } from "react-router-dom";
import { Search, Bell, ChevronRight, Plus, Menu } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuthStore } from "@/store/authStore";
import { NOTIFICATIONS } from "@/mock-data/misc";
import { initials } from "@/utils/format";
import { useUiStore } from "@/store/uiStore";

const TITLES = {
  "/dashboard": "Dashboard",
  "/employees": "Employees",
  "/employees/new": "Add Employee",
  "/my-profile": "My Profile",
  "/attendance": "Attendance",
  "/leave": "Leave Management",
  "/payroll": "Payroll",
  "/performance": "Performance",
  "/reports": "Reports & Analytics",
  "/settings": "Settings",
  "/policies": "Policies",
  "/announcements": "Announcements",
  "/onboarding": "Onboarding",
  "/departments": "Departments",
  "/designations": "Designations",
  "/team": "My Team",
};

function pageTitle(path) {
  if (TITLES[path]) return TITLES[path];
  if (path.startsWith("/employees/")) return "Employee Profile";
  if (path.startsWith("/payroll/")) return "Payslip";
  return "Futurrizon HR";
}

export default function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const toggleMobileSidebar = useUiStore((s) => s.toggleMobileSidebar);

  const title = pageTitle(location.pathname);
  const crumbs = location.pathname.split("/").filter(Boolean);

  const handleLogout = () => { logout(); navigate("/login"); };
  const canOpenReports = user?.role === "admin" || user?.role === "hr";
  const canOpenSettings = user?.role === "admin" || user?.role === "hr";

  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl" data-testid="app-topbar">
      <div className="h-16 px-4 sm:px-6 flex items-center gap-3 max-w-[1600px] w-full mx-auto">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={toggleMobileSidebar} data-testid="topbar-menu-btn">
          <Menu className="h-5 w-5" />
        </Button>

        {/* breadcrumb + title */}
        <div className="flex-1 min-w-0">
          <div className="hidden sm:flex items-center text-xs text-muted-foreground gap-1.5">
            <Link to="/dashboard" className="hover:text-foreground transition-colors">Futurrizon</Link>
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <ChevronRight className="h-3 w-3" />
                <span className={i === crumbs.length - 1 ? "text-foreground font-medium capitalize" : "capitalize"}>{c.replace("-", " ")}</span>
              </span>
            ))}
          </div>
          <h1 className="font-display text-lg sm:text-xl font-semibold truncate" data-testid="page-title">
            {title}
          </h1>
        </div>

        {/* search */}
        <div className="hidden md:flex relative w-72">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search people, leave, payroll…"
            className="pl-9 h-10 bg-card/90 border-border/80 shadow-sm"
            data-testid="global-search-input"
          />
          <kbd className="hidden xl:flex absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono px-1.5 py-0.5 rounded border border-border text-muted-foreground bg-muted">Ctrl K</kbd>
        </div>

        {/* notifications */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative rounded-full" data-testid="topbar-notifications-btn">
              <Bell className="h-5 w-5" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent"></span>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[calc(100vw-2rem)] sm:w-96 p-0 rounded-xl border-border/80 shadow-[0_18px_50px_hsl(222_47%_11%/0.14)]">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <div className="font-display font-semibold">Notifications</div>
                <div className="text-xs text-muted-foreground">{NOTIFICATIONS.filter(n => n.unread).length} unread</div>
              </div>
              <Button variant="ghost" size="sm" className="text-xs">Mark all read</Button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-border">
              {NOTIFICATIONS.map((n) => (
                <div key={n.id} className="p-4 hover:bg-muted/40 transition-colors cursor-pointer" data-testid={`notif-${n.id}`}>
                  <div className="flex items-start gap-3">
                    {n.unread && <span className="mt-1.5 h-2 w-2 rounded-full bg-accent shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{n.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{n.body}</div>
                      <div className="text-[11px] text-muted-foreground mt-1.5">{n.time}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        {/* quick add — admin/hr only */}
        {(user?.role === "admin" || user?.role === "hr") && (
          <Button onClick={() => navigate("/employees/new")} className="hidden sm:inline-flex" data-testid="topbar-add-employee-btn">
            <Plus className="h-4 w-4 mr-1.5" />
            Add Employee
          </Button>
        )}

        {/* user menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-transparent hover:border-border hover:bg-card hover:shadow-sm transition-all" data-testid="topbar-user-menu">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback>{initials(user?.name)}</AvatarFallback>
              </Avatar>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold leading-tight">{user?.name}</div>
                <div className="text-[11px] text-muted-foreground leading-tight">{user?.title}</div>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex items-center gap-3">
              <Avatar className="h-9 w-9">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback>{initials(user?.name)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="text-sm font-medium">{user?.name}</div>
                <div className="text-xs text-muted-foreground">{user?.email}</div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {canOpenSettings && <DropdownMenuItem onClick={() => navigate("/settings")}>Profile settings</DropdownMenuItem>}
            {canOpenSettings && <DropdownMenuItem onClick={() => navigate("/settings")}>Preferences</DropdownMenuItem>}
            {canOpenReports && <DropdownMenuItem onClick={() => navigate("/reports")}>My reports</DropdownMenuItem>}
            {(canOpenSettings || canOpenReports) && <DropdownMenuSeparator />}
            <DropdownMenuItem className="text-destructive" onClick={handleLogout} data-testid="user-menu-logout">
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
