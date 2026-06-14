import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, CalendarClock, Download, FileSpreadsheet, FileText, RefreshCw, TableProperties, Users } from "lucide-react";
import { toast } from "sonner";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

import { AppCard } from "@/components/AppCard";
import { DataTableShell } from "@/components/data/DataTableShell";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getApiErrorMessage } from "@/services/apiResponse";
import { reportService, REPORT_TYPES } from "@/services/reportService";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency } from "@/utils/format";

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

const currencyKeys = new Set(["grossTotal", "deductionTotal", "netTotal"]);

const formatValue = (key, value) => {
  if (currencyKeys.has(key)) return formatCurrency(value || 0);
  return value ?? "-";
};

const humanize = (value) => String(value || "")
  .replace(/([A-Z])/g, " $1")
  .replace(/^./, (char) => char.toUpperCase());

const firstChart = (charts = {}) => {
  const entry = Object.entries(charts).find(([, value]) => Array.isArray(value) && value.length);
  return entry ? { key: entry[0], data: entry[1] } : null;
};

export default function Reports() {
  const user = useAuthStore((state) => state.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const reportTypes = useMemo(
    () => user?.role === "admin" ? REPORT_TYPES.filter((type) => type.id !== "payroll") : REPORT_TYPES,
    [user?.role],
  );
  const requestedType = searchParams.get("type") || "employees";
  const initialType = reportTypes.some((type) => type.id === requestedType) ? requestedType : "employees";
  const [selectedType, setSelectedType] = useState(initialType);
  const [dashboard, setDashboard] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState("");
  const reportNow = new Date();
  const [performancePeriod, setPerformancePeriod] = useState("monthly");
  const [performanceMonth, setPerformanceMonth] = useState(`${reportNow.getFullYear()}-${String(reportNow.getMonth() + 1).padStart(2, "0")}`);

  const chart = firstChart(report?.charts);
  const summaryEntries = Object.entries(report?.summary || {});
  const rows = report?.rows || [];
  const columns = useMemo(() => Object.keys(rows[0] || {}).slice(0, 8), [rows]);
  const selectedReportType = reportTypes.find((type) => type.id === selectedType);
  const reportParams = selectedType === "performance" ? { period: performancePeriod, month: performanceMonth } : {};

  const loadReports = async (type = selectedType) => {
    setLoading(true);
    try {
      const [dashboardData, reportData] = await Promise.all([
        reportService.fetchDashboard(),
        reportService.fetchReport(type, type === "performance" ? { period: performancePeriod, month: performanceMonth } : {}),
      ]);
      setDashboard(dashboardData);
      setReport(reportData);
    } catch (error) {
      toast.error("Unable to load reports", {
        description: getApiErrorMessage(error),
      });
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports(selectedType);
  }, []);

  const selectType = async (type) => {
    setSelectedType(type);
    setSearchParams({ type });
    await loadReports(type);
  };

  const exportCurrentReport = async (format) => {
    setExporting(format);
    try {
      const filename = await reportService.exportReport(selectedType, format, reportParams);
      toast.success("Report exported", { description: filename });
    } catch (error) {
      toast.error("Unable to export report", {
        description: getApiErrorMessage(error),
      });
    } finally {
      setExporting("");
    }
  };

  return (
    <div className="module-shell gap-5" data-testid="reports-page">
      <PageHeader
        overline={`Insights - ${dashboard?.scope || "company"} scope`}
        title="Reports & exports"
        description={user?.role === "admin"
          ? "Operational reports built from employee, attendance, leave, lifecycle, performance, and department data."
          : "Operational reports built from employee, attendance, leave, payroll, lifecycle, performance, and department data."}
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
            <Button className="w-full sm:w-auto" variant="outline" onClick={() => loadReports()} disabled={loading} data-testid="reports-refresh">
              <RefreshCw className={loading ? "h-4 w-4 mr-1.5 animate-spin" : "h-4 w-4 mr-1.5"} />
              Refresh
            </Button>
            <Button className="w-full sm:w-auto" variant="outline" onClick={() => exportCurrentReport("csv")} disabled={!!exporting} data-testid="reports-export-csv">
              <Download className="h-4 w-4 mr-1.5" /> CSV
            </Button>
            <Button className="w-full sm:w-auto" variant="outline" onClick={() => exportCurrentReport("excel")} disabled={!!exporting} data-testid="reports-export-excel">
              <FileSpreadsheet className="h-4 w-4 mr-1.5" /> Excel
            </Button>
            <Button className="w-full sm:w-auto" onClick={() => exportCurrentReport("pdf")} disabled={!!exporting} data-testid="reports-export-pdf">
              <FileText className="h-4 w-4 mr-1.5" /> PDF
            </Button>
          </div>
        }
      />

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="overline">Analytics overview</p>
            <h3 className="mt-1 font-display text-base font-bold text-foreground">Report shortcuts</h3>
          </div>
          <p className="text-sm font-medium text-muted-foreground">Choose a metric to open its operational report.</p>
        </div>
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3 2xl:grid-cols-6">
          {(dashboard?.widgets || []).slice(0, 6).map((widget) => {
            const widgetType = widget.id === "lifecycle" ? "lifecycle" : widget.id;
            const active = widgetType === selectedType;
            const Icon = widget.id === "employees" ? Users : BarChart3;
            return (
              <button
                key={widget.id}
                type="button"
                onClick={() => selectType(widgetType)}
                className={`group h-full min-h-[112px] w-[220px] shrink-0 snap-start rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/20 sm:w-auto ${
                  active ? "border-primary/50 bg-primary/[0.035] shadow-[0_14px_34px_hsl(var(--primary)/0.12)] ring-1 ring-primary/25" : "border-border"
                }`}
                data-testid={`report-widget-${widget.id}`}
                aria-pressed={active}
              >
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 max-w-[11rem] text-xs font-extrabold uppercase leading-5 tracking-[0.12em] text-muted-foreground">
                      {widget.label}
                    </span>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-4xl font-black leading-none tracking-normal text-foreground tabular-nums">
                      {widget.value}
                    </div>
                    <div className={`mt-2 text-sm font-bold ${active ? "text-primary" : "text-muted-foreground"}`}>
                      {active ? "Current report" : "Open report"}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <AppCard className="overflow-hidden border-primary/10">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-4 2xl:grid-cols-[220px_minmax(0,1fr)] 2xl:items-center">
            <div className="min-w-0 border-b border-border/70 pb-3 2xl:border-b-0 2xl:border-r 2xl:pb-0 2xl:pr-5">
              <p className="overline">Report type</p>
              <h3 className="mt-1 truncate font-display text-lg font-bold text-foreground">{selectedReportType?.label || "Report"}</h3>
            </div>
            <div className="min-w-0">
              <Tabs value={selectedType} onValueChange={selectType} className="hidden w-full 2xl:block">
                <TabsList className="w-full justify-start bg-muted/70 p-1">
                  {reportTypes.map((type) => (
                    <TabsTrigger key={type.id} value={type.id} data-testid={`report-tab-${type.id}`}>
                      {type.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <Select value={selectedType} onValueChange={selectType}>
                <SelectTrigger className="2xl:hidden" data-testid="report-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {reportTypes.map((type) => <SelectItem key={type.id} value={type.id}>{type.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </AppCard>

      {selectedType === "performance" && (
        <AppCard>
          <CardContent className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">Performance period</label>
              <Select value={performancePeriod} onValueChange={setPerformancePeriod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly (&gt; 2 years)</SelectItem>
                  <SelectItem value="half-yearly">Half-yearly (up to 2 years)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label htmlFor="report-performance-month" className="mb-1 block text-xs font-semibold text-muted-foreground">Ending month</label>
              <input id="report-performance-month" type="month" value={performanceMonth} onChange={(event) => setPerformanceMonth(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <Button className="w-full md:w-auto" onClick={() => loadReports("performance")} disabled={loading}>Apply performance filters</Button>
          </CardContent>
        </AppCard>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(280px,0.85fr)]">
        <AppCard className="overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/20 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="truncate font-display text-lg">{report?.title || "Report"}</CardTitle>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <CalendarClock className="h-3.5 w-3.5" />
                  {report?.generatedAt ? `Generated ${new Date(report.generatedAt).toLocaleString()}` : loading ? "Loading report..." : "No report data loaded"}
                </p>
              </div>
              <div className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs font-bold text-muted-foreground">
                {chart?.data?.length || 0} chart item{chart?.data?.length === 1 ? "" : "s"}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-3 sm:p-6">
            {chart ? (
              <div className="h-[240px] min-w-0 sm:h-[300px] xl:h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.data}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" interval="preserveStartEnd" minTickGap={12} tickMargin={8} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[5, 5, 0, 0]}>
                    {chart.data.map((_, index) => <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title={loading ? "Loading chart" : "No chart data"} description="Report chart data will appear here when available." />
            )}
          </CardContent>
        </AppCard>

        <AppCard className="overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/20 px-5 py-4 sm:px-6">
            <CardTitle className="font-display text-lg">Summary</CardTitle>
            <p className="mt-1 text-xs font-medium text-muted-foreground">{summaryEntries.length} metric{summaryEntries.length === 1 ? "" : "s"} in this report</p>
          </CardHeader>
          <CardContent className="grid gap-3 p-4 sm:p-5">
            {summaryEntries.length === 0 && <EmptyState title={loading ? "Loading summary" : "No summary"} />}
            {summaryEntries.map(([key, value]) => (
              <div key={key} className="flex min-h-[64px] items-center justify-between gap-4 rounded-xl border border-border/80 bg-background px-4 py-3 shadow-sm">
                <span className="min-w-0 text-sm font-semibold leading-5 text-muted-foreground">{humanize(key)}</span>
                <span className="shrink-0 text-right font-display text-xl font-bold tabular-nums text-foreground">{formatValue(key, value)}</span>
              </div>
            ))}
          </CardContent>
        </AppCard>
      </div>

      <AppCard className="overflow-hidden">
        <CardHeader className="border-b border-border/70 bg-muted/20 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 font-display text-lg">
                <TableProperties className="h-5 w-5 text-primary" />
                Report rows
              </CardTitle>
              <p className="mt-1 text-xs font-medium text-muted-foreground">{rows.length} row{rows.length === 1 ? "" : "s"} available for export</p>
            </div>
            {rows.length > 25 && (
              <div className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs font-bold text-muted-foreground">
                Showing first 25
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!rows.length ? (
            <div className="p-5 sm:p-6">
              <EmptyState title={loading ? "Loading rows" : "No rows found"} description="Try another report type or export the current empty report." />
            </div>
          ) : (
            <>
            <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto p-3 md:hidden">
              {rows.slice(0, 25).map((row, index) => (
                <article
                  key={index}
                  className="w-[calc(100vw-4.5rem)] min-w-[250px] max-w-[340px] shrink-0 snap-start rounded-xl border border-border/80 bg-background p-4 shadow-sm"
                  data-testid={`report-mobile-row-${index}`}
                >
                  <div className="mb-3 flex items-center justify-between gap-3 border-b border-border/70 pb-3">
                    <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-primary">Record {index + 1}</span>
                    <span className="text-xs font-semibold text-muted-foreground">{selectedReportType?.label}</span>
                  </div>
                  <dl className="grid gap-2.5">
                    {columns.map((column) => (
                      <div key={column} className="grid grid-cols-[minmax(88px,0.4fr)_minmax(0,1fr)] gap-3">
                        <dt className="text-xs font-semibold text-muted-foreground">{humanize(column)}</dt>
                        <dd className="min-w-0 break-words text-right text-sm font-semibold text-foreground">{row[column] || "-"}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
            <div className="hidden md:block">
            <DataTableShell>
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    {columns.map((column) => <TableHead key={column} className="whitespace-nowrap">{humanize(column)}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 25).map((row, index) => (
                    <TableRow key={index} data-testid={`report-row-${index}`}>
                      {columns.map((column) => (
                        <TableCell key={column} className="max-w-[260px] truncate py-4 text-sm font-medium text-foreground/90">
                          {row[column] || "-"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataTableShell>
            </div>
            </>
          )}
        </CardContent>
      </AppCard>

      {chart && (
        <AppCard className="overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/20 px-5 py-4 sm:px-6">
            <CardTitle className="font-display text-lg">Distribution</CardTitle>
            <p className="mt-1 text-xs font-medium text-muted-foreground">Share of values from the current chart dataset</p>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <div className="h-[190px] min-w-0 sm:h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chart.data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={3}>
                  {chart.data.map((_, index) => <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            </div>
          </CardContent>
        </AppCard>
      )}
    </div>
  );
}
