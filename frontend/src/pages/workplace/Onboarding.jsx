import { useEffect, useState } from "react";
import { ClipboardList, CheckCircle2, Upload, FileCheck, Clock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppCard } from "@/components/AppCard";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";

import { onboardingService } from "@/services/onboardingService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { initials, formatDate } from "@/utils/format";

export default function Onboarding() {
  const user = useAuthStore((s) => s.user);
  const isAdminHr = user?.role === "admin" || user?.role === "hr";
  const canManage = isAdminHr || user?.isManager || Number(user?.directReportsCount || 0) > 0;

  if (canManage) return <AdminOnboarding isAdminHr={isAdminHr} />;
  return <EmployeeOnboarding />;
}

function AdminOnboarding({ isAdminHr }) {
  const [onboarding, setOnboarding] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOnboarding = async () => {
    setLoading(true);
    try {
      setOnboarding(await onboardingService.fetchOnboarding());
    } catch (error) {
      toast.error("Unable to load onboarding", {
        description: getApiErrorMessage(error, "Please try again."),
      });
      setOnboarding(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOnboarding();
  }, []);

  const rows = onboarding?.employees || [];
  const summary = onboarding?.summary || { total: 0, inProgress: 0, completed: 0, docsPending: 0 };

  return (
    <div className="space-y-6" data-testid="onboarding-admin-page">
      <div>
        <p className="overline">{isAdminHr ? "People" : "Team"} · Joining process</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Onboarding</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isAdminHr ? "Track new hires through every step of joining Futurrizon." : "Track onboarding progress for employees in your reporting hierarchy."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active hires" value={summary.total} hint="visible employees" icon={ClipboardList} accent="primary" testId="onb-kpi-total" />
        <StatCard label="In progress" value={summary.inProgress} hint="actively onboarding" icon={Clock} accent="warning" testId="onb-kpi-prog" />
        <StatCard label="Completed" value={summary.completed} hint="ready to start" icon={CheckCircle2} accent="success" testId="onb-kpi-done" />
        <StatCard label="Pending verification" value={summary.docsPending} hint="docs to review" icon={FileCheck} accent="accent" testId="onb-kpi-docs" />
      </div>

      <AppCard>
        <CardHeader><CardTitle className="font-display text-base">New hires</CardTitle></CardHeader>
        <CardContent>
          <Table className="data-table">
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Start date</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Docs</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                    {loading ? "Loading onboarding..." : "No onboarding records found."}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((row) => (
                <TableRow key={row.employeeId} data-testid={`onb-row-${row.employeeId}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9"><AvatarFallback>{initials(row.name)}</AvatarFallback></Avatar>
                      <div>
                        <div className="font-medium text-sm">{row.name}</div>
                        <div className="text-xs text-muted-foreground">{row.title}</div>
                      </div>
                    </div>
                  </TableCell>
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
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => toast.success("Onboarding reviewed", { description: row.name })}>Review</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </AppCard>
    </div>
  );
}

function EmployeeOnboarding() {
  const [onboarding, setOnboarding] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const loadOnboarding = async () => {
    setLoading(true);
    try {
      setOnboarding(await onboardingService.fetchOnboarding());
    } catch (error) {
      toast.error("Unable to load onboarding", {
        description: getApiErrorMessage(error, "Please try again."),
      });
      setOnboarding(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOnboarding();
  }, []);

  const toggle = async (task) => {
    setSavingId(task.itemId);
    try {
      await onboardingService.updateTask(task.itemId, !task.completed);
      await loadOnboarding();
      toast.success(!task.completed ? "Task completed" : "Task reopened", { description: task.label });
    } catch (error) {
      toast.error("Unable to update task", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setSavingId(null);
    }
  };

  const progress = onboarding?.me;
  const tasks = progress?.tasks || [];

  return (
    <div className="space-y-6" data-testid="onboarding-employee-page">
      <div>
        <p className="overline">My onboarding</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Welcome to Futurrizon</h2>
        <p className="text-sm text-muted-foreground mt-1">Complete the checklist below to get fully set up.</p>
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
        <CardHeader><CardTitle className="font-display text-base">Onboarding checklist</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {!tasks.length && (
            <div className="text-center text-sm text-muted-foreground py-8">
              {loading ? "Loading onboarding..." : "No onboarding tasks assigned yet."}
            </div>
          )}
          {tasks.map((task) => {
            const done = task.completed;
            const isEmployeeOwned = task.owner === "Employee";
            return (
              <label key={task.itemId} className="flex items-center gap-4 py-3 cursor-pointer" data-testid={`onb-task-${task.id}`}>
                <Checkbox checked={done} disabled={savingId === task.itemId || !isEmployeeOwned} onCheckedChange={() => toggle(task)} />
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${done ? "line-through text-muted-foreground" : ""}`}>{task.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Owner: {task.owner}{task.required ? " · Required" : " · Optional"}</div>
                </div>
                {isEmployeeOwned && !done && (
                  <Button variant="outline" size="sm" disabled={savingId === task.itemId} onClick={(event) => { event.preventDefault(); toggle(task); }}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                  </Button>
                )}
                {done && <CheckCircle2 className="h-5 w-5 text-success" />}
              </label>
            );
          })}
        </CardContent>
      </AppCard>
    </div>
  );
}
