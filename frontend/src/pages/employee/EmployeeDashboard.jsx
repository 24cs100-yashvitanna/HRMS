import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock,
  Calendar,
  Wallet,
  FileText,
  LogIn,
  ArrowUpRight,
  Megaphone,
  ScrollText,
  CheckCircle2,
  Star,
} from "lucide-react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { dashboardService } from "@/services/dashboardService";
import { useAuthStore } from "@/store/authStore";
import { initials, formatCurrency, formatDate } from "@/utils/format";

export default function EmployeeDashboard() {
  const user = useAuthStore((s) => s.user);
  const [dashboard, setDashboard] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    dashboardService
      .fetchDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch(() => {
        if (active) setDashboard(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const firstName = (user?.name || "").split(" ")[0] || "there";
  const hasTeam = (dashboard?.team?.directReports || 0) > 0;
  const myLeaveRequests = (dashboard?.employee?.leave?.recent || []).slice(0, 3);
  const latestAnnouncements = dashboard?.announcements || [];
  const latestPolicies = dashboard?.policies?.recent || [];
  const activityFeed = dashboard?.activityFeed || [];
  const myPerformance = dashboard?.performance?.me;
  const attendance30d = dashboard?.employee?.attendance30d;
  const presentCount = attendance30d?.present ?? 0;
  const lateCount = attendance30d?.late ?? 0;
  const totalHours = attendance30d?.hours ?? 0;
  const hoursTrend = attendance30d?.hoursTrend || [];
  const pendingLeaveCount = dashboard?.employee?.leave?.pending ?? 0;
  const myPay = dashboard?.employee?.payroll || null;
  const reviewScore = myPerformance?.managerRating ?? "No data";
  const reviewStatus = myPerformance?.status || "No review available";

  return (
    <div className="module-shell" data-testid="employee-dashboard">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarImage src={user?.avatar} />
            <AvatarFallback>{initials(user?.name)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="overline">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Hi {firstName}, welcome back.</h2>
            <div className="text-sm text-muted-foreground mt-1 flex items-center flex-wrap gap-2">
              <span>{user?.title || user?.designation || "Employee"} / {user?.department || "No department"}</span>
              {hasTeam && <Badge variant="secondary" className="bg-primary/15 text-primary border-primary/20 hover:bg-primary/20">Has team</Badge>}
            </div>
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="outline" onClick={() => navigate("/leave")} data-testid="emp-apply-leave"><FileText className="h-4 w-4 mr-1.5" /> Apply leave</Button>
          <Button onClick={() => navigate("/attendance")} data-testid="emp-checkin"><LogIn className="h-4 w-4 mr-1.5" /> Check-in</Button>
          {hasTeam && <Button variant="outline" onClick={() => navigate("/team")} data-testid="emp-team-link">My team</Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Attendance 30d" value={`${presentCount}d`} hint={`${lateCount} late arrivals`} icon={Clock} accent="success" testId="emp-kpi-att" />
        <StatCard label="Hours logged" value={`${Number(totalHours).toFixed(0)}h`} hint="this period" icon={Clock} accent="primary" testId="emp-kpi-hours" />
        <StatCard label="Leave balance" value="No data" hint={`${pendingLeaveCount} pending requests`} icon={Calendar} accent="accent" testId="emp-kpi-leave" />
        <StatCard label={`Net salary / ${myPay?.periodLabel || myPay?.period || "latest"}`} value={myPay ? formatCurrency(myPay.net || 0) : "No data"} hint={myPay?.status || "No payslip available"} icon={Wallet} accent="warning" testId="emp-kpi-salary" />
        <StatCard label="My review" value={reviewScore} hint={reviewStatus} icon={Star} accent="primary" testId="emp-kpi-performance" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 border-border rounded-xl">
          <CardHeader>
            <CardTitle className="font-display text-base">Hours this month</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Weekly breakdown from attendance records</p>
          </CardHeader>
          <CardContent>
            {hoursTrend.length ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={hoursTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="week" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="hours" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No data available" description="Weekly hours will appear after attendance check-ins are recorded." />
            )}
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl">
          <CardHeader>
            <CardTitle className="font-display text-base">My leave balance</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Database-backed leave balance is not configured yet</p>
          </CardHeader>
          <CardContent>
            <EmptyState title="No data available" description="Leave balance records are not available in the current database." />
            <Button variant="ghost" size="sm" className="mt-4 w-full text-xs" onClick={() => navigate("/leave")}>
              View leave history <ArrowUpRight className="h-3 w-3 ml-1" />
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="font-display text-base">Leave approval workflow</CardTitle>
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/leave")}>Open leave module <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {myLeaveRequests.length === 0 && <EmptyState title="No data available" description="No leave requests submitted yet." />}
          {myLeaveRequests.map((request) => (
            <div key={request.id} className="border border-border/80 rounded-lg p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">{request.type} / {formatDate(request.startDate)} to {formatDate(request.endDate)}</div>
                <StatusBadge status={request.status} />
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Pending approver: {request.pendingApproverName || request.approverName || "No pending approver"}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-border rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-base">Recent activity</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/announcements")}>Company feed <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
          </CardHeader>
          <CardContent>
            <ActivityTimeline items={activityFeed} limit={5} onOpen={navigate} />
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-base flex items-center gap-2"><Megaphone className="h-4 w-4" /> Latest announcements</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/announcements")}>View all <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
          </CardHeader>
          <CardContent className="space-y-4 divide-y divide-border">
            {latestAnnouncements.length === 0 && <EmptyState title="No data available" description="No announcements have been published yet." />}
            {latestAnnouncements.slice(0, 4).map((a, i) => (
              <div key={a.id} className={`flex items-start gap-3 ${i > 0 ? "pt-4" : ""}`}>
                <div className="h-8 w-8 rounded-md bg-accent/15 text-accent flex items-center justify-center shrink-0">
                  <Megaphone className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{a.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{a.body}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">{a.author || "System"} / {formatDate(a.postedAt)}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl">
          <CardHeader>
            <CardTitle className="font-display text-base">Latest payslip</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{myPay?.periodLabel || myPay?.period || "No payroll period available"}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {myPay ? (
              <>
                <div className="bg-muted/40 rounded-xl border border-border p-5 flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Net pay</div>
                    <div className="font-display text-3xl font-semibold mt-1">{formatCurrency(myPay.net || 0)}</div>
                    <div className="text-xs text-muted-foreground mt-1">Gross {formatCurrency(myPay.gross || 0)} / Tax {formatCurrency(myPay.tax || 0)}</div>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-success" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => navigate(`/payroll/${user?.employeeId}`)} data-testid="emp-view-payslip">View payslip</Button>
                  <Button variant="outline" onClick={() => navigate("/policies")} data-testid="emp-policies"><ScrollText className="h-4 w-4 mr-1.5" /> Policies</Button>
                </div>
              </>
            ) : (
              <EmptyState title="No data available" description="No payslip is available for your profile yet." />
            )}
            {latestPolicies.length > 0 && (
              <div className="pt-3 border-t border-border space-y-2">
                {latestPolicies.slice(0, 3).map((policy) => (
                  <button key={policy.id} type="button" onClick={() => navigate("/policies")} className="w-full text-left text-xs text-muted-foreground hover:text-foreground">
                    <span className="font-medium text-foreground">{policy.title}</span> / {policy.version}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
