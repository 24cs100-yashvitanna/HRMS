import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Check, Eye, Loader2, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";

import { leaveService } from "@/services/leaveService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { formatDate, initials } from "@/utils/format";

const LEAVE_TYPES = leaveService.getLeaveTypes();

const schema = z.object({
  type: z.string().min(1, "Leave type is required"),
  startDate: z.string().min(4, "Start date is required"),
  endDate: z.string().min(4, "End date is required"),
  reason: z.string().min(5, "Reason must be at least 5 characters"),
});

const typeMeta = LEAVE_TYPES.reduce((accumulator, type) => {
  accumulator[type.id] = type;
  return accumulator;
}, {});

const normalizeText = (value) => String(value || "").trim().toLowerCase();

const formatLeaveDate = (value) => {
  if (!value) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  }
  return formatDate(value);
};

const emptyStats = { total: 0, pending: 0, approved: 0, rejected: 0 };

const approvalTone = (action) => {
  const normalized = normalizeText(action);
  if (normalized.includes("approved")) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (normalized.includes("rejected")) return "border-rose-200 bg-rose-50 text-rose-700";
  if (normalized.includes("submitted")) return "border-blue-200 bg-blue-50 text-blue-700";
  return "border-border bg-muted/70 text-muted-foreground";
};

