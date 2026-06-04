import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock, Calendar, Wallet, FileText, LogIn, ArrowUpRight, Megaphone, ScrollText, CheckCircle2,
  Star,
} from "lucide-react";
import {
  BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";

import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { ActivityTimeline } from "@/components/ActivityTimeline";

import { StatCard } from "@/components/StatCard";
import { ANNOUNCEMENTS } from "@/mock-data";
import { attendanceService } from "@/services/attendanceService";
import { dashboardService } from "@/services/dashboardService";
import { employeeService } from "@/services/employeeService";
import { leaveService } from "@/services/leaveService";
import { useAuthStore, isManager } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { hasDirectReports } from "@/utils/hierarchy";
import { useLeaveWorkflowStore } from "@/store/leaveWorkflowStore";
import { getApprovalStageLabel, getPendingApproverName } from "@/utils/leaveWorkflow";
import { initials, formatCurrency, formatDate } from "@/utils/format";

const ATTENDANCE = attendanceService.getAttendanceRecords();
const EMPLOYEES = employeeService.getEmployees();
const LEAVE_BALANCES = leaveService.getLeaveBalances();

export default function EmployeeDashboard() {
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const requests = useLeaveWorkflowStore((s) => s.requests);
  const hydrateFromHierarchy = useLeaveWorkflowStore((s) => s.hydrateFromHierarchy);
  const [dashboard, setDashboard] = useState(null);
  const navigate = useNavigate();
  const baseEmp = employees.find((e) => e.id === user?.employeeId) || EMPLOYEES[8];
  const me = { ...baseEmp, ...user, salary: baseEmp.salary };
  const firstName = (user?.name || me.name || "").split(" ")[0];
  const hasTeam = (dashboard?.team?.teamSize || 0) > 0 || hasDirectReports(employees, me);
  const backendLeaveRequests = dashboard?.employee?.leave?.recent || [];
  const myLeaveRequests = (backendLeaveRequests.length ? backendLeaveRequests : requests.filter((request) => request.employeeId === me.id)).slice(0, 3);
  const latestAnnouncements = dashboard?.announcements?.length ? dashboard.announcements : ANNOUNCEMENTS;
  const latestPolicies = dashboard?.policies?.recent || [];
  const activityFeed = dashboard?.activityFeed || [];
  const myPerformance = dashboard?.performance?.me;

  useEffect(() => {
    if (employees.length) hydrateFromHierarchy(employees);
  }, [employees, hydrateFromHierarchy]);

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

  const myAttendance = ATTENDANCE.filter(a => a.employeeId === me.id).slice(0, 30);
  const attendance30d = dashboard?.employee?.attendance30d;
  const presentCount = attendance30d?.present ?? myAttendance.filter(a => a.status === "Present" || a.status === "Remote").length;
  const lateCount = attendance30d?.late ?? myAttendance.filter(a => a.status === "Late").length;
  const totalHours = attendance30d?.hours ?? myAttendance.reduce((s, a) => s + (a.hours || 0), 0);
  const pendingLeaveCount = dashboard?.employee?.leave?.pending ?? LEAVE_BALANCES[0].pending;

  const myPay = dashboard?.employee?.payroll || null;

  const hoursTrend = ["W1","W2","W3","W4"].map((w, i) => ({
    week: w,
    hours: 38 + (i % 2 === 0 ? 2 : -1) + i,
  }));

  return (
    <div className="space-y-8" data-testid="employee-dashboard">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14"><AvatarImage src={me.avatar} /><AvatarFallback>{initials(me.name)}</AvatarFallback></Avatar>
          <div>
            <p className="overline">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Hi {firstName}, welcome back.</h2>
            <div className="text-sm text-muted-foreground mt-1 flex items-center flex-wrap gap-2">
              <span>{me.title} · {me.department}</span>
              {isManager(me) && <Badge variant="secondary" className="bg-accent/15 text-accent border-accent/20 hover:bg-accent/20">Manager</Badge>}
              {hasTeam && <Badge variant="secondary" className="bg-primary/15 text-primary border-primary/20 hover:bg-primary/20">Has team</Badge>}
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => navigate("/leave")} data-testid="emp-apply-leave"><FileText className="h-4 w-4 mr-1.5" /> Apply leave</Button>
          <Button onClick={() => navigate("/attendance")} data-testid="emp-checkin"><LogIn className="h-4 w-4 mr-1.5" /> Check-in</Button>
          {hasTeam && <Button variant="outline" onClick={() => navigate("/team")} data-testid="emp-team-link">My team</Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard label="Attendance · 30d" value={`${presentCount}d`} hint={`${lateCount} late arrivals`} icon={Clock} accent="success" testId="emp-kpi-att" />
        <StatCard label="Hours logged" value={`${totalHours.toFixed(0)}h`} hint="this period" icon={Clock} accent="primary" testId="emp-kpi-hours" />
        <StatCard label="Leave balance" value={`${(LEAVE_BALANCES[0].total - LEAVE_BALANCES[0].used)}d`} hint={`${pendingLeaveCount} pending requests`} icon={Calendar} accent="accent" testId="emp-kpi-leave" />
        <StatCard label={`Net salary · ${myPay?.periodLabel || "latest"}`} value={formatCurrency(myPay?.net || 0)} hint={myPay?.status || "no payslip yet"} icon={Wallet} accent="warning" testId="emp-kpi-salary" />
        <StatCard label="My review" value={myPerformance?.managerRating || myPerformance?.selfRating || "—"} hint={myPerformance?.status || "not started"} icon={Star} accent="primary" testId="emp-kpi-performance" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* hours chart */}
        <Card className="lg:col-span-2 border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">Hours this month</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Weekly breakdown</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={hoursTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="week" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="hours" fill="hsl(var(--chart-1))" radius={[4,4,0,0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* leave balance */}
        <Card className="border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">My leave balance</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">2026 allocation</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {LEAVE_BALANCES.slice(0, 4).map(b => (
              <div key={b.id}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: b.color }} />{b.name}</span>
                  <span className="font-mono">{b.total - b.used} / {b.total}</span>
                </div>
                <Progress value={((b.total - b.used) / Math.max(1, b.total)) * 100} className="h-1.5" />
              </div>
            ))}
            <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => navigate("/leave")}>View leave history <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border rounded-xl shadow-none">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="font-display text-base">Leave approval workflow</CardTitle>
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/leave")}>Open leave module <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {myLeaveRequests.length === 0 && <p className="text-sm text-muted-foreground">No leave requests submitted yet.</p>}
          {myLeaveRequests.map((request) => (
            <div key={request.id} className="border border-border rounded-lg p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">{request.type} · {formatDate(request.startDate)} → {formatDate(request.endDate)}</div>
                <StatusBadge status={request.status} />
              </div>
              <div className="text-xs text-muted-foreground mt-1">Current stage: {getApprovalStageLabel(request, employees)}</div>
              <div className="text-xs text-muted-foreground">Pending approver: {getPendingApproverName(request, employees)}</div>
              <div className="mt-2 space-y-1">
                {(request.timeline || []).slice(-3).reverse().map((event, index) => (
                  <div key={`${request.id}-timeline-${index}`} className="text-[11px] text-muted-foreground">
                    {event.at} · {event.action} · {event.byName}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-border rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-base">Recent activity</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/announcements")}>Company feed <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
          </CardHeader>
          <CardContent>
            <ActivityTimeline items={activityFeed} limit={5} onOpen={navigate} />
          </CardContent>
        </Card>

        {/* announcements */}
        <Card className="border-border rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-base flex items-center gap-2"><Megaphone className="h-4 w-4" /> Latest announcements</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/announcements")}>View all <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
          </CardHeader>
          <CardContent className="space-y-4 divide-y divide-border">
            {latestAnnouncements.slice(0, 4).map((a, i) => (
              <div key={a.id} className={`flex items-start gap-3 ${i > 0 ? 'pt-4' : ''}`}>
                <div className="h-8 w-8 rounded-md bg-accent/15 text-accent flex items-center justify-center shrink-0">
                  <Megaphone className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{a.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{a.body}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">{a.author} · {formatDate(a.postedAt)}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* payslip + quick links */}
        <Card className="border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">Latest payslip</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">February 2026</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted/40 rounded-xl border border-border p-5 flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Net pay</div>
                <div className="font-display text-3xl font-semibold tracking-tight mt-1">{formatCurrency(myPay?.net || 0)}</div>
                <div className="text-xs text-muted-foreground mt-1">Gross {formatCurrency(myPay?.gross || 0)} · Tax {formatCurrency(myPay?.tax || 0)}</div>
              </div>
              <CheckCircle2 className="h-8 w-8 text-success" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => navigate(`/payroll/${me.id}`)} data-testid="emp-view-payslip">View payslip</Button>
              <Button variant="outline" onClick={() => navigate("/policies")} data-testid="emp-policies"><ScrollText className="h-4 w-4 mr-1.5" /> Policies</Button>
            </div>
            {latestPolicies.length > 0 && (
              <div className="pt-3 border-t border-border space-y-2">
                {latestPolicies.slice(0, 3).map((policy) => (
                  <button key={policy.id} type="button" onClick={() => navigate("/policies")} className="w-full text-left text-xs text-muted-foreground hover:text-foreground">
                    <span className="font-medium text-foreground">{policy.title}</span> · {policy.version}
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
