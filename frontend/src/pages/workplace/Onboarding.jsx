import { useEffect, useMemo, useState } from "react";
import { ClipboardList, CheckCircle2, Upload, FileCheck, Clock, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppCard } from "@/components/AppCard";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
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
  const canManage = isAdminHr || user?.isManager || Number(user?.directReportsCount || 0) > 0;
  const title = titleByType[lifecycleType] || "Lifecycle";

  if (canManage) return <LifecycleManager lifecycleType={lifecycleType} title={title} isAdminHr={isAdminHr} />;
  return <EmployeeLifecycle lifecycleType={lifecycleType} title={title} />;
}

function LifecycleManager({ lifecycleType, title, isAdminHr }) {
  const [lifecycle, setLifecycle] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [assignEmployeeId, setAssignEmployeeId] = useState("");
  const [newTask, setNewTask] = useState({
    title: "",
    assigneeType: "Employee",
    required: true,
    requiresDocument: false,
    requiresApproval: false,
    dueDays: "",
  });

  const loadLifecycle = async () => {
    setLoading(true);
    try {
      const [lifecycleData, templateData, employeeData] = await Promise.all([
        lifecycleService.fetchLifecycle(lifecycleType),
        lifecycleService.fetchTemplates(lifecycleType),
        isAdminHr ? employeeService.fetchEmployees() : Promise.resolve([]),
      ]);
      setLifecycle(lifecycleData);
      setTemplates(templateData);
      setEmployees(employeeData);
      setSelectedTemplateId((current) => {
        const hasCurrent = templateData.some((template) => String(template.id) === String(current));
        return hasCurrent ? current : String(templateData[0]?.id || "");
      });
      setAssignEmployeeId((current) => {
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

  const selectedTemplate = useMemo(
    () => templates.find((template) => String(template.id) === String(selectedTemplateId)) || templates[0],
    [templates, selectedTemplateId]
  );
  const rows = lifecycle?.processes || lifecycle?.employees || [];
  const summary = lifecycle?.summary || { total: 0, inProgress: 0, completed: 0, docsPending: 0, overdue: 0 };

  const createTemplate = async () => {
    if (!newTemplateName.trim()) return;
    setBusy(true);
    try {
      await lifecycleService.createTemplate({ name: newTemplateName, type: lifecycleType });
      setNewTemplateName("");
      await loadLifecycle();
      toast.success("Template created", { description: newTemplateName });
    } catch (error) {
      toast.error("Unable to create template", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const addTask = async () => {
    if (!selectedTemplate?.id || !newTask.title.trim()) return;
    setBusy(true);
    try {
      await lifecycleService.addTemplateTask(selectedTemplate.id, {
        ...newTask,
        dueDays: newTask.dueDays || null,
      });
      setNewTask({ ...newTask, title: "", dueDays: "" });
      await loadLifecycle();
      toast.success("Task added", { description: selectedTemplate.name });
    } catch (error) {
      toast.error("Unable to add task", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const assignWorkflow = async () => {
    if (!assignEmployeeId || !selectedTemplate?.id) return;
    setBusy(true);
    try {
      await lifecycleService.assignProcess({
        employeeId: assignEmployeeId,
        templateId: selectedTemplate.id,
        type: lifecycleType,
      });
      await loadLifecycle();
      toast.success(`${title} assigned`);
    } catch (error) {
      toast.error(`Unable to assign ${title.toLowerCase()}`, { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const archiveTemplate = async () => {
    if (!selectedTemplate?.id) return;
    setBusy(true);
    try {
      await lifecycleService.updateTemplate(selectedTemplate.id, { isActive: false });
      await loadLifecycle();
      toast.success("Template archived", { description: selectedTemplate.name });
    } catch (error) {
      toast.error("Unable to archive template", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const updateLifecycleTask = async (task, input) => {
    setBusy(true);
    try {
      await lifecycleService.updateTask(task.id, input);
      await loadLifecycle();
      toast.success("Task updated", { description: task.title });
    } catch (error) {
      toast.error("Unable to update task", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid={`${lifecycleType}-admin-page`}>
      <div>
        <p className="overline">{isAdminHr ? "People" : "Team"} · Employee lifecycle</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isAdminHr ? "Configure templates, assign workflows, and track employee progress." : "Track lifecycle progress for employees in your reporting hierarchy."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active workflows" value={summary.total} hint="visible employees" icon={ClipboardList} accent="primary" testId="lifecycle-kpi-total" />
        <StatCard label="In progress" value={summary.inProgress} hint="active tasks" icon={Clock} accent="warning" testId="lifecycle-kpi-prog" />
        <StatCard label="Completed" value={summary.completed} hint="finished workflows" icon={CheckCircle2} accent="success" testId="lifecycle-kpi-done" />
        <StatCard label="Pending docs" value={summary.docsPending} hint={`${summary.overdue || 0} overdue`} icon={FileCheck} accent="accent" testId="lifecycle-kpi-docs" />
      </div>

      {isAdminHr && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Templates</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input value={newTemplateName} onChange={(event) => setNewTemplateName(event.target.value)} placeholder={`${title} template name`} />
                <Button onClick={createTemplate} disabled={busy || !newTemplateName.trim()}><Plus className="h-4 w-4 mr-1" /> Create</Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}>
                  {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
                <Button variant="outline" onClick={archiveTemplate} disabled={busy || !selectedTemplate}>Archive</Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input value={newTask.title} onChange={(event) => setNewTask({ ...newTask, title: event.target.value })} placeholder="Task title" />
                <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={newTask.assigneeType} onChange={(event) => setNewTask({ ...newTask, assigneeType: event.target.value })}>
                  {["Employee", "Manager", "Role", "Department", "HR", "Admin", "IT", "Finance"].map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <Input value={newTask.dueDays} onChange={(event) => setNewTask({ ...newTask, dueDays: event.target.value })} placeholder="Due days from start" type="number" min="0" />
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <label className="flex items-center gap-1"><Checkbox checked={newTask.required} onCheckedChange={(value) => setNewTask({ ...newTask, required: Boolean(value) })} /> Mandatory</label>
                  <label className="flex items-center gap-1"><Checkbox checked={newTask.requiresDocument} onCheckedChange={(value) => setNewTask({ ...newTask, requiresDocument: Boolean(value) })} /> Document</label>
                  <label className="flex items-center gap-1"><Checkbox checked={newTask.requiresApproval} onCheckedChange={(value) => setNewTask({ ...newTask, requiresApproval: Boolean(value) })} /> Approval</label>
                </div>
              </div>
              <Button variant="outline" onClick={addTask} disabled={busy || !selectedTemplate || !newTask.title.trim()}>Add task to template</Button>
              <div className="space-y-2">
                {(selectedTemplate?.tasks || []).map((task) => (
                  <div key={task.id} className="flex items-center justify-between border border-border rounded-md p-2 text-sm">
                    <span>{task.title}</span>
                    <span className="text-xs text-muted-foreground">{task.assigneeType}{task.required ? " · Mandatory" : " · Optional"}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </AppCard>

          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Assign workflow</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={assignEmployeeId} onChange={(event) => setAssignEmployeeId(event.target.value)}>
                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.designation}</option>)}
              </select>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}>
                {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </select>
              <Button onClick={assignWorkflow} disabled={busy || !assignEmployeeId || !selectedTemplate}>Assign {title.toLowerCase()}</Button>
            </CardContent>
          </AppCard>
        </div>
      )}

      <LifecycleTable rows={rows} loading={loading} onTaskUpdate={updateLifecycleTask} busy={busy} />
    </div>
  );
}

function EmployeeLifecycle({ lifecycleType, title }) {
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
    if (task.requiresDocument && !task.documentName && !task.completed) {
      toast.error("Document required", { description: "Upload the required document before submitting this task." });
      return;
    }

    setSavingId(task.id);
    try {
      await lifecycleService.updateTask(task.id, { completed: !task.completed });
      await loadLifecycle();
      toast.success(!task.completed ? "Task submitted" : "Task reopened", { description: task.title });
    } catch (error) {
      toast.error("Unable to update task", {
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
        <p className="text-sm text-muted-foreground mt-1">Complete assigned lifecycle tasks and submit required documents.</p>
      </div>

      <AppCard>
        <CardContent className="p-6">
          <div className="flex items-end justify-between mb-3">
            <div>
              <div className="overline">Your progress</div>
              <div className="kpi-number mt-1">{progress?.percent || 0}% complete</div>
            </div>
            <div className="text-sm text-muted-foreground">{progress?.completed || 0} of {progress?.total || 0} tasks done</div>
          </div>
          <Progress value={progress?.percent || 0} className="h-2.5" />
        </CardContent>
      </AppCard>

      <AppCard>
        <CardHeader><CardTitle className="font-display text-base">{title} checklist</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {!tasks.length && <div className="text-center text-sm text-muted-foreground py-8">{loading ? `Loading ${title.toLowerCase()}...` : "No lifecycle tasks assigned yet."}</div>}
          {tasks.map((task) => {
            const employeeOwned = task.assigneeType === "Employee";
            return (
              <label key={task.id} className="flex items-center gap-4 py-3 cursor-pointer" data-testid={`lifecycle-task-${task.id}`}>
                <Checkbox checked={task.completed} disabled={savingId === task.id || !employeeOwned} onCheckedChange={() => toggle(task)} />
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${task.completed ? "line-through text-muted-foreground" : ""}`}>{task.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Owner: {task.assigneeType}{task.required ? " · Mandatory" : " · Optional"}{task.requiresApproval ? " · Approval" : ""}{task.dueDate ? ` · Due ${formatDate(task.dueDate)}` : ""}
                  </div>
                </div>
                {employeeOwned && task.requiresDocument && !task.completed && (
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
            );
          })}
        </CardContent>
      </AppCard>
    </div>
  );
}

function getLifecycleActions(row) {
  return (row.tasks || []).filter((task) => {
    if (task.requiresApproval && task.status === "In Review") return true;
    if (task.assigneeType === "Manager" && !task.completed && task.status !== "In Review") return true;
    return false;
  });
}

function LifecycleTable({ rows, loading, onTaskUpdate, busy }) {
  const showActions = Boolean(onTaskUpdate);

  return (
    <AppCard>
      <CardHeader><CardTitle className="font-display text-base">Employee workflows</CardTitle></CardHeader>
      <CardContent>
        <Table className="data-table">
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Start date</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Docs</TableHead>
              <TableHead>Status</TableHead>
              {showActions && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={showActions ? 7 : 6} className="text-center text-sm text-muted-foreground py-8">
                  {loading ? "Loading lifecycle workflows..." : "No lifecycle workflows found."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => {
              const actions = getLifecycleActions(row);
              return (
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
                  <TableCell className="text-sm">{row.templateName || "Default"}</TableCell>
                  <TableCell className="text-sm">{formatDate(row.startDate)}</TableCell>
                  <TableCell>
                    <div className="w-40">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground">{row.completed} / {row.total} tasks</span>
                        <span className="font-medium">{row.percent}%</span>
                      </div>
                      <Progress value={row.percent} className="h-1.5" />
                    </div>
                  </TableCell>
                  <TableCell>
                    {row.docsVerified
                      ? <span className="inline-flex items-center gap-1 text-success text-xs"><FileCheck className="h-3.5 w-3.5" /> Verified</span>
                      : <span className="inline-flex items-center gap-1 text-warning text-xs"><Clock className="h-3.5 w-3.5" /> Pending</span>}
                  </TableCell>
                  <TableCell><StatusBadge status={row.status === "Almost Done" ? "On Track" : row.status === "In Progress" ? "Pending" : row.status === "Completed" ? "Completed" : "Pending"} /></TableCell>
                  {showActions && (
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {!actions.length && <span className="text-xs text-muted-foreground">No action</span>}
                        {actions.slice(0, 3).map((task) => (
                          task.requiresApproval && task.status === "In Review" ? (
                            <Button key={task.id} size="sm" variant="outline" disabled={busy} onClick={() => onTaskUpdate(task, { approve: true })}>
                              Approve
                            </Button>
                          ) : (
                            <Button key={task.id} size="sm" variant="outline" disabled={busy} onClick={() => onTaskUpdate(task, { completed: true })}>
                              Complete
                            </Button>
                          )
                        ))}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </AppCard>
  );
}
