import { useState, useMemo, useEffect } from "react";
import { CalendarPlus, Search, Check, X, Filter, Calendar } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";

import { leaveService } from "@/services/leaveService";
import { initials, formatDate } from "@/utils/format";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { scopeEmployeesToHierarchy, getDirectReports } from "@/utils/hierarchy";
import { useLeaveWorkflowStore } from "@/store/leaveWorkflowStore";
import { resolveActorFromUser, getApprovalStageLabel, getPendingApproverName } from "@/utils/leaveWorkflow";
import {
  BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";

const LEAVE_BALANCES = leaveService.getLeaveBalances();
const LEAVE_TYPES = leaveService.getLeaveTypes();
const LEAVE_TREND = leaveService.getLeaveTrend();

const schema = z.object({
  type: z.string().min(1),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  reason: z.string().min(5),
});

export default function Leave() {
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const requests = useLeaveWorkflowStore((s) => s.requests);
  const hydrateFromHierarchy = useLeaveWorkflowStore((s) => s.hydrateFromHierarchy);
  const submitLeaveRequest = useLeaveWorkflowStore((s) => s.submitLeaveRequest);
  const approveLeaveRequest = useLeaveWorkflowStore((s) => s.approveLeaveRequest);
  const rejectLeaveRequest = useLeaveWorkflowStore((s) => s.rejectLeaveRequest);
  const isEmployee = user?.role === "employee";
  const actor = useMemo(() => resolveActorFromUser(user, employees), [user, employees]);
  const actorId = actor?.id || null;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { type: "annual" },
  });

  const hierarchyScope = scopeEmployeesToHierarchy(employees, user);
  const hierarchyIds = hierarchyScope.map((employee) => employee.id);
  const pendingApprovals = useMemo(() => requests.filter((request) => request.status === "Pending" && request.pendingApproverId === actorId), [requests, actorId]);
  const teamVisible = user?.role === "admin" || user?.role === "hr" || getDirectReports(employees, user).length > 0 || pendingApprovals.length > 0;

  useEffect(() => {
    if (employees.length) hydrateFromHierarchy(employees);
  }, [employees, hydrateFromHierarchy]);

  // Employees only see their own requests; reporting managers and HR see their hierarchy scope.
  const baseRequests = isEmployee && !teamVisible
    ? requests.filter(r => r.employeeId === user?.employeeId)
    : requests.filter(r => hierarchyIds.includes(r.employeeId) || r.employeeId === actorId);

  const filtered = useMemo(() => baseRequests.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search && !`${r.employeeName} ${r.type}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [search, statusFilter, baseRequests]);

  const pending = pendingApprovals;

  const onSubmit = (data) => {
    if (!actor) {
      toast.error("Your employee profile is missing from the hierarchy.");
      return;
    }

    const created = submitLeaveRequest({
      employee: actor,
      type: data.type,
      startDate: data.startDate,
      endDate: data.endDate,
      reason: data.reason,
      employees,
    });

    const pendingName = created?.pendingApproverId ? getPendingApproverName(created, employees) : "Auto approved";
    toast.success("Leave request submitted", { description: `${data.startDate} → ${data.endDate} · Pending: ${pendingName}` });
    reset();
    setOpen(false);
  };

  return (
    <div className="space-y-6" data-testid="leave-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">{isEmployee ? "My time off" : "People · Time off"}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">{isEmployee ? "My leave" : "Leave management"}</h2>
          <p className="text-sm text-muted-foreground mt-1">{isEmployee ? "View balance, apply leave, and track your requests." : "Submit, track, and approve time off requests."}</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-leave-btn"><CalendarPlus className="h-4 w-4 mr-1.5" /> Request leave</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-display">Request time off</DialogTitle>
              <DialogDescription>Submit a leave request for manager approval.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Leave type</label>
                <Select value={watch("type")} onValueChange={(v) => setValue("type", v, { shouldValidate: true })}>
                  <SelectTrigger data-testid="leave-type-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEAVE_TYPES.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Start date</label>
                  <Input type="date" {...register("startDate")} data-testid="leave-start" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">End date</label>
                  <Input type="date" {...register("endDate")} data-testid="leave-end" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reason</label>
                <Textarea rows={3} placeholder="Brief context for your manager…" {...register("reason")} data-testid="leave-reason" />
                {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" data-testid="leave-submit-btn">Submit request</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Balance cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {LEAVE_BALANCES.map(b => {
          const used = b.used;
          const total = b.total || 1;
          const pct = Math.min(100, (used / total) * 100);
          return (
            <div key={b.id} className="bg-card border border-border rounded-xl p-4" data-testid={`balance-${b.id}`}>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />
                <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{b.name}</div>
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="kpi-number">{b.total - used}</span>
                <span className="text-sm text-muted-foreground">/ {b.total} days</span>
              </div>
              <Progress value={pct} className="h-1.5 mt-3" />
              <div className="text-[11px] text-muted-foreground mt-2">{used} used · {b.pending} pending</div>
            </div>
          );
        })}
      </div>

      <Tabs defaultValue="requests">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="requests" data-testid="leave-tab-req">{isEmployee ? "My requests" : "Requests"}</TabsTrigger>
          {teamVisible && <TabsTrigger value="approvals" data-testid="leave-tab-apv">Approvals <span className="ml-1.5 text-xs bg-accent/15 text-accent rounded-full px-1.5">{pending.length}</span></TabsTrigger>}
          <TabsTrigger value="calendar" data-testid="leave-tab-cal">Team calendar</TabsTrigger>
          {!isEmployee && <TabsTrigger value="analytics" data-testid="leave-tab-ana">Analytics</TabsTrigger>}
        </TabsList>

        <TabsContent value="requests" className="mt-5 space-y-4">
          <div className="bg-card border border-border rounded-xl p-3 flex flex-wrap gap-3 items-center">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="pl-9" data-testid="leave-search" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Workflow</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(r => (
                    <TableRow key={r.id} data-testid={`leave-row-${r.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                          <div>
                            <div className="font-medium text-sm">{r.employeeName}</div>
                            <div className="text-xs text-muted-foreground">{r.department}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><span className="text-sm flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: r.typeColor }} />{r.type}</span></TableCell>
                      <TableCell className="text-sm whitespace-nowrap">{formatDate(r.startDate)} → {formatDate(r.endDate)}</TableCell>
                      <TableCell className="font-mono text-sm">{r.days}d</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <div>{getApprovalStageLabel(r, employees)}</div>
                        <div>Pending: {getPendingApproverName(r, employees)}</div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground truncate max-w-[220px]">{r.reason}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="approvals" className="mt-5 space-y-3">
          {!teamVisible ? (
            <p className="text-sm text-muted-foreground p-4">Approval access is available to HR, Admin, and reporting managers with direct reports.</p>
          ) : (
            <>
              {pending.map(r => (
                <div key={r.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center gap-4" data-testid={`approval-${r.id}`}>
                  <Avatar className="h-10 w-10"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                  <div className="flex-1 min-w-[200px]">
                    <div className="font-medium">{r.employeeName} · <span className="text-muted-foreground font-normal">{r.type}</span></div>
                    <div className="text-xs text-muted-foreground">{formatDate(r.startDate)} → {formatDate(r.endDate)} · {r.days} day{r.days>1?'s':''} · {r.reason}</div>
                    <div className="text-[11px] text-muted-foreground mt-1">{getApprovalStageLabel(r, employees)} · Next: {getPendingApproverName(r, employees)}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => {
                      const updated = rejectLeaveRequest({ requestId: r.id, actor, comment: "Rejected by approver" });
                      if (updated) toast.error("Leave rejected");
                    }} data-testid={`reject-${r.id}`}><X className="h-4 w-4 mr-1" /> Reject</Button>
                    <Button size="sm" onClick={() => {
                      const updated = approveLeaveRequest({ requestId: r.id, actor, comment: "Approved by approver" });
                      if (!updated) return;
                      const finalMsg = updated.status === "Approved" ? "Leave fully approved" : `Forwarded to ${getPendingApproverName(updated, employees)}`;
                      toast.success(finalMsg);
                    }} data-testid={`approve-${r.id}`}><Check className="h-4 w-4 mr-1" /> Approve</Button>
                  </div>
                </div>
              ))}
              {pending.length === 0 && <p className="text-sm text-muted-foreground p-4">No pending approvals.</p>}
            </>
          )}
        </TabsContent>

        <TabsContent value="calendar" className="mt-5">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base flex items-center gap-2"><Calendar className="h-4 w-4" /> Team on leave · Next 14 days</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {requests.filter(r => r.status === "Approved").slice(0, 8).map(r => (
                  <div key={r.id} className="flex items-center gap-3 p-2.5 border border-border rounded-md bg-muted/30">
                    <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{r.employeeName}</div>
                      <div className="text-xs text-muted-foreground">{r.type} · {formatDate(r.startDate)} → {formatDate(r.endDate)}</div>
                    </div>
                    <span className="text-xs font-mono px-2 py-1 rounded bg-card border border-border">{r.days}d</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="mt-5">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Leave trend · last 6 months</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={LEAVE_TREND}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="annual" stackId="a" fill="hsl(var(--chart-1))" />
                  <Bar dataKey="sick" stackId="a" fill="hsl(var(--chart-2))" />
                  <Bar dataKey="personal" stackId="a" fill="hsl(var(--chart-4))" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
