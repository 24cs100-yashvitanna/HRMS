import { useEffect, useState } from "react";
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
import { activityService } from "@/services/activityService";
import { meetingService } from "@/services/meetingService";
import { performanceService } from "@/services/performanceService";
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
  "/meetings": "Meetings",
};

function pageTitle(path) {
  if (TITLES[path]) return TITLES[path];
  if (path.startsWith("/employees/")) return "Employee Profile";
  if (path.startsWith("/payroll/")) return "Payslip";
  if (path.startsWith("/meetings/")) return "Meeting";
  return "Futurrizon HRMS";
}

export default function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const toggleMobileSidebar = useUiStore((s) => s.toggleMobileSidebar);
  const [recentActivity, setRecentActivity] = useState([]);
  const [meetingNotifications, setMeetingNotifications] = useState([]);
  const [meetingUnreadCount, setMeetingUnreadCount] = useState(0);
  const [performanceNotifications, setPerformanceNotifications] = useState([]);
  const [performanceUnreadCount, setPerformanceUnreadCount] = useState(0);

  const title = pageTitle(location.pathname);
  const crumbs = location.pathname.split("/").filter(Boolean);

  const handleLogout = () => { logout(); navigate("/login"); };
  const canOpenReports = user?.role === "admin" || user?.role === "hr";
  const canOpenSettings = user?.role === "admin" || user?.role === "hr";

  useEffect(() => {
    if (!user) {
      setRecentActivity([]);
      return;
    }

    let active = true;
    Promise.all([
      activityService.fetchActivityFeed(5),
      meetingService.fetchNotifications({ take: 5 }),
      performanceService.fetchNotifications({ take: 5 }),
    ])
      .then(([items, meetingResult, performanceResult]) => {
        if (active) {
          setRecentActivity(items);
          setMeetingNotifications(meetingResult.notifications);
          setMeetingUnreadCount(meetingResult.unreadCount);
          setPerformanceNotifications(performanceResult.notifications);
          setPerformanceUnreadCount(performanceResult.unreadCount);
        }
      })
      .catch(() => {
        if (active) {
          setRecentActivity([]);
          setMeetingNotifications([]);
          setMeetingUnreadCount(0);
          setPerformanceNotifications([]);
          setPerformanceUnreadCount(0);
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

  const openMeetingNotification = async (notification) => {
    if (!notification.readAt) {
      await meetingService.markNotificationRead(notification.id).catch(() => {});
      setMeetingUnreadCount((count) => Math.max(0, count - 1));
      setMeetingNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
    }
    navigate(`/meetings/${notification.meetingId}`);
  };

  const openPerformanceNotification = async (notification) => {
    if (!notification.readAt) {
      await performanceService.markNotificationRead(notification.id).catch(() => {});
      setPerformanceUnreadCount((count) => Math.max(0, count - 1));
      setPerformanceNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
    }
    navigate(`/performance${notification.payload?.reviewMonth ? `?month=${notification.payload.reviewMonth}` : ""}`);
  };

  const markAllMeetingNotificationsRead = async () => {
    await Promise.all([
      meetingService.markAllNotificationsRead().catch(() => {}),
      performanceService.markAllNotificationsRead().catch(() => {}),
    ]);
    setMeetingUnreadCount(0);
    setPerformanceUnreadCount(0);
    setMeetingNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    setPerformanceNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
  };

  return (
    <header className="sticky top-0 z-20 border-b border-primary/10 bg-[hsl(220_45%_97.5%)] shadow-[0_1px_0_hsl(0_0%_100%/0.8),0_8px_24px_hsl(224_40%_14%/0.035)]" data-testid="app-topbar">
      <div className="mx-auto flex min-h-[64px] w-full max-w-[1600px] items-center gap-2 px-4 py-2 sm:min-h-[68px] sm:gap-3 sm:px-6 lg:px-8 xl:px-9">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={toggleMobileSidebar} data-testid="topbar-menu-btn">
          <Menu className="h-5 w-5" />
        </Button>

        {/* breadcrumb + title */}
        <div className="min-w-0 flex-1">
          <div className="hidden items-center gap-1.5 text-xs font-semibold text-muted-foreground sm:flex">
            <Link to="/dashboard" className="hover:text-foreground transition-colors">Futurrizon</Link>
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <ChevronRight className="h-3 w-3" />
                <span className={i === crumbs.length - 1 ? "font-bold text-foreground capitalize" : "capitalize"}>{c.replace("-", " ")}</span>
              </span>
            ))}
          </div>
          <h1 className="truncate font-display text-base font-extrabold leading-tight text-foreground sm:text-xl" data-testid="page-title">
            {title}
          </h1>
        </div>

        {/* search */}
        <div className="relative hidden w-64 md:flex xl:w-80">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search people, leave, payroll…"
            className="h-11 border-border/80 bg-card/95 pl-9 shadow-sm"
            data-testid="global-search-input"
          />
          <kbd className="hidden xl:flex absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono px-1.5 py-0.5 rounded border border-border text-muted-foreground bg-muted">Ctrl K</kbd>
        </div>

        {/* notifications */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative rounded-full" data-testid="topbar-notifications-btn">
              <Bell className="h-5 w-5" />
              {(meetingUnreadCount > 0 || performanceUnreadCount > 0 || recentActivity.length > 0) && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent"></span>}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[calc(100vw-2rem)] sm:w-96 p-0 rounded-xl border-border/80 shadow-[0_18px_50px_hsl(222_47%_11%/0.14)]">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <div className="font-display font-bold text-foreground">Notifications</div>
                <div className="text-xs font-medium text-muted-foreground">{meetingUnreadCount + performanceUnreadCount ? `${meetingUnreadCount + performanceUnreadCount} unread notifications` : "You're up to date"}</div>
              </div>
              {meetingUnreadCount + performanceUnreadCount > 0 && <Button variant="ghost" size="sm" onClick={markAllMeetingNotificationsRead}>Mark all read</Button>}
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-border">
              {meetingNotifications.length === 0 && performanceNotifications.length === 0 && recentActivity.length === 0 && (
                <div className="p-6 text-center text-sm font-medium text-muted-foreground">
                  No notifications available
                </div>
              )}
              {performanceNotifications.map((item) => (
                <button key={`performance-${item.id}`} type="button" onClick={() => openPerformanceNotification(item)} className="block w-full p-4 text-left transition-colors hover:bg-muted/50">
                  <div className="flex items-center gap-2">
                    <div className="text-sm font-bold text-foreground">{item.title}</div>
                    {!item.readAt && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                  <div className="mt-1 text-xs font-medium leading-5 text-muted-foreground">{item.message}</div>
                  <div className="mt-1.5 text-[11px] font-semibold text-primary">Performance</div>
                </button>
              ))}
              {meetingNotifications.map((item) => (
                <button key={`meeting-${item.id}`} type="button" onClick={() => openMeetingNotification(item)} className="block w-full p-4 text-left transition-colors hover:bg-muted/50" data-testid={`meeting-notif-${item.id}`}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-bold text-foreground">{item.title}</div>
                        {!item.readAt && <span className="h-2 w-2 rounded-full bg-primary" />}
                      </div>
                      <div className="mt-1 text-xs font-medium leading-5 text-muted-foreground">{item.message}</div>
                      <div className="mt-1.5 text-[11px] font-semibold text-primary">Meetings</div>
                    </div>
                  </div>
                </button>
              ))}
              {recentActivity.map((item) => (
                <div key={item.id} className="cursor-pointer p-4 transition-colors hover:bg-muted/50" data-testid={`notif-${item.id}`}>
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-foreground">{item.title}</div>
                      <div className="mt-1 text-xs font-medium leading-5 text-muted-foreground">{item.description}</div>
                      <div className="mt-1.5 text-[11px] font-semibold text-muted-foreground">{item.module}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        {/* quick add — admin/hr only */}
        {(user?.role === "admin" || user?.role === "hr") && (
          <Button onClick={() => navigate("/employees/new")} className="hidden shrink-0 sm:inline-flex" data-testid="topbar-add-employee-btn">
            <Plus className="h-4 w-4 mr-1.5" />
            <span className="hidden lg:inline">Add Employee</span>
            <span className="lg:hidden">Add</span>
          </Button>
        )}

        {/* user menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-full border border-transparent py-1 pl-1 pr-2 transition-all hover:border-border hover:bg-card hover:shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15" data-testid="topbar-user-menu">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.avatar} />
                <AvatarFallback>{initials(user?.name)}</AvatarFallback>
              </Avatar>
              <div className="hidden min-w-0 text-left xl:block">
                <div className="text-xs font-bold leading-tight text-foreground">{user?.name}</div>
                <div className="text-[11px] font-medium leading-tight text-muted-foreground">{user?.title}</div>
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
