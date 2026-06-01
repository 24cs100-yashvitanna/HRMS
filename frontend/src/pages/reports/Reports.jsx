import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppCard } from "@/components/AppCard";

import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line,
} from "recharts";

import { attendanceService } from "@/services/attendanceService";
import { employeeService } from "@/services/employeeService";
import { leaveService } from "@/services/leaveService";
import { payrollService } from "@/services/payrollService";
import { formatCurrency } from "@/utils/format";

const CHART_COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];
const MONTHLY_ATTENDANCE_TREND = attendanceService.getMonthlyTrend();
const LEAVE_TREND = leaveService.getLeaveTrend();
const DEPARTMENTS = employeeService.getDepartments();

const REPORTS = [
  { id: "att-monthly", title: "Monthly attendance report", subtitle: "Updated weekly", category: "Attendance" },
  { id: "pay-yearly", title: "Annual payroll summary", subtitle: "Fiscal year 2025", category: "Payroll" },
  { id: "leave-quart", title: "Quarterly leave report", subtitle: "By department", category: "Leave" },
  { id: "headcount", title: "Headcount by department", subtitle: "All locations", category: "Employees" },
  { id: "compliance", title: "Compliance audit report", subtitle: "Q4 2025", category: "Compliance" },
];

export default function Reports() {
  const [payrollTrend, setPayrollTrend] = useState([]);
  const deptData = DEPARTMENTS.map(d => ({ name: d.name, value: d.members }));

  useEffect(() => {
    let active = true;

    payrollService
      .fetchPayroll()
      .then((payroll) => {
        if (active) setPayrollTrend(payroll?.trend || []);
      })
      .catch(() => {
        if (active) setPayrollTrend([]);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Insights · Last 6 months</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Reports & analytics</h2>
          <p className="text-sm text-muted-foreground mt-1">Cross-functional insights across attendance, payroll, hiring and people.</p>
        </div>
        <Button variant="outline" onClick={() => toast.success("Export started", { description: "Report will be ready shortly" })} data-testid="export-all-btn">
          <Download className="h-4 w-4 mr-1.5" /> Export all
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Attendance · 6 months</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={MONTHLY_ATTENDANCE_TREND}>
                <defs>
                  <linearGradient id="r1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="present" stroke="hsl(var(--chart-1))" strokeWidth={2.5} fill="url(#r1)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </AppCard>

        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Payroll · gross vs net</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={payrollTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v) => formatCurrency(v)} />
                <Line type="monotone" dataKey="gross" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="net" stroke="hsl(var(--chart-2))" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </AppCard>

        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Leave usage by type</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={LEAVE_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="annual" stackId="a" fill="hsl(var(--chart-1))" />
                <Bar dataKey="sick" stackId="a" fill="hsl(var(--chart-2))" />
                <Bar dataKey="personal" stackId="a" fill="hsl(var(--chart-4))" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </AppCard>

        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Headcount by department</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={deptData} dataKey="value" nameKey="name" outerRadius={90} innerRadius={50} paddingAngle={3}>
                  {deptData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </AppCard>
      </div>

      <AppCard>
        <CardHeader><CardTitle className="font-display text-base">Saved reports</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {REPORTS.map(r => (
              <div key={r.id} className="border border-border rounded-lg p-4 hover:bg-muted/40 transition-colors" data-testid={`report-${r.id}`}>
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="overline">{r.category}</div>
                    <div className="text-sm font-medium mt-1">{r.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{r.subtitle}</div>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8"><Download className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </AppCard>
    </div>
  );
}
