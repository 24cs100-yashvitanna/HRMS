import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend,
} from "recharts";

import { payrollService } from "@/services/payrollService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { formatCurrency, initials } from "@/utils/format";
import { useAuthStore } from "@/store/authStore";

export default function Payroll() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isEmployee = user?.role === "employee";
  const [search, setSearch] = useState("");
  const [payroll, setPayroll] = useState(null);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const currentRows = payroll?.currentPayroll || [];
  const myEmployeeId = user?.employeeId;
  const myPay = payslips[0] || currentRows.find((p) => String(p.employeeId) === String(myEmployeeId)) || null;

  const loadPayroll = async () => {
    setLoading(true);
    try {
      const summary = await payrollService.fetchPayroll();
      const employeePayslips = isEmployee ? await payrollService.fetchPayrollItems() : [];
      setPayroll(summary);
      setPayslips(employeePayslips);
    } catch (error) {
      toast.error("Unable to load payroll", {
        description: getApiErrorMessage(error, "Please try again."),
      });
      setPayroll(null);
      setPayslips([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayroll();
  }, []);

  const rows = useMemo(() => {
    const base = isEmployee ? payslips : currentRows;
    return base.filter((row) =>
      !search || `${row.employeeName || ""} ${row.department || ""} ${row.periodLabel || row.period || ""}`.toLowerCase().includes(search.toLowerCase())
    );
  }, [search, isEmployee, payslips, currentRows]);

  const totals = payroll?.totals || { gross: 0, net: 0, tax: 0, bonus: 0 };
  const trend = payroll?.trend || [];
  const salaryStructure = payroll?.salaryStructure || [];
  const periodLabel = payroll?.currentRun?.periodLabel || myPay?.periodLabel || myPay?.period || "Current period";

  const handleGeneratePayroll = async () => {
    setGenerating(true);
    try {
      const run = await payrollService.generatePayroll();
      toast.success("Payroll generated", {
        description: `${run.totalEmployees} employees included for ${run.periodLabel || run.period}.`,
      });
      await loadPayroll();
    } catch (error) {
      toast.error("Unable to generate payroll", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleExportPayroll = () => {
    if (!rows.length) {
      toast.error("Nothing to export", {
        description: "Generate payroll first, then export the register.",
      });
      return;
    }

    const headers = [
      "Period",
      "Employee",
      "Department",
      "Designation",
      "Annual Salary",
      "Working Days",
      "Paid Leave Days",
      "Unpaid Leave Days",
      "Absent Days",
      "Payable Days",
      "LOP Days",
      "LOP Deduction",
      "Gross",
      "Tax",
      "Fixed Deduction",
      "Total Deductions",
      "Net",
      "Status",
    ];
    const csvRows = rows.map((row) => [
      row.periodLabel || row.period || "",
      row.employeeName || "",
      row.department || "",
      row.title || row.designation || "",
      row.annualSalary || 0,
      row.workingDays || 0,
      row.paidLeaveDays || 0,
      row.unpaidLeaveDays || 0,
      row.absentDays || 0,
      row.payableDays || 0,
      row.lopDays || 0,
      row.lopDeduction || 0,
      row.gross || 0,
      row.tax || 0,
      row.fixedDeduction || 0,
      row.totalDeduction || 0,
      row.net || 0,
      row.status || "",
    ]);
    const csv = [headers, ...csvRows]
      .map((values) => values.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `payroll-register-${payroll?.currentRun?.period || "latest"}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Payroll register exported", {
      description: `${rows.length} row${rows.length === 1 ? "" : "s"} downloaded.`,
    });
  };

  return (
    <div className="module-shell" data-testid="payroll-page">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="overline">{isEmployee ? "My payslips" : `${periodLabel} cycle`}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">{isEmployee ? "My salary & payslips" : "Payroll"}</h2>
          <p className="text-sm text-muted-foreground mt-1">{isEmployee ? "View and download your monthly payslips." : "Generate and review lightweight payroll runs across your organization."}</p>
        </div>
        {!isEmployee && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={handleExportPayroll} data-testid="payroll-export"><Download className="h-4 w-4 mr-1.5" /> Export</Button>
            <Button className="flex-1 sm:flex-none" onClick={handleGeneratePayroll} disabled={generating} data-testid="payroll-run-btn">
              <Play className="h-4 w-4 mr-1.5" /> {generating ? "Generating..." : "Generate payroll"}
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {isEmployee ? (
          <>
            <StatCard label={`Net - ${myPay?.periodLabel || myPay?.period || "latest"}`} value={formatCurrency(myPay?.net || 0)} hint={myPay?.status || "no payslip yet"} icon={Wallet} accent="success" testId="payroll-kpi-net" />
            <StatCard label={`Gross - ${myPay?.periodLabel || myPay?.period || "latest"}`} value={formatCurrency(myPay?.gross || 0)} hint="before deductions" icon={Wallet} accent="primary" testId="payroll-kpi-gross" />
            <StatCard label="Annual salary" value={formatCurrency(myPay?.annualSalary || 0)} hint="contractual gross" icon={TrendingUp} accent="accent" testId="payroll-kpi-annual" />
            <StatCard label="Deductions" value={formatCurrency(myPay?.totalDeduction || 0)} hint="latest period" icon={FileText} accent="warning" testId="payroll-kpi-tax" />
          </>
        ) : (
          <>
            <StatCard label="Gross payout" value={formatCurrency(totals.gross)} hint="Before deductions" icon={Wallet} accent="primary" testId="payroll-kpi-gross" />
            <StatCard label="Net payout" value={formatCurrency(totals.net)} hint="To be disbursed" icon={Wallet} accent="success" testId="payroll-kpi-net" />
            <StatCard label="Deductions" value={formatCurrency(totals.tax)} hint="Withholding + fixed" icon={FileText} accent="warning" testId="payroll-kpi-tax" />
            <StatCard label="Employees" value={payroll?.currentRun?.totalEmployees || rows.length} hint={payroll?.currentRun?.status || "current run"} icon={TrendingUp} accent="accent" testId="payroll-kpi-bonus" />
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
            <div className="control-panel flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee..." className="pl-9" data-testid="payroll-search" />
              </div>
            </div>
          )}

          <DataTableShell>
            <Table className="data-table">
              <TableHeader>
                <TableRow>
                  {isEmployee ? <TableHead>Period</TableHead> : <TableHead>Employee</TableHead>}
                  {!isEmployee && <TableHead>Department</TableHead>}
                  <TableHead className="text-right">Days</TableHead>
                  <TableHead className="text-right">LOP</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Deductions</TableHead>
                  <TableHead className="text-right">Bonus</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                  <TableHead>Status</TableHead>
                  {isEmployee && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {!rows.length && (
                  <TableRow>
                    <TableCell colSpan={isEmployee ? 9 : 9} className="text-center text-sm text-muted-foreground py-8">
                      {loading ? "Loading payroll..." : "No payroll has been generated yet."}
                    </TableCell>
                  </TableRow>
                )}
                {rows.slice(0, 25).map((row) => (
                  <TableRow key={row.id} className={!isEmployee ? "cursor-pointer" : undefined} onClick={!isEmployee ? () => navigate(`/payroll/${row.employeeId}`) : undefined} data-testid={`pay-row-${row.id}`}>
                    {isEmployee ? (
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center"><Wallet className="h-4 w-4 text-muted-foreground" /></div>
                          <div>
                            <div className="font-medium text-sm">{row.periodLabel || row.period}</div>
                            <div className="text-xs text-muted-foreground">{row.id}</div>
                          </div>
                        </div>
                      </TableCell>
                    ) : (
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={row.avatar} /><AvatarFallback>{initials(row.employeeName)}</AvatarFallback></Avatar>
                          <div>
                            <div className="font-medium text-sm">{row.employeeName}</div>
                            <div className="text-xs text-muted-foreground">{row.title || row.designation}</div>
                          </div>
                        </div>
                      </TableCell>
                    )}
                    {!isEmployee && <TableCell className="text-sm">{row.department}</TableCell>}
                    <TableCell className="text-right text-sm">
                      <div className="font-mono">{row.payableDays}/{row.workingDays}</div>
                      <div className="text-xs text-muted-foreground">payable</div>
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      <div className="font-mono">{row.lopDays || 0}d</div>
                      <div className="text-xs text-muted-foreground">{formatCurrency(row.lopDeduction || 0)}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatCurrency(row.gross)}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">-{formatCurrency(row.totalDeduction || 0)}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-accent">{row.bonus ? `+${formatCurrency(row.bonus)}` : "-"}</TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold">{formatCurrency(row.net)}</TableCell>
                    <TableCell><StatusBadge status={row.status} /></TableCell>
                    {isEmployee && (
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => navigate(`/payroll/${row.id || myEmployeeId}`)}>View payslip</Button>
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
                  {salaryStructure.map((item, index) => (
                    <TableRow key={`${item.component}-${index}`}>
                      <TableCell className="font-semibold">{item.component}</TableCell>
                      <TableCell><span className={`text-xs font-medium px-2 py-0.5 rounded ${item.type === "Earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>{item.type}</span></TableCell>
                      <TableCell className="font-mono text-sm">{item.percent}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.note}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </AppCard>
        </TabsContent>

        <TabsContent value="analytics" className="mt-5 space-y-4">
          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Payroll trend - last 6 runs</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(value) => `INR ${(value / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(value) => formatCurrency(value)} />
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
