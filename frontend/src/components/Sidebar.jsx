import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, CalendarCheck, FileText, Wallet, Briefcase,
  TrendingUp, BarChart3, Settings as SettingsIcon, LogOut, ChevronsLeft, ChevronsRight,
} from "lucide-react";
import { useUiStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employees", label: "Employees", icon: Users },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck },
  { to: "/leave", label: "Leave", icon: FileText },
  { to: "/payroll", label: "Payroll", icon: Wallet },
  { to: "/recruitment", label: "Recruitment", icon: Briefcase },
  { to: "/performance", label: "Performance", icon: TrendingUp },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export default function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <aside
      data-testid="app-sidebar"
      className={cn(
        "fixed inset-y-0 left-0 z-30 flex flex-col border-r border-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 hidden lg:flex",
        collapsed ? "w-[76px]" : "w-[260px]"
      )}
    >
      {/* brand */}
      <div className={cn("h-16 flex items-center border-b border-border", collapsed ? "justify-center" : "px-5 gap-3")}>
        <div className="h-9 w-9 rounded-md bg-primary flex items-center justify-center font-display font-bold text-primary-foreground">N</div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-display text-base font-semibold leading-tight">Northwind HR</div>
            <div className="overline">Enterprise HRMS</div>
          </div>
        )}
      </div>

      {/* nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        {!collapsed && <div className="overline px-3 mb-2">Main</div>}
        <TooltipProvider delayDuration={0}>
          <ul className="space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              const link = (
                <NavLink
                  to={item.to}
                  data-testid={`sidebar-${item.label.toLowerCase()}-link`}
                  className={({ isActive }) => cn(
                    "group flex items-center rounded-md text-sm font-medium transition-colors",
                    collapsed ? "justify-center h-10 w-10 mx-auto" : "px-3 h-10 gap-3",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-sidebar-foreground/80 hover:bg-foreground/5 hover:text-foreground"
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
              return (
                <li key={item.to}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : link}
                </li>
              );
            })}
          </ul>
        </TooltipProvider>
      </nav>

      {/* footer */}
      <div className="border-t border-border p-3 flex flex-col gap-2">
        <button
          onClick={handleLogout}
          data-testid="sidebar-logout-btn"
          className={cn(
            "flex items-center rounded-md text-sm font-medium text-sidebar-foreground/80 hover:bg-foreground/5 hover:text-foreground transition-colors",
            collapsed ? "justify-center h-10 w-10 mx-auto" : "px-3 h-10 gap-3"
          )}
        >
          <LogOut className="h-[18px] w-[18px]" />
          {!collapsed && <span>Sign out</span>}
        </button>
        <button
          onClick={toggle}
          data-testid="sidebar-toggle-btn"
          className={cn(
            "flex items-center rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors",
            collapsed ? "justify-center h-9 w-9 mx-auto" : "px-3 h-9 gap-2"
          )}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
