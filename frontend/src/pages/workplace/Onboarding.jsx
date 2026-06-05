import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, Clock, FileCheck, Plus, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppCard } from "@/components/AppCard";
import { Progress } from "@/components/ui/progress";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";

import { employeeService } from "@/services/employeeService";
import { lifecycleService } from "@/services/lifecycleService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { initials, formatDate } from "@/utils/format";

const titleByType = {
  onboarding: "Onboarding",
  offboarding: "Offboarding",
};

export default function Onboarding({ lifecycleType = "onboarding" }) {
  const user = useAuthStore((s) => s.user);
  const isAdminHr = user?.role === "admin" || user?.role === "hr";
  const canMonitor = isAdminHr || user?.isManager || Number(user?.directReportsCount || 0) > 0;
  const title = titleByType[lifecycleType] || "Lifecycle";

  if (canMonitor) return <LifecycleMonitor lifecycleType={lifecycleType} title={title} isAdminHr={isAdminHr} />;
  return <EmployeeChecklist lifecycleType={lifecycleType} title={title} />;
}

function LifecycleMonitor({ lifecycleType, title, isAdminHr }) {
  const [lifecycle, setLifecycle] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadLifecycle = async () => {
    setLoading(true);
    try {
      const [lifecycleData, employeeData] = await Promise.all([
        lifecycleService.fetchLifecycle(lifecycleType),
        isAdminHr ? employeeService.fetchEmployees() : Promise.resolve([]),
      ]);
      setLifecycle(lifecycleData);
      setEmployees(employeeData);
      setSelectedEmployeeId((current) => {
        const hasCurrent = employeeData.some((employee) => String(employee.id) === String(current));
        return hasCurrent ? current : String(employeeData[0]?.id || "");
      });
    } catch (error) {
      toast.error(`Unable to load ${title.toLowerCase()}`, {
        description: getApiErrorMessage(error, "Please try again."),
      });
      setLifecycle(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLifecycle();
  }, [lifecycleType]);

  const rows = lifecycle?.processes || lifecycle?.employees || [];
  const summary = lifecycle?.summary || { total: 0, inProgress: 0, completed: 0, docsPending: 0, overdue: 0 };
  const activeEmployeeIds = useMemo(() => new Set(rows.map((row) => String(row.employeeId))), [rows]);
  const startableEmployees = employees.filter((employee) => !activeEmployeeIds.has(String(employee.id)));

  const startChecklist = async () => {
    if (!selectedEmployeeId) return;
    setBusy(true);
    try {
      await lifecycleService.assignProcess({
        employeeId: selectedEmployeeId,
        type: lifecycleType,
      });
      await loadLifecycle();
      toast.success(`${title} checklist started`);
    } catch (error) {
      toast.error(`Unable to start ${title.toLowerCase()}`, {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid={`${lifecycleType}-admin-page`}>
      <div>
        <p className="overline">{isAdminHr ? "People" : "Team"} · Checklist progress</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isAdminHr ? `Start and monitor employee ${title.toLowerCase()} checklists.` : `Monitor ${title.toLowerCase()} progress for employees in your reporting hierarchy.`}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active checklists" value={summary.total} hint="visible employees" icon={ClipboardList} accent="primary" testId="lifecycle-kpi-total" />
        <StatCard label="In progress" value={summary.inProgress} hint="open checklists" icon={Clock} accent="warning" testId="lifecycle-kpi-prog" />
        <StatCard label="Completed" value={summary.completed} hint="finished checklists" icon={CheckCircle2} accent="success" testId="lifecycle-kpi-done" />
        <StatCard label="Documents" value={summary.docsPending} hint="items with pending uploads" icon={FileCheck} accent="accent" testId="lifecycle-kpi-docs" />
      </div>

      {isAdminHr && (
        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Start {title.toLowerCase()} checklist</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={selectedEmployeeId}
              onChange={(event) => setSelectedEmployeeId(event.target.value)}
            >
              {startableEmployees.length
                ? startableEmployees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.designation}</option>)
                : <option value="">All employees already have an active checklist</option>}
            </select>
            <Button onClick={startChecklist} disabled={busy || !selectedEmployeeId || !startableEmployees.length}>
              <Plus className="h-4 w-4 mr-1.5" /> Start checklist
            </Button>
          </CardContent>
        </AppCard>
      )}

      <LifecycleTable rows={rows} loading={loading} />
    </div>
  );
}

function EmployeeChecklist({ lifecycleType, title }) {
  const [lifecycle, setLifecycle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const loadLifecycle = async () => {
    setLoading(true);
    try {
      setLifecycle(await lifecycleService.fetchLifecycle(lifecycleType));
    } catch (error) {
      toast.error(`Unable to load ${title.toLowerCase()}`, {
        description: getApiErrorMessage(error, "Please try again."),
      });
      setLifecycle(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLifecycle();
  }, [lifecycleType]);

  const toggle = async (task) => {
    setSavingId(task.id);
    try {
      await lifecycleService.updateTask(task.id, { completed: !task.completed });
      await loadLifecycle();
      toast.success(!task.completed ? "Checklist item completed" : "Checklist item reopened", { description: task.title });
    } catch (error) {
      toast.error("Unable to update checklist item", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setSavingId(null);
    }
  };

  const uploadTaskDocument = async (task, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setSavingId(task.id);
    try {
      const data = new FormData();
      data.append("file", file);
      await lifecycleService.uploadTaskDocument(task.id, data);
      await loadLifecycle();
      toast.success("Document uploaded", { description: file.name });
    } catch (error) {
      toast.error("Unable to upload document", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setSavingId(null);
    }
  };

  const downloadTaskDocument = async (task) => {
    try {
      const blob = await lifecycleService.downloadTaskDocument(task.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = task.documentName || `${task.title}.pdf`;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error("Unable to download document", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    }
  };

  const progress = lifecycle?.me;
  const tasks = progress?.tasks || [];

  return (
    <div className="space-y-6" data-testid={`${lifecycleType}-employee-page`}>
      <div>
        <p className="overline">My {title.toLowerCase()}</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">Complete your assigned checklist items and upload documents when needed.</p>
      </div>

      <AppCard>
        <CardContent className="p-6">
          <div className="flex items-end justify-between mb-3">
            <div>
              <div className="overline">Your progress</div>
              <div className="kpi-number mt-1">{progress?.percent || 0}% complete</div>
            </div>
            <div className="text-sm text-muted-foreground">{progress?.completed || 0} of {progress?.total || 0} items done</div>
          </div>
          <Progress value={progress?.percent || 0} className="h-2.5" />
        </CardContent>
      </AppCard>

      <AppCard>
        <CardHeader><CardTitle className="font-display text-base">{title} checklist</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {!tasks.length && <div className="text-center text-sm text-muted-foreground py-8">{loading ? `Loading ${title.toLowerCase()}...` : "No checklist assigned yet."}</div>}
          {tasks.map((task) => (
            <label key={task.id} className="flex items-center gap-4 py-3 cursor-pointer" data-testid={`lifecycle-task-${task.id}`}>
              <Checkbox checked={task.completed} disabled={savingId === task.id} onCheckedChange={() => toggle(task)} />
              <div className="flex-1 min-w-0">
                <div className={`text-sm font-medium ${task.completed ? "line-through text-muted-foreground" : ""}`}>{task.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {task.required ? "Required" : "Optional"}{task.requiresDocument ? " · Document upload available" : ""}{task.dueDate ? ` · Due ${formatDate(task.dueDate)}` : ""}
                </div>
              </div>
              {task.requiresDocument && (
                <Button variant="outline" size="sm" asChild disabled={savingId === task.id}>
                  <label onClick={(event) => event.stopPropagation()} className="cursor-pointer">
                    <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                    <input type="file" className="hidden" onChange={(event) => uploadTaskDocument(task, event)} />
                  </label>
                </Button>
              )}
              {task.documentName && (
                <Button variant="ghost" size="sm" onClick={(event) => { event.preventDefault(); downloadTaskDocument(task); }}>
                  {task.documentName}
                </Button>
              )}
              {task.completed && <CheckCircle2 className="h-5 w-5 text-success" />}
            </label>
          ))}
        </CardContent>
      </AppCard>
    </div>
  );
}

function LifecycleTable({ rows, loading }) {
  return (
    <AppCard>
      <CardHeader><CardTitle className="font-display text-base">Employee checklists</CardTitle></CardHeader>
      <CardContent>
        <Table className="data-table">
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Checklist</TableHead>
              <TableHead>Start date</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Documents</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                  {loading ? "Loading checklists..." : "No active checklists found."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.processId || row.employeeId} data-testid={`lifecycle-row-${row.processId || row.employeeId}`}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9"><AvatarFallback>{initials(row.name)}</AvatarFallback></Avatar>
                    <div>
                      <div className="font-medium text-sm">{row.name}</div>
                      <div className="text-xs text-muted-foreground">{row.title}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{row.templateName || "Default checklist"}</TableCell>
                <TableCell className="text-sm">{formatDate(row.startDate)}</TableCell>
                <TableCell>
                  <div className="w-40">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">{row.completed} / {row.total} items</span>
                      <span className="font-medium">{row.percent}%</span>
                    </div>
                    <Progress value={row.percent} className="h-1.5" />
                  </div>
                </TableCell>
                <TableCell>
                  {row.docsVerified
                    ? <span className="inline-flex items-center gap-1 text-success text-xs"><FileCheck className="h-3.5 w-3.5" /> Complete</span>
                    : <span className="inline-flex items-center gap-1 text-warning text-xs"><Clock className="h-3.5 w-3.5" /> Pending</span>}
                </TableCell>
                <TableCell><StatusBadge status={row.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </AppCard>
  );
}
