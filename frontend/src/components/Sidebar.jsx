import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, CalendarCheck, FileText, Wallet,
  TrendingUp, BarChart3, Settings as SettingsIcon, LogOut, ChevronsLeft, ChevronsRight,
  Building2, BadgeCheck, ScrollText, Megaphone, ClipboardList, UserCircle, UsersRound,
} from "lucide-react";
import { useUiStore } from "@/store/uiStore";
import { useAuthStore, isManager } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { canAccessTeamTools } from "@/utils/hierarchy";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

// Build role-filtered nav sections
function buildNav(user, employees) {
  if (!user) return [];
  const role = user.role;
  const sections = [];
  const showTeamSection = canAccessTeamTools(user, employees);

  if (role === "admin" || role === "hr") {
    sections.push({
      label: "Main",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { to: "/employees", label: "Employees", icon: Users },
        { to: "/attendance", label: "Attendance", icon: CalendarCheck },
        { to: "/leave", label: "Leave", icon: FileText },
        { to: "/payroll", label: "Payroll", icon: Wallet },
      ].filter(Boolean),
    });
    sections.push({
      label: "Operations",
      items: [
        { to: "/performance", label: "Performance", icon: TrendingUp },
        { to: "/onboarding", label: "Onboarding", icon: ClipboardList },
        { to: "/offboarding", label: "Offboarding", icon: ClipboardList },
      ],
    });

    // Admin-only structural management
    const adminOnly = [];
    if (role === "admin") {
      adminOnly.push({ to: "/departments", label: "Departments", icon: Building2 });
      adminOnly.push({ to: "/designations", label: "Designations", icon: BadgeCheck });
    }
    adminOnly.push({ to: "/policies", label: "Policies", icon: ScrollText });
    adminOnly.push({ to: "/announcements", label: "Announcements", icon: Megaphone });
    sections.push({ label: "Workplace", items: adminOnly });

    sections.push({
      label: "Insights",
      items: [
        { to: "/reports", label: "Reports", icon: BarChart3 },
        ...(role === "admin" ? [{ to: "/settings", label: "Settings", icon: SettingsIcon }] : []),
      ],
    });
    if (showTeamSection) {
      sections.push({
        label: "Team",
        items: [{ to: "/team", label: "My Team", icon: UsersRound }],
      });
    }
  } else if (role === "employee") {
    sections.push({
      label: "My workspace",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { to: "/my-profile", label: "My Profile", icon: UserCircle },
        { to: "/attendance", label: "Attendance", icon: CalendarCheck },
        { to: "/leave", label: "Leave", icon: FileText },
        { to: "/payroll", label: "Payslips", icon: Wallet },
        { to: "/performance", label: "Performance", icon: TrendingUp },
        { to: "/reports", label: "Reports", icon: BarChart3 },
      ],
    });

    const workplace = [
      { to: "/policies", label: "Policies", icon: ScrollText },
      { to: "/announcements", label: "Announcements", icon: Megaphone },
      { to: "/onboarding", label: "Onboarding", icon: ClipboardList },
      { to: "/offboarding", label: "Offboarding", icon: ClipboardList },
    ];
    sections.push({ label: "Workplace", items: workplace });

    // Manager extras
    if (showTeamSection) {
      sections.push({
        label: "Team",
        items: [
          { to: "/team", label: "My Team", icon: UsersRound },
        ],
      });
    }
  }

  return sections;
}

export default function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const mobileOpen = useUiStore((s) => s.mobileSidebarOpen);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const closeMobileSidebar = useUiStore((s) => s.closeMobileSidebar);
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const sections = buildNav(user, employees);

  const roleBadge =
    user?.role === "admin" ? { label: "ADMIN", className: "bg-primary text-primary-foreground" } :
    user?.role === "hr" ? { label: "HR", className: "bg-accent text-accent-foreground" } :
    { label: isManager(user) ? "MANAGER" : "EMPLOYEE", className: "bg-info/15 text-info" };

  return (
    <>
    {mobileOpen && (
      <button
        aria-label="Close navigation"
        className="fixed inset-0 z-20 bg-foreground/25 lg:hidden"
        onClick={closeMobileSidebar}
      />
    )}
    <aside
      data-testid="app-sidebar"
      className={cn(
        "fixed inset-y-0 left-0 z-30 flex flex-col border-r border-border/70 bg-sidebar/95 text-sidebar-foreground shadow-[8px_0_30px_hsl(222_47%_11%/0.04)] backdrop-blur-xl transition-[width,transform] duration-300",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        collapsed ? "w-[260px] lg:w-[76px]" : "w-[260px]"
      )}
    >
      {/* brand */}
      <div className={cn("h-16 flex items-center border-b border-border/70", collapsed ? "justify-center" : "px-5 gap-3")}>
        <div className="h-10 w-10 rounded-lg bg-primary flex items-center justify-center font-display font-bold text-primary-foreground shrink-0 shadow-[0_10px_24px_hsl(var(--primary)/0.24)]">F</div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="font-display text-base font-semibold leading-tight">Futurrizon HR</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={cn("text-[9px] font-bold tracking-[0.14em] rounded-full px-2 py-0.5", roleBadge.className)} data-testid="sidebar-role-badge">
                {roleBadge.label}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <TooltipProvider delayDuration={0}>
          {sections.map((section, si) => (
            <div key={section.label} className={si > 0 ? "mt-5" : ""}>
              {!collapsed && <div className="overline px-3 mb-2 text-[10px]">{section.label}</div>}
              <ul className="space-y-1.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const link = (
                    <NavLink
                      to={item.to}
                      onClick={closeMobileSidebar}
                      data-testid={`sidebar-${item.label.toLowerCase().replace(/\s+/g,'-')}-link`}
                      className={({ isActive }) => cn(
                        "group relative flex items-center rounded-lg text-sm font-semibold transition-all duration-200",
                        collapsed ? "justify-center h-10 w-10 mx-auto" : "px-3 h-10 gap-3",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-[0_8px_18px_hsl(var(--primary)/0.22)]"
                          : "text-sidebar-foreground/70 hover:bg-primary/10 hover:text-primary"
                      )}
                    >
                      {({ isActive }) => (
                        <>
                          <span className={cn(
                            "absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
                            isActive ? "opacity-100" : "opacity-0"
                          )} />
                          <Icon className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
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
            </div>
          ))}
        </TooltipProvider>
      </nav>

      {/* footer */}
      <div className="border-t border-border/70 p-3 flex flex-col gap-2">
        <button
          onClick={handleLogout}
          data-testid="sidebar-logout-btn"
          className={cn(
            "flex items-center rounded-lg text-sm font-semibold text-sidebar-foreground/70 hover:bg-destructive/10 hover:text-destructive transition-colors",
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
            "flex items-center rounded-lg text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors",
            collapsed ? "justify-center h-9 w-9 mx-auto" : "px-3 h-9 gap-2"
          )}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
    </>
  );
}
