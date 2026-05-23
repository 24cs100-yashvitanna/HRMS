import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wallet, TrendingUp, FileText, Download, Play, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { AppCard } from "@/components/AppCard";
import { DataTableShell } from "@/components/data/DataTableShell";

import {
  BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend,
} from "recharts";

import { employeeService } from "@/services/employeeService";
import { payrollService } from "@/services/payrollService";
import { formatCurrency, initials } from "@/utils/format";
import { useAuthStore } from "@/store/authStore";

const PAYROLL_CURRENT = payrollService.getCurrentPayroll();
const PAYROLL_TOTALS = payrollService.getPayrollTotals();
const PAYROLL_TREND = payrollService.getPayrollTrend();
const SALARY_STRUCTURE = payrollService.getSalaryStructure();
const EMPLOYEES = employeeService.getEmployees();

export default function Payroll() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isEmployee = user?.role === "employee";
  const [search, setSearch] = useState("");

  // Build employee-scoped payroll history (last 6 months)
  const myEmployeeId = user?.employeeId || EMPLOYEES[8].id;
  const myPay = PAYROLL_CURRENT.find(p => p.employeeId === myEmployeeId) || PAYROLL_CURRENT[0];
  const myHistory = ["Sep 2025","Oct 2025","Nov 2025","Dec 2025","Jan 2026","Feb 2026"].map((period, i) => ({
    ...myPay,
    id: `PR-${period.replace(' ','-')}-${myEmployeeId}`,
    period,
    gross: Math.round(myPay.gross * (1 + (i - 5) * 0.005)),
    net: Math.round(myPay.net * (1 + (i - 5) * 0.005)),
    status: i === 5 ? "Paid" : "Paid",
  }));

  const rows = useMemo(() => {
    const base = isEmployee ? myHistory : PAYROLL_CURRENT;
    return base.filter(r =>
      !search || `${r.employeeName || ""} ${r.department || ""} ${r.period || ""}`.toLowerCase().includes(search.toLowerCase())
    );
  }, [search, isEmployee, myHistory]);

  return (
    <div className="space-y-6" data-testid="payroll-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">{isEmployee ? "My payslips · 2025-26" : "February 2026 · Cycle"}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">{isEmployee ? "My salary & payslips" : "Payroll"}</h2>
          <p className="text-sm text-muted-foreground mt-1">{isEmployee ? "View and download your monthly payslips." : "Review, approve and distribute payroll across your organization."}</p>
        </div>
        {!isEmployee && (
          <div className="flex w-full sm:w-auto gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" data-testid="payroll-export"><Download className="h-4 w-4 mr-1.5" /> Export</Button>
            <Button className="flex-1 sm:flex-none" onClick={() => toast.success("Payroll initiated", { description: "47 employees will be paid by Feb 28" })} data-testid="payroll-run-btn">
              <Play className="h-4 w-4 mr-1.5" /> Run February payroll
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isEmployee ? (
          <>
            <StatCard label="Net · Feb 2026" value={formatCurrency(myPay.net)} hint="paid on 28 Feb" icon={Wallet} accent="success" testId="payroll-kpi-net" />
            <StatCard label="Gross · Feb 2026" value={formatCurrency(myPay.gross)} hint="before deductions" icon={Wallet} accent="primary" testId="payroll-kpi-gross" />
            <StatCard label="Annual salary" value={formatCurrency(myPay.gross * 12)} hint="CTC" icon={TrendingUp} accent="accent" testId="payroll-kpi-annual" />
            <StatCard label="YTD tax" value={formatCurrency(myPay.tax * 2)} hint="Jan + Feb deducted" icon={FileText} accent="warning" testId="payroll-kpi-tax" />
          </>
        ) : (
          <>
            <StatCard label="Gross payout" value={formatCurrency(PAYROLL_TOTALS.gross)} hint="Before deductions" icon={Wallet} accent="primary" testId="payroll-kpi-gross" />
            <StatCard label="Net payout" value={formatCurrency(PAYROLL_TOTALS.net)} hint="To be disbursed" icon={Wallet} accent="success" testId="payroll-kpi-net" />
            <StatCard label="Tax & deductions" value={formatCurrency(PAYROLL_TOTALS.tax)} hint="Federal + insurance" icon={FileText} accent="warning" testId="payroll-kpi-tax" />
            <StatCard label="Bonuses" value={formatCurrency(PAYROLL_TOTALS.bonus)} hint="Performance-based" icon={TrendingUp} accent="accent" testId="payroll-kpi-bonus" />
          </>
        )}
      </div>

      <Tabs defaultValue="register">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="register" data-testid="pay-tab-reg">{isEmployee ? "My payslips" : "Payroll register"}</TabsTrigger>
          <TabsTrigger value="structure" data-testid="pay-tab-str">Salary structure</TabsTrigger>
          {!isEmployee && <TabsTrigger value="analytics" data-testid="pay-tab-ana">Analytics</TabsTrigger>}
        </TabsList>

        <TabsContent value="register" className="mt-5 space-y-4">
          {!isEmployee && (
            <div className="bg-card border border-border rounded-xl p-3 flex flex-wrap gap-3 items-center">
              <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee…" className="pl-9" data-testid="payroll-search" />
              </div>
            </div>
          )}

          <DataTableShell>
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    {isEmployee ? <TableHead>Period</TableHead> : <TableHead>Employee</TableHead>}
                    {!isEmployee && <TableHead>Department</TableHead>}
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Tax</TableHead>
                    <TableHead className="text-right">Bonus</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                    <TableHead>Status</TableHead>
                    {isEmployee && <TableHead className="text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 25).map(r => (
                    <TableRow key={r.id} className={!isEmployee ? "cursor-pointer" : undefined} onClick={!isEmployee ? () => navigate(`/payroll/${r.employeeId}`) : undefined} data-testid={`pay-row-${r.id}`}>
                      {isEmployee ? (
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center"><Wallet className="h-4 w-4 text-muted-foreground" /></div>
                            <div>
                              <div className="font-medium text-sm">{r.period}</div>
                              <div className="text-xs text-muted-foreground">{r.id}</div>
                            </div>
                          </div>
                        </TableCell>
                      ) : (
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                            <div>
                              <div className="font-medium text-sm">{r.employeeName}</div>
                              <div className="text-xs text-muted-foreground">{r.title}</div>
                            </div>
                          </div>
                        </TableCell>
                      )}
                      {!isEmployee && <TableCell className="text-sm">{r.department}</TableCell>}
                      <TableCell className="text-right font-mono text-sm">{formatCurrency(r.gross)}</TableCell>
                      <TableCell className="text-right font-mono text-sm text-muted-foreground">-{formatCurrency(r.tax)}</TableCell>
                      <TableCell className="text-right font-mono text-sm text-accent">{r.bonus ? `+${formatCurrency(r.bonus)}` : "—"}</TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold">{formatCurrency(r.net)}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      {isEmployee && (
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => navigate(`/payroll/${myEmployeeId}`)}>View payslip</Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
          </DataTableShell>
        </TabsContent>

        <TabsContent value="structure" className="mt-5">
          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Standard salary structure</CardTitle></CardHeader>
            <CardContent>
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Component</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount / Percentage</TableHead>
                    <TableHead>Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {SALARY_STRUCTURE.map((s, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{s.component}</TableCell>
                      <TableCell><span className={`text-xs font-medium px-2 py-0.5 rounded ${s.type === "Earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>{s.type}</span></TableCell>
                      <TableCell className="font-mono text-sm">{s.percent}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.note}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </AppCard>
        </TabsContent>

        <TabsContent value="analytics" className="mt-5 space-y-4">
          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Payroll trend · last 6 months</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={PAYROLL_TREND}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v) => formatCurrency(v)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="gross" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="net" stroke="hsl(var(--chart-2))" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="tax" stroke="hsl(var(--chart-4))" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </AppCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
