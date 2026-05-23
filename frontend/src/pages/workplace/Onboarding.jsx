import { useState } from "react";
import { ClipboardList, CheckCircle2, Upload, FileCheck, Clock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";

import { ONBOARDING_TASKS, ONBOARDING_PROGRESS } from "@/mock-data";
import { useAuthStore } from "@/store/authStore";
import { initials, formatDate } from "@/utils/format";

export default function Onboarding() {
  const user = useAuthStore((s) => s.user);
  const isAdminHr = user?.role === "admin" || user?.role === "hr";

  if (isAdminHr) return <AdminOnboarding />;
  return <EmployeeOnboarding />;
}

function AdminOnboarding() {
  const total = ONBOARDING_PROGRESS.length;
  const inProgress = ONBOARDING_PROGRESS.filter(p => p.status === "In Progress" || p.status === "Almost Done").length;
  const completed = ONBOARDING_PROGRESS.filter(p => p.status === "Completed").length;
  const docsPending = ONBOARDING_PROGRESS.filter(p => !p.docsVerified).length;

  return (
    <div className="space-y-6" data-testid="onboarding-admin-page">
      <div>
        <p className="overline">People · Joining process</p>
        <h2 className="font-display text-3xl font-semibold tracking-tight mt-1">Onboarding</h2>
        <p className="text-sm text-muted-foreground mt-1">Track new hires through every step of joining Futurrizon.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active hires" value={total} hint="this cycle" icon={ClipboardList} accent="primary" testId="onb-kpi-total" />
        <StatCard label="In progress" value={inProgress} hint="actively onboarding" icon={Clock} accent="warning" testId="onb-kpi-prog" />
        <StatCard label="Completed" value={completed} hint="ready to start" icon={CheckCircle2} accent="success" testId="onb-kpi-done" />
        <StatCard label="Pending verification" value={docsPending} hint="docs to review" icon={FileCheck} accent="accent" testId="onb-kpi-docs" />
      </div>

      <Card className="border-border rounded-xl shadow-none">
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
              {ONBOARDING_PROGRESS.map(p => (
                <TableRow key={p.employeeId} data-testid={`onb-row-${p.employeeId}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9"><AvatarFallback>{initials(p.name)}</AvatarFallback></Avatar>
                      <div>
                        <div className="font-medium text-sm">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.title}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(p.startDate)}</TableCell>
                  <TableCell>
                    <div className="w-40">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground">{p.completed} / {p.total} tasks</span>
                        <span className="font-medium">{Math.round((p.completed / p.total) * 100)}%</span>
                      </div>
                      <Progress value={(p.completed / p.total) * 100} className="h-1.5" />
                    </div>
                  </TableCell>
                  <TableCell>
                    {p.docsVerified
                      ? <span className="inline-flex items-center gap-1 text-success text-xs"><FileCheck className="h-3.5 w-3.5" /> Verified</span>
                      : <span className="inline-flex items-center gap-1 text-warning text-xs"><Clock className="h-3.5 w-3.5" /> Pending</span>}
                  </TableCell>
                  <TableCell><StatusBadge status={p.status === "Almost Done" ? "On Track" : p.status === "In Progress" ? "Pending" : p.status === "Completed" ? "Completed" : "Pending"} /></TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => toast.success("Reviewing onboarding", { description: p.name })}>Review</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function EmployeeOnboarding() {
  const [completed, setCompleted] = useState(["T1", "T2", "T3"]);

  const toggle = (id) => {
    setCompleted(c => c.includes(id) ? c.filter(x => x !== id) : [...c, id]);
  };

  const pct = Math.round((completed.length / ONBOARDING_TASKS.length) * 100);

  return (
    <div className="space-y-6" data-testid="onboarding-employee-page">
      <div>
        <p className="overline">My onboarding</p>
        <h2 className="font-display text-3xl font-semibold tracking-tight mt-1">Welcome to Futurrizon 👋</h2>
        <p className="text-sm text-muted-foreground mt-1">Complete the checklist below to get fully set up.</p>
      </div>

      <Card className="border-border rounded-xl shadow-none">
        <CardContent className="p-6">
          <div className="flex items-end justify-between mb-3">
            <div>
              <div className="overline">Your progress</div>
              <div className="kpi-number mt-1">{pct}% complete</div>
            </div>
            <div className="text-sm text-muted-foreground">{completed.length} of {ONBOARDING_TASKS.length} tasks done</div>
          </div>
          <Progress value={pct} className="h-2.5" />
        </CardContent>
      </Card>

      <Card className="border-border rounded-xl shadow-none">
        <CardHeader><CardTitle className="font-display text-base">Onboarding checklist</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {ONBOARDING_TASKS.map(t => {
            const done = completed.includes(t.id);
            return (
              <label key={t.id} className="flex items-center gap-4 py-3 cursor-pointer" data-testid={`onb-task-${t.id}`}>
                <Checkbox checked={done} onCheckedChange={() => toggle(t.id)} />
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${done ? "line-through text-muted-foreground" : ""}`}>{t.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Owner: {t.owner}{t.required ? " · Required" : " · Optional"}</div>
                </div>
                {t.owner === "Employee" && !done && (
                  <Button variant="outline" size="sm" onClick={(e) => { e.preventDefault(); toast.success("Document uploaded", { description: t.label }); }}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                  </Button>
                )}
                {done && <CheckCircle2 className="h-5 w-5 text-success" />}
              </label>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
