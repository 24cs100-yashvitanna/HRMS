import { useState, useMemo } from "react";
import { Clock, LogIn, LogOut, Search, Calendar as CalendarIcon, Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import {
  BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";

import { attendanceService } from "@/services/attendanceService";
import { employeeService } from "@/services/employeeService";
import { initials } from "@/utils/format";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { scopeEmployeesToHierarchy } from "@/utils/hierarchy";

const ATTENDANCE = attendanceService.getAttendanceRecords();
const TODAY_ATTENDANCE_SUMMARY = attendanceService.getTodaySummary();
const MONTHLY_ATTENDANCE_TREND = attendanceService.getMonthlyTrend();
const EMPLOYEES = employeeService.getEmployees();

export default function Attendance() {
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const isEmployee = user?.role === "employee";
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [now, setNow] = useState(new Date());
  const [checkedIn, setCheckedIn] = useState(true);

  const today = new Date().toISOString().slice(0, 10);
  const scopedEmployees = scopeEmployeesToHierarchy(employees, user);
  const scopedIds = scopedEmployees.map((employee) => employee.id);
  const teamView = isEmployee && scopedIds.length > 0;
  const scopedAtt = isEmployee && scopedIds.length === 0
    ? ATTENDANCE.filter(a => a.employeeId === user?.employeeId).length > 0
      ? ATTENDANCE.filter(a => a.employeeId === user?.employeeId)
      : ATTENDANCE.filter(a => a.employeeId === EMPLOYEES[8].id).map(a => ({ ...a, employeeId: user?.employeeId, employeeName: user?.name, avatar: user?.avatar }))
    : ATTENDANCE.filter(a => scopedIds.includes(a.employeeId));
  const todayRecords = scopedAtt.filter((record) => record.date === today);

  const todays = useMemo(() => {
    const base = teamView ? todayRecords : isEmployee ? scopedAtt : scopedAtt.filter(a => a.date === today);
    return base
      .filter(a => filter === "all" || a.status === filter)
      .filter(a => !search || a.employeeName.toLowerCase().includes(search.toLowerCase()))
      .slice(0, isEmployee ? 30 : 30);
  }, [search, filter, today, scopedAtt, todayRecords, isEmployee, teamView]);

  const lateArrivals = todayRecords.filter(a => a.status === "Late");
  const overtimeEmps = teamView ? todayRecords.filter(a => a.overtime > 0) : scopedAtt.filter(a => a.date === today && a.overtime > 0);

  // attendance calendar grid (last 30 days)
  const calendarDays = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const recs = scopedAtt.filter(a => a.date === iso);
      const present = isEmployee
        ? (recs.find(r => r.status === "Present" || r.status === "Remote") ? 1 : 0)
        : recs.filter(r => r.status === "Present" || r.status === "Remote").length;
      const total = isEmployee ? 1 : scopedEmployees.length || EMPLOYEES.length;
      days.push({ date: iso, day: d.getDate(), weekday: d.toLocaleDateString("en", { weekday: "short" }), pct: total ? present / total : 0, isWeekend: d.getDay() === 0 || d.getDay() === 6 });
    }
    return days;
  }, [scopedAtt, isEmployee]);

  return (
    <div className="space-y-6" data-testid="attendance-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">{teamView ? "Team attendance" : isEmployee ? "My attendance" : "Attendance"}</h2>
          <p className="text-sm text-muted-foreground mt-1">{teamView ? "Track your team's check-ins, history, and hours." : isEmployee ? "Track your own check-ins, history, and hours." : "Live attendance, late arrivals and overtime in one view."}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-muted-foreground">{teamView ? "Team check-in" : "Your check-in"}</div>
            <div className="font-mono font-medium">{new Date().toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
          {checkedIn ? (
            <Button variant="outline" onClick={() => { setCheckedIn(false); toast.success("Checked out", { description: "Have a great evening" }); }} data-testid="check-out-btn">
              <LogOut className="h-4 w-4 mr-1.5" /> Check out
            </Button>
          ) : (
            <Button onClick={() => { setCheckedIn(true); toast.success("Checked in", { description: "Marked present for today" }); }} data-testid="check-in-btn">
              <LogIn className="h-4 w-4 mr-1.5" /> Check in
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isEmployee ? (
          <>
            <StatCard label={teamView ? "Present today" : "Present this month"} value={teamView ? todayRecords.filter(a => a.status === "Present" || a.status === "Remote").length : scopedAtt.filter(a => a.status === "Present" || a.status === "Remote").length} hint={teamView ? `${Math.round((todayRecords.filter(a => a.status === "Present" || a.status === "Remote").length / Math.max(1, scopedEmployees.length)) * 100)}% of team` : "working days marked"} icon={Clock} accent="success" testId="kpi-present" />
            <StatCard label="Late arrivals" value={teamView ? lateArrivals.length : scopedAtt.filter(a => a.status === "Late").length} hint={teamView ? "today" : "past 9:30 AM"} icon={Clock} accent="warning" testId="kpi-late" />
            <StatCard label="On leave" value={teamView ? todayRecords.filter(a => a.status === "Leave").length : scopedAtt.filter(a => a.status === "Leave").length} hint={teamView ? "today" : "approved days"} icon={CalendarIcon} accent="primary" testId="kpi-onleave" />
            <StatCard label={teamView ? "Team hours · today" : "Hours · 30d"} value={`${(teamView ? todayRecords : scopedAtt).reduce((s,a) => s + (a.hours || 0), 0).toFixed(0)}h`} hint="logged total" icon={Clock} accent="accent" testId="kpi-hours" />
          </>
        ) : (
          <>
            <StatCard label="Present today" value={TODAY_ATTENDANCE_SUMMARY.present} hint={`${Math.round((TODAY_ATTENDANCE_SUMMARY.present/TODAY_ATTENDANCE_SUMMARY.total)*100)}% of team`} icon={Clock} accent="success" testId="kpi-present" />
            <StatCard label="Late arrivals" value={TODAY_ATTENDANCE_SUMMARY.late} hint="Past 9:30 AM" icon={Clock} accent="warning" testId="kpi-late" />
            <StatCard label="On leave" value={TODAY_ATTENDANCE_SUMMARY.onLeave} hint="Approved leave today" icon={CalendarIcon} accent="primary" testId="kpi-onleave" />
            <StatCard label="Absent" value={TODAY_ATTENDANCE_SUMMARY.absent} hint="No check-in recorded" icon={Clock} accent="primary" testId="kpi-absent" />
          </>
        )}
      </div>

      <Tabs defaultValue="today">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="today" data-testid="att-tab-today">{teamView ? "Team today" : isEmployee ? "My history" : "Today"}</TabsTrigger>
          <TabsTrigger value="calendar" data-testid="att-tab-calendar">Calendar</TabsTrigger>
          {!isEmployee && <TabsTrigger value="analytics" data-testid="att-tab-analytics">Analytics</TabsTrigger>}
        </TabsList>

        <TabsContent value="today" className="space-y-4 mt-5">
          <div className="bg-card border border-border rounded-xl p-3 flex flex-wrap gap-3 items-center">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={teamView ? "Search team member…" : "Search employee…"} className="pl-9" data-testid="att-search" />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[160px]" data-testid="att-filter"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="Present">Present</SelectItem>
                <SelectItem value="Late">Late</SelectItem>
                <SelectItem value="Remote">Remote</SelectItem>
                <SelectItem value="Absent">Absent</SelectItem>
                <SelectItem value="Leave">Leave</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" className="ml-auto"><Download className="h-4 w-4 mr-1.5" /> Export</Button>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Check-out</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Overtime</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {todays.map(r => (
                    <TableRow key={r.id} data-testid={`att-row-${r.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                          <span className="font-medium text-sm">{r.employeeName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{r.department}</TableCell>
                      <TableCell className="font-mono text-sm">{r.checkIn || "—"}</TableCell>
                      <TableCell className="font-mono text-sm">{r.checkOut || "—"}</TableCell>
                      <TableCell className="font-mono text-sm">{r.hours ? r.hours.toFixed(1) : "—"}</TableCell>
                      <TableCell className="font-mono text-sm">{r.overtime ? `+${r.overtime}h` : "—"}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="calendar" className="mt-5">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Last 30 days · team attendance heatmap</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-10 gap-1.5">
                {calendarDays.map(d => (
                  <div key={d.date}
                    className="aspect-square rounded-md border border-border flex flex-col items-center justify-center text-[10px]"
                    style={{ background: d.isWeekend ? "hsl(var(--muted)/0.4)" : `hsl(var(--chart-1) / ${0.15 + d.pct * 0.65})`, color: d.pct > 0.6 ? "white" : undefined }}
                    title={`${d.date} · ${(d.pct*100).toFixed(0)}%`}
                  >
                    <span className="font-semibold">{d.day}</span>
                    <span className="opacity-70">{d.weekday.slice(0,1)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between text-xs text-muted-foreground">
                <span>Darker = higher attendance</span>
                <div className="flex items-center gap-1">
                  {[0.2, 0.4, 0.6, 0.8, 1].map(v => (
                    <span key={v} className="h-3 w-6 rounded-sm border border-border" style={{ background: `hsl(var(--chart-1) / ${v})` }} />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="mt-5 space-y-4">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">6-month attendance trend</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={MONTHLY_ATTENDANCE_TREND}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="present" stackId="a" fill="hsl(var(--chart-1))" radius={[0,0,0,0]} />
                  <Bar dataKey="late" stackId="a" fill="hsl(var(--chart-2))" />
                  <Bar dataKey="absent" stackId="a" fill="hsl(var(--chart-4))" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Late arrivals today</CardTitle></CardHeader>
              <CardContent className="divide-y divide-border">
                {lateArrivals.slice(0, 6).map(r => (
                  <div key={r.id} className="py-2.5 flex items-center gap-3">
                    <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{r.employeeName}</div>
                      <div className="text-xs text-muted-foreground">{r.department}</div>
                    </div>
                    <div className="font-mono text-sm">{r.checkIn}</div>
                  </div>
                ))}
                {lateArrivals.length === 0 && <p className="text-sm text-muted-foreground py-4">No late arrivals — great work!</p>}
              </CardContent>
            </Card>

            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Overtime today</CardTitle></CardHeader>
              <CardContent className="divide-y divide-border">
                {overtimeEmps.slice(0, 6).map(r => (
                  <div key={r.id} className="py-2.5 flex items-center gap-3">
                    <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{r.employeeName}</div>
                      <div className="text-xs text-muted-foreground">{r.department}</div>
                    </div>
                    <div className="text-sm font-mono text-accent">+{r.overtime}h</div>
                  </div>
                ))}
                {overtimeEmps.length === 0 && <p className="text-sm text-muted-foreground py-4">No overtime logged today.</p>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
