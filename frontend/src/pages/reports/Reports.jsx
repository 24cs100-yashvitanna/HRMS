import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, Download, FileSpreadsheet, FileText, RefreshCw, Users } from "lucide-react";
import { toast } from "sonner";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

import { AppCard } from "@/components/AppCard";
import { DataTableShell } from "@/components/data/DataTableShell";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getApiErrorMessage } from "@/services/apiResponse";
import { reportService, REPORT_TYPES } from "@/services/reportService";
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
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get("type") || "employees";
  const [selectedType, setSelectedType] = useState(initialType);
  const [dashboard, setDashboard] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState("");

  const chart = firstChart(report?.charts);
  const summaryEntries = Object.entries(report?.summary || {});
  const rows = report?.rows || [];
  const columns = useMemo(() => Object.keys(rows[0] || {}).slice(0, 8), [rows]);

  const loadReports = async (type = selectedType) => {
    setLoading(true);
    try {
      const [dashboardData, reportData] = await Promise.all([
        reportService.fetchDashboard(),
        reportService.fetchReport(type),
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
      const filename = await reportService.exportReport(selectedType, format);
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
    <div className="space-y-6" data-testid="reports-page">
      <PageHeader
        overline={`Insights - ${dashboard?.scope || "company"} scope`}
        title="Reports & exports"
        description="Operational reports built from employee, attendance, leave, payroll, lifecycle, performance, and department data."
        actions={
          <div className="flex w-full sm:w-auto flex-wrap gap-2">
            <Button variant="outline" onClick={() => loadReports()} disabled={loading} data-testid="reports-refresh">
              <RefreshCw className={loading ? "h-4 w-4 mr-1.5 animate-spin" : "h-4 w-4 mr-1.5"} />
              Refresh
            </Button>
            <Button variant="outline" onClick={() => exportCurrentReport("csv")} disabled={!!exporting} data-testid="reports-export-csv">
              <Download className="h-4 w-4 mr-1.5" /> CSV
            </Button>
            <Button variant="outline" onClick={() => exportCurrentReport("excel")} disabled={!!exporting} data-testid="reports-export-excel">
              <FileSpreadsheet className="h-4 w-4 mr-1.5" /> Excel
            </Button>
            <Button onClick={() => exportCurrentReport("pdf")} disabled={!!exporting} data-testid="reports-export-pdf">
              <FileText className="h-4 w-4 mr-1.5" /> PDF
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        {(dashboard?.widgets || []).slice(0, 6).map((widget) => (
          <button
            key={widget.id}
            type="button"
            onClick={() => selectType(widget.id === "lifecycle" ? "lifecycle" : widget.id)}
            className="text-left"
            data-testid={`report-widget-${widget.id}`}
          >
            <StatCard
              label={widget.label}
              value={widget.value}
              hint="Open report"
              icon={widget.id === "employees" ? Users : BarChart3}
              accent={widget.id === selectedType ? "accent" : "primary"}
            />
          </button>
        ))}
      </div>

      <AppCard>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Tabs value={selectedType} onValueChange={selectType} className="w-full">
              <TabsList className="h-auto flex flex-wrap justify-start">
                {REPORT_TYPES.map((type) => (
                  <TabsTrigger key={type.id} value={type.id} data-testid={`report-tab-${type.id}`}>
                    {type.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Select value={selectedType} onValueChange={selectType}>
              <SelectTrigger className="lg:hidden" data-testid="report-type-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_TYPES.map((type) => <SelectItem key={type.id} value={type.id}>{type.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </AppCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <AppCard className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display text-base">{report?.title || "Report"}</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {report?.generatedAt ? `Generated ${new Date(report.generatedAt).toLocaleString()}` : loading ? "Loading report..." : "No report data loaded"}
            </p>
          </CardHeader>
          <CardContent>
            {chart ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chart.data}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[5, 5, 0, 0]}>
                    {chart.data.map((_, index) => <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title={loading ? "Loading chart" : "No chart data"} description="Report chart data will appear here when available." />
            )}
          </CardContent>
        </AppCard>

        <AppCard>
          <CardHeader>
            <CardTitle className="font-display text-base">Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {summaryEntries.length === 0 && <EmptyState title={loading ? "Loading summary" : "No summary"} />}
            {summaryEntries.map(([key, value]) => (
              <div key={key} className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/30 px-3 py-2">
                <span className="text-sm text-muted-foreground">{humanize(key)}</span>
                <span className="font-display text-lg font-semibold">{formatValue(key, value)}</span>
              </div>
            ))}
          </CardContent>
        </AppCard>
      </div>

      <AppCard>
        <CardHeader>
          <CardTitle className="font-display text-base">Report rows</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">{rows.length} row{rows.length === 1 ? "" : "s"} available for export</p>
        </CardHeader>
        <CardContent>
          {!rows.length ? (
            <EmptyState title={loading ? "Loading rows" : "No rows found"} description="Try another report type or export the current empty report." />
          ) : (
            <DataTableShell>
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    {columns.map((column) => <TableHead key={column}>{column}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 25).map((row, index) => (
                    <TableRow key={index} data-testid={`report-row-${index}`}>
                      {columns.map((column) => (
                        <TableCell key={column} className="text-sm">
                          {row[column] || "-"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataTableShell>
          )}
        </CardContent>
      </AppCard>

      {chart && (
        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={chart.data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={3}>
                  {chart.data.map((_, index) => <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </AppCard>
      )}
    </div>
  );
}
