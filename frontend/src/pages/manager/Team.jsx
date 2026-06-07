import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Users, CheckCircle2, Clock, Calendar, Check, X, MessageSquare } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

import { attendanceService } from "@/services/attendanceService";
import { dashboardService } from "@/services/dashboardService";
import { leaveService } from "@/services/leaveService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { scopeEmployeesToHierarchy, getDirectReports } from "@/utils/hierarchy";
import { useLeaveWorkflowStore } from "@/store/leaveWorkflowStore";
import { resolveActorFromUser, getApprovalStageLabel, getPendingApproverName } from "@/utils/leaveWorkflow";
import { initials, formatDate } from "@/utils/format";

const ATTENDANCE = attendanceService.getAttendanceRecords();

export default function Team() {
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const requests = useLeaveWorkflowStore((s) => s.requests);
  const approveLocalLeaveRequest = useLeaveWorkflowStore((s) => s.approveLeaveRequest);
  const rejectLocalLeaveRequest = useLeaveWorkflowStore((s) => s.rejectLeaveRequest);
  const hydrateFromHierarchy = useLeaveWorkflowStore((s) => s.hydrateFromHierarchy);
  const [dashboard, setDashboard] = useState(null);
  const navigate = useNavigate();
  const [approveOpen, setApproveOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const [comment, setComment] = useState("");
  const actor = useMemo(() => resolveActorFromUser(user, employees), [user, employees]);

  useEffect(() => {
    if (employees.length) hydrateFromHierarchy(employees);
  }, [employees, hydrateFromHierarchy]);

  useEffect(() => {
    let active = true;

    dashboardService
      .fetchDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch(() => {
        if (active) setDashboard(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const team = useMemo(() => scopeEmployeesToHierarchy(employees, user), [employees, user]);
  const dashboardTeam = dashboard?.team;
  const displayTeam = dashboardTeam?.reports?.length
    ? dashboardTeam.reports.map((report) => ({
        ...report,
        id: report.id,
        title: report.designation,
      }))
    : team;
  const directReports = useMemo(() => getDirectReports(employees, user), [employees, user]);
  const teamIds = displayTeam.map(t => t.id);

  const today = new Date().toISOString().slice(0, 10);
  const todayAtt = ATTENDANCE.filter(a => a.date === today && teamIds.includes(a.employeeId));
  const backendTeamLeaves = dashboardTeam?.recentLeaveRequests || [];
  const teamLeaves = backendTeamLeaves.length
    ? backendTeamLeaves
    : requests.filter((request) => request.status === "Pending" && request.pendingApproverId === actor?.id && teamIds.includes(request.employeeId));

  const present = dashboardTeam?.attendance?.present ?? todayAtt.filter(r => r.status === "Present" || r.status === "Remote").length;
  const late = dashboardTeam?.attendance?.late ?? todayAtt.filter(r => r.status === "Late").length;
  const onLeave = todayAtt.filter(r => r.status === "Leave").length;
  const teamSize = dashboardTeam?.teamSize ?? team.length;
  const pendingApprovalCount = dashboardTeam?.pendingLeaveRequests ?? teamLeaves.length;

  const refreshDashboard = async () => {
    try {
      const data = await dashboardService.fetchDashboard();
      setDashboard(data);
    } catch (error) {
      setDashboard(null);
    }
  };

  const openApprove = (req, action) => { setTarget({ req, action }); setApproveOpen(true); setComment(""); };
  const confirm = async () => {
    if (!actor) {
      toast.error("Approver profile not found in hierarchy.");
      setApproveOpen(false);
      return;
    }

    try {
      let updated = null;
      if (backendTeamLeaves.length) {
        updated = target.action === "approve"
          ? await leaveService.approveLeaveRequest(target.req.id, comment || "Approved")
          : await leaveService.rejectLeaveRequest(target.req.id, comment || "Rejected");
        await refreshDashboard();
      } else {
        updated = target.action === "approve"
          ? approveLocalLeaveRequest({ requestId: target.req.id, actor, comment })
          : rejectLocalLeaveRequest({ requestId: target.req.id, actor, comment });
      }

      if (updated) {
        const description = target.action === "approve"
          ? updated.status === "Approved" ? "Request completed" : `Forwarded to ${updated.pendingApproverName || getPendingApproverName(updated, employees)}`
          : comment || "Rejected";
        toast.success(target.action === "approve" ? "Leave approved" : "Leave rejected", { description });
      }
    } catch (error) {
      toast.error("Unable to update leave request", {
        description: getApiErrorMessage(error),
      });
    }

    setApproveOpen(false);
  };

  return (
    <div className="module-shell" data-testid="team-page">
      <div>
        <p className="overline">Team · Direct reports</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">My team</h2>
        <p className="text-sm text-muted-foreground mt-1">{user?.department} · {(dashboardTeam?.directReports ?? directReports.length)} direct reports · {teamSize} people in scope</p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Team size" value={teamSize} hint="reporting to you" icon={Users} accent="primary" testId="team-kpi-size" />
        <StatCard label="Present today" value={present} hint={`${teamSize ? Math.round(present/teamSize*100) : 0}% of team`} icon={CheckCircle2} accent="success" testId="team-kpi-present" />
        <StatCard label="Late" value={late} hint="late arrivals" icon={Clock} accent="warning" testId="team-kpi-late" />
        <StatCard label="Pending approvals" value={pendingApprovalCount} hint="leave requests" icon={Calendar} accent="accent" testId="team-kpi-pending" />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="overview" data-testid="team-tab-ov">Overview</TabsTrigger>
          <TabsTrigger value="attendance" data-testid="team-tab-att">Team attendance</TabsTrigger>
          <TabsTrigger value="approvals" data-testid="team-tab-apv">Leave approvals <span className="ml-1.5 text-xs bg-accent/15 text-accent rounded-full px-1.5">{pendingApprovalCount}</span></TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-5">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Your reports</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="overflow-x-auto">
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Today</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayTeam.map(t => {
                    const att = todayAtt.find(a => a.employeeId === t.id);
                    return (
                      <TableRow key={t.id} data-testid={`team-row-${t.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8"><AvatarImage src={t.avatar} /><AvatarFallback>{initials(t.name)}</AvatarFallback></Avatar>
                            <div>
                              <div className="font-medium text-sm">{t.name}</div>
                              <div className="text-xs text-muted-foreground">{t.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{t.title}</TableCell>
                        <TableCell className="font-mono text-sm">{att?.checkIn || "—"}</TableCell>
                        <TableCell><StatusBadge status={att?.status || t.status} /></TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => navigate(`/employees/${t.id}`)}>View</Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="mt-5">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Team attendance · today</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="overflow-x-auto">
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Check-out</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {todayAtt.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">No records for today yet.</TableCell></TableRow>
                  ) : todayAtt.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
                          <span className="font-medium text-sm">{r.employeeName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{r.checkIn || "—"}</TableCell>
                      <TableCell className="font-mono text-sm">{r.checkOut || "—"}</TableCell>
                      <TableCell className="font-mono text-sm">{r.hours ? r.hours.toFixed(1) : "—"}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="mt-5 space-y-3">
          {teamLeaves.length === 0 && <div className="rounded-xl border border-dashed border-border bg-muted/25 p-6 text-center text-sm font-medium text-muted-foreground">No pending leave requests in your team.</div>}
          {teamLeaves.map(r => (
            <div key={r.id} className="surface-card flex flex-wrap items-center gap-4 rounded-xl p-5" data-testid={`team-approval-${r.id}`}>
              <Avatar className="h-10 w-10"><AvatarImage src={r.avatar} /><AvatarFallback>{initials(r.employeeName)}</AvatarFallback></Avatar>
              <div className="flex-1 min-w-[200px]">
                <div className="font-medium">{r.employeeName} · <span className="text-muted-foreground font-normal">{r.type}</span></div>
                <div className="text-xs text-muted-foreground">{formatDate(r.startDate)} → {formatDate(r.endDate)} · {r.days} day{r.days>1?'s':''} · {r.reason}</div>
                <div className="text-[11px] text-muted-foreground mt-1">{getApprovalStageLabel(r, employees)}</div>
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <Button variant="outline" size="sm" onClick={() => openApprove(r, "reject")} data-testid={`team-reject-${r.id}`}><X className="h-4 w-4 mr-1" /> Reject</Button>
                <Button size="sm" onClick={() => openApprove(r, "approve")} data-testid={`team-approve-${r.id}`}><Check className="h-4 w-4 mr-1" /> Approve</Button>
              </div>
            </div>
          ))}
        </TabsContent>
      </Tabs>

      {/* Approval comment dialog */}
      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              {target?.action === "approve" ? "Approve leave request" : "Reject leave request"}
            </DialogTitle>
          </DialogHeader>
          {target && (
            <div className="space-y-3">
              <div className="text-sm">
                <span className="font-medium">{target.req.employeeName}</span> · {target.req.type}
                <div className="text-xs text-muted-foreground">{formatDate(target.req.startDate)} → {formatDate(target.req.endDate)} · {target.req.days} day(s)</div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Comment (optional)</label>
                <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a note for HR…" data-testid="approval-comment" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button onClick={confirm} data-testid="approval-confirm">{target?.action === "approve" ? "Approve & forward to HR" : "Reject"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