export default function Leave() {
  const user = useAuthStore((state) => state.user);
  const isAdminView = user?.role === "admin" || user?.role === "hr";
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tab, setTab] = useState("requests");
  const [selectedRequest, setSelectedRequest] = useState(null);

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { type: "annual" },
  });

  const loadRequests = async () => {
    setLoading(true);
    try {
      const leaveRequests = await leaveService.fetchLeaveRequests();
      setRequests(
        [...leaveRequests].sort((left, right) => {
          const dateDiff = String(right.createdAt || "").localeCompare(String(left.createdAt || ""));
          if (dateDiff !== 0) return dateDiff;
          return Number(right.id) - Number(left.id);
        })
      );
    } catch (error) {
      toast.error("Unable to load leave requests", {
        description: getApiErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const approvalRequests = useMemo(() => requests.filter((request) => (
    request.status === "Pending"
    && String(request.pendingApproverId || "") === String(user?.employeeId || "")
    && String(request.employeeId || "") !== String(user?.employeeId || "")
  )), [requests, user?.employeeId]);

  const canReviewApprovals = isAdminView || approvalRequests.length > 0;

  const filteredRequests = useMemo(() => {
    const base = isAdminView ? requests : requests.filter((request) => String(request.employeeId) === String(user?.employeeId));

    return base.filter((request) => {
      if (statusFilter !== "all" && request.status !== statusFilter) return false;
      if (!normalizeText(search)) return true;

      const term = normalizeText(search);
      return [request.employeeName, request.type, request.reason, request.status, request.approverName, request.pendingApproverName, request.department]
        .filter(Boolean)
        .some((value) => normalizeText(value).includes(term));
    });
  }, [requests, isAdminView, user?.employeeId, statusFilter, search]);

  const pendingRequests = useMemo(() => {
    if (!canReviewApprovals) return [];
    if (!isAdminView) return approvalRequests;
    return filteredRequests.filter((request) => (
      request.status === "Pending"
      && String(request.pendingApproverId || "") === String(user?.employeeId || "")
      && String(request.employeeId || "") !== String(user?.employeeId || "")
    ));
  }, [approvalRequests, canReviewApprovals, filteredRequests, isAdminView, user?.employeeId]);
  const stats = useMemo(() => filteredRequests.reduce((accumulator, request) => {
    accumulator.total += 1;
    const key = normalizeText(request.status);
    accumulator[key] = (accumulator[key] || 0) + 1;
    return accumulator;
  }, { ...emptyStats }), [filteredRequests]);

  const onSubmit = async (data) => {
    try {
      await leaveService.createLeaveRequest(data);
      toast.success("Leave request submitted", {
        description: `${formatLeaveDate(data.startDate)} → ${formatLeaveDate(data.endDate)}`,
      });
      reset({ type: watch("type") || "annual", startDate: "", endDate: "", reason: "" });
      setDialogOpen(false);
      await loadRequests();
    } catch (error) {
      toast.error("Unable to submit leave request", {
        description: getApiErrorMessage(error, "Please check the form and try again."),
      });
    }
  };

  const handleDecision = async (requestId, decision) => {
    setActionLoadingId(requestId);

    try {
      if (decision === "approve") {
        const updated = await leaveService.approveLeaveRequest(requestId);
        toast.success(updated.status === "Approved" ? "Leave approved" : "Approval recorded", {
          description: updated.pendingApproverName ? `Now pending with ${updated.pendingApproverName}` : undefined,
        });
      } else {
        await leaveService.rejectLeaveRequest(requestId);
        toast.error("Leave rejected");
      }
      await loadRequests();
    } catch (error) {
      toast.error("Unable to update leave request", {
        description: getApiErrorMessage(error),
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="module-shell" data-testid="leave-page">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="overline">{isAdminView ? "People · Time off" : "My time off"}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
            {isAdminView ? "Leave management" : "My leave"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdminView ? "Review leave requests and approve or reject them." : "Submit leave requests, track their status, and review team approvals assigned to you."}
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-leave-btn" className="sm:min-w-36">
              <CalendarPlus className="h-4 w-4 mr-1.5" /> Request leave
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-display">Request time off</DialogTitle>
              <DialogDescription>Submit a leave request for review.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Leave type</label>
                <Select value={watch("type")} onValueChange={(value) => setValue("type", value, { shouldValidate: true })}>
                  <SelectTrigger data-testid="leave-type-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEAVE_TYPES.map((type) => <SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Start date</label>
                  <Input type="date" {...register("startDate")} data-testid="leave-start" />
                  {errors.startDate && <p className="text-xs text-destructive">{errors.startDate.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">End date</label>
                  <Input type="date" {...register("endDate")} data-testid="leave-end" />
                  {errors.endDate && <p className="text-xs text-destructive">{errors.endDate.message}</p>}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reason</label>
                <Textarea rows={3} placeholder="Brief context for your manager…" {...register("reason")} data-testid="leave-reason" />
                {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button type="submit" data-testid="leave-submit-btn">Submit request</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border rounded-xl"><CardHeader className="pb-2"><CardTitle className="font-display text-base">Total</CardTitle></CardHeader><CardContent className="kpi-number">{stats.total}</CardContent></Card>
        <Card className="border-border rounded-xl"><CardHeader className="pb-2"><CardTitle className="font-display text-base">Pending</CardTitle></CardHeader><CardContent className="kpi-number">{stats.pending}</CardContent></Card>
        <Card className="border-border rounded-xl"><CardHeader className="pb-2"><CardTitle className="font-display text-base">Approved</CardTitle></CardHeader><CardContent className="kpi-number">{stats.approved}</CardContent></Card>
        <Card className="border-border rounded-xl"><CardHeader className="pb-2"><CardTitle className="font-display text-base">Rejected</CardTitle></CardHeader><CardContent className="kpi-number">{stats.rejected}</CardContent></Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-muted/50">
          <TabsTrigger value="requests" data-testid="leave-tab-req">{isAdminView ? "Requests" : "My requests"}</TabsTrigger>
          {canReviewApprovals && <TabsTrigger value="approvals" data-testid="leave-tab-apv">Approvals</TabsTrigger>}
        </TabsList>

        <TabsContent value="requests" className="mt-5 space-y-4">
          <Card className="border-border rounded-xl">
            <CardContent className="pt-6 space-y-4">
              <div className="control-panel flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative w-full lg:flex-1 lg:min-w-[220px]">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search requests…" className="pl-9" data-testid="leave-search" />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-[170px]" data-testid="leave-filter">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Approved">Approved</SelectItem>
                    <SelectItem value="Rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={loadRequests} disabled={loading} className="sm:ml-auto">
                  {loading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
                  Refresh
                </Button>
              </div>

              <div className="space-y-3">
                {loading && Array.from({ length: 4 }).map((_, index) => (
                  <div key={`leave-card-skel-${index}`} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="h-11 w-11 rounded-full skeleton-shimmer" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="h-4 w-40 rounded skeleton-shimmer" />
                          <div className="h-3 w-28 rounded skeleton-shimmer" />
                        </div>
                      </div>
                      <div className="h-8 w-28 rounded-full skeleton-shimmer" />
                      <div className="h-4 w-44 rounded skeleton-shimmer" />
                      <div className="h-7 w-24 rounded-full skeleton-shimmer" />
                    </div>
                  </div>
                ))}

                {!loading && filteredRequests.length === 0 && (
                  <div className="rounded-2xl border border-border bg-card p-6">
                    <EmptyState
                      title="No leave requests found"
                      description={normalizeText(search) || statusFilter !== "all"
                        ? "Try clearing filters to see more requests."
                        : "Submit your first leave request to get started."}
                      action={(normalizeText(search) || statusFilter !== "all") ? (
                        <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); }}>
                          Clear filters
                        </Button>
                      ) : null}
                    />
                  </div>
                )}

                {!loading && filteredRequests.map((request) => (
                  <article
                    key={request.id}
                    className="group overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_hsl(222_47%_11%/0.045),0_14px_34px_hsl(222_47%_11%/0.06)] transition-all duration-200 hover:border-primary/25 hover:shadow-[0_18px_42px_hsl(222_47%_11%/0.09)]"
                    data-testid={`leave-row-${request.id}`}
                  >
                    <div className="grid gap-4 p-4 sm:p-5 xl:grid-cols-[minmax(220px,1.1fr)_minmax(170px,0.8fr)_minmax(165px,0.75fr)_minmax(150px,0.75fr)_auto_auto] xl:items-center">
                      {isAdminView && (
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar className="h-12 w-12 border border-border bg-muted shadow-sm">
                            <AvatarImage src={request.avatar || undefined} />
                            <AvatarFallback className="text-sm font-bold text-slate-600">{initials(request.employeeName)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate text-base font-extrabold leading-6 text-foreground">{request.employeeName}</div>
                            <div className="truncate text-sm font-medium text-muted-foreground">{request.department || "—"}</div>
                          </div>
                        </div>
                      )}

                      <div className="min-w-0 rounded-xl border border-border/70 bg-muted/25 px-3 py-2">
                        <div className="overline text-[10px]">Leave</div>
                        <div className="mt-1 flex min-w-0 items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: typeMeta[request.type]?.color || "currentColor" }} />
                          <span className="truncate text-sm font-bold text-foreground">{typeMeta[request.type]?.name || request.type}</span>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="overline text-[10px]">Dates</div>
                        <div className="mt-1 truncate text-sm font-bold text-foreground">{formatLeaveDate(request.startDate)} → {formatLeaveDate(request.endDate)}</div>
                        <div className="mt-1 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-700">{request.days}d</div>
                      </div>

                      <div className="min-w-0">
                        <div className="overline text-[10px]">Pending with</div>
                        <div className="mt-1 truncate text-sm font-bold text-foreground">
                          {request.status === "Pending" ? (request.pendingApproverName || "Unassigned") : (request.approverName || "—")}
                        </div>
                        {request.pendingLabel && request.status === "Pending" && (
                          <div className="mt-1 truncate text-xs font-semibold text-muted-foreground">{request.pendingLabel}</div>
                        )}
                      </div>

                      <div className="flex items-center justify-start xl:justify-end">
                        <StatusBadge status={request.status} />
                      </div>

                      <div className="flex items-center justify-start xl:justify-end">
                        <Button variant="outline" size="sm" onClick={() => setSelectedRequest(request)} data-testid={`leave-details-${request.id}`}>
                          <Eye className="h-4 w-4" />
                          Details
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_18px_50px_hsl(222_47%_11%/0.06)]">
                <div className="max-w-full overflow-x-auto overscroll-x-contain">
                <Table className="data-table min-w-[860px] table-fixed xl:min-w-full">
                  <TableHeader className="bg-slate-50/90">
                    <TableRow className="hover:bg-transparent">
                      {isAdminView && <TableHead className="w-[180px] px-4">Employee</TableHead>}
                      <TableHead className="w-[120px]">Type</TableHead>
                      <TableHead className="w-[170px]">Dates</TableHead>
                      <TableHead className="w-[72px] text-center">Days</TableHead>
                      <TableHead className="w-[120px]">Pending</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="w-[120px] pr-4 text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-border/70">
                    {loading && Array.from({ length: 4 }).map((_, index) => (
                      <TableRow key={`leave-skel-${index}`}>
                        {isAdminView && <TableCell><div className="h-10 w-40 rounded-md skeleton-shimmer" /></TableCell>}
                        <TableCell><div className="h-4 w-24 rounded skeleton-shimmer" /></TableCell>
                        <TableCell><div className="h-4 w-32 rounded skeleton-shimmer" /></TableCell>
                        <TableCell><div className="h-4 w-12 rounded skeleton-shimmer" /></TableCell>
                        <TableCell><div className="h-4 w-28 rounded skeleton-shimmer" /></TableCell>
                        <TableCell><div className="h-4 w-40 rounded skeleton-shimmer" /></TableCell>
                        <TableCell><div className="h-6 w-20 rounded-full skeleton-shimmer" /></TableCell>
                      </TableRow>
                    ))}

                    {!loading && filteredRequests.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={isAdminView ? 7 : 6}>
                          <div className="py-8">
                            <EmptyState
                              title="No leave requests found"
                              description={normalizeText(search) || statusFilter !== "all"
                                ? "Try clearing filters to see more requests."
                                : "Submit your first leave request to get started."}
                              action={(normalizeText(search) || statusFilter !== "all") ? (
                                <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); }}>
                                  Clear filters
                                </Button>
                              ) : null}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    )}

                    {!loading && filteredRequests.map((request) => (
                      <TableRow key={request.id} className="group bg-card hover:bg-primary/[0.035]" data-testid={`leave-table-row-${request.id}`}>
                        {isAdminView && (
                          <TableCell className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9 border border-border bg-muted shadow-sm">
                                <AvatarImage src={request.avatar || undefined} />
                                <AvatarFallback className="text-sm font-bold text-slate-600">{initials(request.employeeName)}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="truncate text-sm font-bold text-foreground">{request.employeeName}</div>
                                <div className="text-xs text-muted-foreground">{request.department || "—"}</div>
                              </div>
                            </div>
                          </TableCell>
                        )}
                        <TableCell className="py-4">
                          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/80 bg-muted/35 px-2.5 py-1 text-xs font-bold text-foreground">
                            <span className="h-2 w-2 shrink-0 rounded-full shadow-sm" style={{ background: typeMeta[request.type]?.color || "currentColor" }} />
                            <span className="truncate">{typeMeta[request.type]?.name || request.type}</span>
                          </span>
                        </TableCell>
                        <TableCell className="text-sm whitespace-nowrap">{formatLeaveDate(request.startDate)} → {formatLeaveDate(request.endDate)}</TableCell>
                        <TableCell className="py-4 text-center">
                          <span className="inline-flex min-w-10 justify-center rounded-full bg-slate-100 px-2 py-1 text-xs font-black tabular-nums text-slate-700">{request.days}d</span>
                        </TableCell>
                        <TableCell className="py-4 text-sm">
                          {request.status === "Pending" ? (request.pendingApproverName || "Unassigned") : (request.approverName || "—")}
                          {request.pendingLabel && request.status === "Pending" && (
                            <div className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-wide text-primary">{request.pendingLabel}</div>
                          )}
                        </TableCell>
                        <TableCell className="min-w-0 py-4 text-sm">
                          <div className="truncate font-medium text-foreground/90">{request.reason}</div>
                          {request.approvalHistory?.length > 0 && (
                            <div className="mt-2 flex min-w-0 flex-nowrap gap-1.5 overflow-hidden">
                              {request.approvalHistory.slice(-3).map((item, index) => (
                                <span key={`${request.id}-history-${index}`} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold leading-none ${approvalTone(item.action)}`}>
                                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                                  <span className="max-w-[132px] truncate">{item.actorName}: {item.action}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-4 pr-4 text-right"><StatusBadge status={request.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {canReviewApprovals && (
          <TabsContent value="approvals" className="mt-5 space-y-3">
            <Card className="border-border rounded-xl">
              <CardHeader>
                <CardTitle className="font-display text-base">Pending approvals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingRequests.map((request) => (
                  <div key={request.id} className="surface-card rounded-xl p-4 flex flex-col gap-4 lg:flex-row lg:items-center" data-testid={`approval-${request.id}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={request.avatar || undefined} />
                        <AvatarFallback>{initials(request.employeeName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="font-medium truncate">{request.employeeName} · {typeMeta[request.type]?.name || request.type}</div>
                        <div className="text-xs text-muted-foreground truncate">{formatLeaveDate(request.startDate)} → {formatLeaveDate(request.endDate)} · {request.days} day{request.days === 1 ? "" : "s"}</div>
                        <div className="mt-1 text-xs font-semibold text-primary">Pending with {request.pendingApproverName} · {request.pendingLabel}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedRequest(request)} data-testid={`approval-details-${request.id}`}>
                        <Eye className="h-4 w-4 mr-1" /> Details
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDecision(request.id, "reject")} disabled={actionLoadingId === request.id} data-testid={`reject-${request.id}`}>
                        {actionLoadingId === request.id ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <X className="h-4 w-4 mr-1" />} Reject
                      </Button>
                      <Button size="sm" onClick={() => handleDecision(request.id, "approve")} disabled={actionLoadingId === request.id} data-testid={`approve-${request.id}`}>
                        {actionLoadingId === request.id ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />} Approve
                      </Button>
                    </div>
                  </div>
                ))}
                {pendingRequests.length === 0 && (
                  <EmptyState
                    title="No pending approvals"
                    description="New leave requests that need action will appear here."
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <Dialog open={!!selectedRequest} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">Leave request details</DialogTitle>
            <DialogDescription>
              Review the reason and approval timeline for this request.
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-5">
              <div className="grid gap-3 rounded-2xl border border-border bg-muted/25 p-4 sm:grid-cols-2">
                <div>
                  <div className="overline text-[10px]">Employee</div>
                  <div className="mt-1 text-sm font-bold text-foreground">{selectedRequest.employeeName}</div>
                  <div className="text-xs font-medium text-muted-foreground">{selectedRequest.department || "—"}</div>
                </div>
                <div>
                  <div className="overline text-[10px]">Leave</div>
                  <div className="mt-1 text-sm font-bold text-foreground">{typeMeta[selectedRequest.type]?.name || selectedRequest.type}</div>
                  <div className="text-xs font-medium text-muted-foreground">
                    {formatLeaveDate(selectedRequest.startDate)} → {formatLeaveDate(selectedRequest.endDate)} · {selectedRequest.days} day{selectedRequest.days === 1 ? "" : "s"}
                  </div>
                </div>
                <div>
                  <div className="overline text-[10px]">Pending with</div>
                  <div className="mt-1 text-sm font-bold text-foreground">
                    {selectedRequest.status === "Pending" ? (selectedRequest.pendingApproverName || "Unassigned") : (selectedRequest.approverName || "—")}
                  </div>
                </div>
                <div>
                  <div className="overline text-[10px]">Status</div>
                  <div className="mt-1"><StatusBadge status={selectedRequest.status} /></div>
                </div>
              </div>

              <div>
                <div className="overline text-[10px]">Reason</div>
                <div className="mt-2 rounded-xl border border-border bg-card p-4 text-sm font-medium leading-7 text-foreground/90">
                  {selectedRequest.reason || "No reason provided."}
                </div>
              </div>

              <div>
                <div className="overline text-[10px]">Approval timeline</div>
                <div className="mt-2 space-y-2">
                  {selectedRequest.approvalHistory?.length ? selectedRequest.approvalHistory.map((item, index) => (
                    <div key={`${selectedRequest.id}-details-history-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">{item.actorName || "System"}</div>
                        <div className="text-xs font-medium text-muted-foreground">{item.comment || "No comment"}</div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${approvalTone(item.action)}`}>
                        {item.action}
                      </span>
                    </div>
                  )) : (
                    <div className="rounded-xl border border-dashed border-border bg-muted/25 p-4 text-sm font-medium text-muted-foreground">
                      No approval activity recorded yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
