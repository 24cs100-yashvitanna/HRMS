import { useNavigate } from "react-router-dom";
import {
  Users, UserCheck, Wallet, Briefcase, Calendar, UserPlus, Megaphone, CalendarCheck, ArrowUpRight,
  Gift, Activity, Clock,
} from "lucide-react";
import EmployeeDashboard from "@/pages/employee/EmployeeDashboard";
import { useAuthStore } from "@/store/authStore";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";

import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Progress } from "@/components/ui/progress";

import {
  TODAY_ATTENDANCE_SUMMARY, MONTHLY_ATTENDANCE_TREND, EMPLOYEES, DEPARTMENTS,
  HIRING_FUNNEL, PAYROLL_TREND, RECENT_ACTIVITIES, UPCOMING_BIRTHDAYS, COMPANY,
} from "@/mock-data";
import { initials, formatCurrency, timeAgo } from "@/utils/format";

const CHART_COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

export default function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  // Employee role gets a self-service dashboard
  if (user?.role === "employee") return <EmployeeDashboard />;

  const deptData = DEPARTMENTS.map(d => ({ name: d.name, value: d.members }));
  const attendancePct = Math.round((TODAY_ATTENDANCE_SUMMARY.present / TODAY_ATTENDANCE_SUMMARY.total) * 100);

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">{COMPANY.name} · {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight mt-1">Good morning, Maya.</h2>
          <p className="text-sm text-muted-foreground mt-1.5">Here's what's happening across your organization today.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => navigate("/employees/new")} data-testid="qa-add-employee">
            <UserPlus className="h-4 w-4 mr-1.5" /> Add Employee
          </Button>
          <Button variant="outline" onClick={() => navigate("/payroll")} data-testid="qa-run-payroll">
            <Wallet className="h-4 w-4 mr-1.5" /> Run Payroll
          </Button>
          <Button variant="outline" onClick={() => navigate("/recruitment")} data-testid="qa-post-job">
            <Megaphone className="h-4 w-4 mr-1.5" /> Post a Job
          </Button>
          <Button onClick={() => navigate("/leave")} data-testid="qa-approve-leave">
            <CalendarCheck className="h-4 w-4 mr-1.5" /> Approve Leave
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Employees" value={EMPLOYEES.length} hint="3 joined this month" trend={6.4} icon={Users} accent="primary" testId="kpi-employees" />
        <StatCard label="Present Today" value={`${attendancePct}%`} hint={`${TODAY_ATTENDANCE_SUMMARY.present} of ${TODAY_ATTENDANCE_SUMMARY.total}`} trend={2.1} icon={UserCheck} accent="success" testId="kpi-attendance" />
        <StatCard label="Open Positions" value={5} hint="142 active candidates" trend={12.0} icon={Briefcase} accent="accent" testId="kpi-openings" />
        <StatCard label="Feb Payroll" value={formatCurrency(487210)} hint="47 employees · 3 pending" trend={-1.2} icon={Wallet} accent="warning" testId="kpi-payroll" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 border-border rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="font-display text-base">Attendance trend</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Last 6 months</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-chart-1" /> Present</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-chart-2" /> Late</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-chart-4" /> Absent</span>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={MONTHLY_ATTENDANCE_TREND} margin={{ left: -20, right: 10, top: 10 }}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="present" stroke="hsl(var(--chart-1))" strokeWidth={2.5} fill="url(#g1)" />
                <Area type="monotone" dataKey="late" stroke="hsl(var(--chart-2))" strokeWidth={2} fillOpacity={0} />
                <Area type="monotone" dataKey="absent" stroke="hsl(var(--chart-4))" strokeWidth={2} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">Headcount by department</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{EMPLOYEES.length} employees · {DEPARTMENTS.length} departments</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={deptData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={3}>
                  {deptData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-1.5 mt-2">
              {DEPARTMENTS.slice(0, 6).map((d, i) => (
                <div key={d.id} className="flex items-center gap-2 text-xs">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <span className="truncate">{d.name}</span>
                  <span className="ml-auto text-muted-foreground">{d.members}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Lower row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">Hiring funnel</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Active candidates this quarter</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={HIRING_FUNNEL} layout="vertical" margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis type="category" dataKey="stage" stroke="hsl(var(--muted-foreground))" fontSize={11} width={75} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">Payroll trend</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Net payout, last 6 months</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={PAYROLL_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="net" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="font-display text-base flex items-center gap-2">
                <Gift className="h-4 w-4 text-accent" /> Upcoming birthdays
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">This week</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {UPCOMING_BIRTHDAYS.slice(0, 5).map((e) => (
              <div key={e.id} className="flex items-center gap-3" data-testid={`birthday-${e.id}`}>
                <Avatar className="h-9 w-9">
                  <AvatarImage src={e.avatar} />
                  <AvatarFallback>{initials(e.name)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{e.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{e.title}</div>
                </div>
                <div className="text-xs text-accent font-medium">in {e.daysAway}d</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Activity feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 border-border rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-base flex items-center gap-2">
              <Activity className="h-4 w-4" /> Recent activity
            </CardTitle>
            <Button variant="ghost" size="sm" className="text-xs">View all <ArrowUpRight className="h-3 w-3 ml-1" /></Button>
          </CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {RECENT_ACTIVITIES.map((a) => (
                <li key={a.id} className="flex items-start gap-3" data-testid={`activity-${a.id}`}>
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={a.who.avatar} />
                    <AvatarFallback>{initials(a.who.name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm">
                      <span className="font-medium">{a.who.name}</span>{" "}
                      <span className="text-muted-foreground">{a.action}</span>{" "}
                      <span className="font-medium">{a.target}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1"><Clock className="h-3 w-3" /> {a.time}</div>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="border-border rounded-xl shadow-none">
          <CardHeader>
            <CardTitle className="font-display text-base">Today at Northwind</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Attendance snapshot</p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span>Present</span>
                <span className="font-semibold">{TODAY_ATTENDANCE_SUMMARY.present}</span>
              </div>
              <Progress value={(TODAY_ATTENDANCE_SUMMARY.present / TODAY_ATTENDANCE_SUMMARY.total) * 100} className="h-2" />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span>Late arrivals</span>
                <span className="font-semibold">{TODAY_ATTENDANCE_SUMMARY.late}</span>
              </div>
              <Progress value={(TODAY_ATTENDANCE_SUMMARY.late / TODAY_ATTENDANCE_SUMMARY.total) * 100} className="h-2 [&>div]:bg-warning" />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span>On leave</span>
                <span className="font-semibold">{TODAY_ATTENDANCE_SUMMARY.onLeave}</span>
              </div>
              <Progress value={(TODAY_ATTENDANCE_SUMMARY.onLeave / TODAY_ATTENDANCE_SUMMARY.total) * 100} className="h-2 [&>div]:bg-info" />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span>Absent</span>
                <span className="font-semibold">{TODAY_ATTENDANCE_SUMMARY.absent}</span>
              </div>
              <Progress value={(TODAY_ATTENDANCE_SUMMARY.absent / TODAY_ATTENDANCE_SUMMARY.total) * 100} className="h-2 [&>div]:bg-destructive" />
            </div>
            <div className="pt-2 border-t border-border flex items-center justify-between">
              <StatusBadge status="Active" />
              <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/attendance")}>
                Open attendance <ArrowUpRight className="h-3 w-3 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
