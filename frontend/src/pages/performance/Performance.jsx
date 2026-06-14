import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { ChevronRight, ClipboardCheck, Clock, Star, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { useAuthStore } from "@/store/authStore";
import { getApiErrorMessage } from "@/services/apiResponse";
import { performanceService } from "@/services/performanceService";
import { formatDate } from "@/utils/format";

const emptyParameterForm = {
  name: "",
  description: "",
  department: "",
  weight: "1",
  isActive: true,
};

const statusTone = (status) => {
  if (status === "Shared" || status === "Acknowledged") return "Completed";
  if (status === "Submitted" || status === "Draft") return "On Track";
  return "Pending";
};

const formatMonthDate = (value) => formatDate(value, {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export default function Performance() {
  const user = useAuthStore((state) => state.user);
  const isPeople = user?.role === "admin" || user?.role === "hr";
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [managerDrafts, setManagerDrafts] = useState({});
  const [parameterForm, setParameterForm] = useState(emptyParameterForm);
  const [editingParameterId, setEditingParameterId] = useState(null);
  const [evaluationReview, setEvaluationReview] = useState(null);
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [managerFilter, setManagerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeTab, setActiveTab] = useState("summary");

  const loadPerformance = async () => {
    setLoading(true);
    try {
      const data = await performanceService.fetchPerformance(selectedMonth);
      setPerformance(data);
    } catch (error) {
      toast.error("Unable to load performance evaluations", { description: getApiErrorMessage(error) });
      setPerformance(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerformance();
  }, [selectedMonth]);

  const activeMonth = performance?.activeMonth;
  const summary = performance?.summary || { total: 0, submitted: 0, pending: 0, completed: 0, averageRating: 0 };
  const reviews = performance?.reviews || [];
  const myReview = performance?.me;
  const parameters = performance?.parameters || [];
  const filteredReviews = reviews.filter((review) => {
    const employeeName = String(review.employee?.name || "").toLowerCase();
    const department = String(review.employee?.department || "").toLowerCase();
    const manager = String(review.managerName || "").toLowerCase();
    return (!employeeFilter || employeeName.includes(employeeFilter.toLowerCase()))
      && (!departmentFilter || department.includes(departmentFilter.toLowerCase()))
      && (!managerFilter || manager.includes(managerFilter.toLowerCase()))
      && (!statusFilter || review.status === statusFilter);
  });
  const canReviewTeam = isPeople || reviews.length > 0;
  const defaultTab = canReviewTeam ? "team" : myReview ? "my-feedback" : "summary";

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const departmentData = useMemo(() => {
    const byDept = new Map();
    reviews.forEach((review) => {
      const department = review.employee?.department || "Unassigned";
      const rating = Number(review.managerRating || 0);
      const row = byDept.get(department) || { department, total: 0, count: 0 };
      if (rating > 0) {
        row.total += rating;
        row.count += 1;
      }
      byDept.set(department, row);
    });

    return Array.from(byDept.values()).map((row) => ({
      department: row.department,
      average: row.count ? Number((row.total / row.count).toFixed(2)) : 0,
    }));
  }, [reviews]);

  const updateManagerDraft = (reviewId, patch) => {
    setManagerDrafts((current) => ({
      ...current,
      [reviewId]: {
        parameterRatings: current[reviewId]?.parameterRatings || {},
        strengths: current[reviewId]?.strengths || "",
        improvementAreas: current[reviewId]?.improvementAreas || "",
        managerFeedback: current[reviewId]?.managerFeedback || "",
        actionItems: current[reviewId]?.actionItems || "",
        ...patch,
      },
    }));
  };

  const draftFor = (review) => managerDrafts[review.id] || {
    parameterRatings: Object.fromEntries((review.parameterRatings || []).map((item) => [item.parameterId, String(item.rating)])),
    strengths: review.strengths || "",
    improvementAreas: review.improvementAreas || "",
    managerFeedback: review.managerFeedback || "",
    actionItems: review.actionItems || "",
  };

  const applicableParametersFor = (review) => parameters.filter((parameter) => (
    parameter.department === "All departments"
    || (parameter.departmentId && parameter.departmentId === review.employee?.departmentId)
    || parameter.department === review.employee?.department
  ));

  const updateParameterRating = (reviewId, parameterId, rating) => {
    const current = managerDrafts[reviewId] || {};
    updateManagerDraft(reviewId, {
      parameterRatings: {
        ...(current.parameterRatings || {}),
        [parameterId]: rating,
      },
    });
  };

  const parameterRatingsPayload = (review) => {
    const draft = draftFor(review);
    return applicableParametersFor(review).map((parameter) => ({
      parameterId: parameter.id,
      rating: draft.parameterRatings?.[parameter.id] ?? "",
    }));
  };

  const calculatedScoreFor = (review) => {
    const ratings = parameterRatingsPayload(review)
      .map((item) => ({ rating: Number(item.rating), weight: Number(parameters.find((parameter) => parameter.id === item.parameterId)?.weight || 1) }))
      .filter((item) => Number.isFinite(item.rating) && item.rating > 0 && item.weight > 0);
    const totalWeight = ratings.reduce((sum, item) => sum + item.weight, 0);
    return totalWeight ? Number((ratings.reduce((sum, item) => sum + item.rating * item.weight, 0) / totalWeight).toFixed(2)) : 0;
  };

  const openEvaluation = (review) => {
    setManagerDrafts((current) => ({
      ...current,
      [review.id]: current[review.id] || draftFor(review),
    }));
    setEvaluationReview(review);
  };

  const submitManager = async (review) => {
    setBusy(true);
    try {
      await performanceService.submitManagerAssessment(review.id, {
        ...draftFor(review),
        parameterRatings: parameterRatingsPayload(review),
      });
      toast.success("Monthly evaluation submitted", { description: review.employee?.name });
      await loadPerformance();
      setEvaluationReview(null);
    } catch (error) {
      toast.error("Unable to submit evaluation", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async (review) => {
    setBusy(true);
    try {
      await performanceService.saveManagerDraft(review.id, {
        ...draftFor(review),
        parameterRatings: parameterRatingsPayload(review).filter((item) => item.rating !== ""),
      });
      toast.success("Performance draft saved", { description: review.employee?.name });
      await loadPerformance();
    } catch (error) {
      toast.error("Unable to save draft", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const shareReview = async (review) => {
    setBusy(true);
    try {
      await performanceService.shareReview(review.id);
      toast.success("Feedback shared with employee", { description: review.employee?.name });
      await loadPerformance();
      setEvaluationReview(null);
    } catch (error) {
      toast.error("Unable to share feedback", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const sendReminder = async (review) => {
    setBusy(true);
    try {
      await performanceService.sendReminder(review.id);
      toast.success("Reminder sent", { description: review.managerName || review.employee?.name });
      await loadPerformance();
    } catch (error) {
      toast.error("Unable to send reminder", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const acknowledgeReview = async (review) => {
    setBusy(true);
    try {
      await performanceService.acknowledgeReview(review.id);
      toast.success("Performance feedback acknowledged");
      await loadPerformance();
    } catch (error) {
      toast.error("Unable to acknowledge feedback", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const reopenReview = async (review) => {
    setBusy(true);
    try {
      await performanceService.reopenReview(review.id);
      toast.success("Performance review reopened");
      await loadPerformance();
      setEvaluationReview(null);
    } catch (error) {
      toast.error("Unable to reopen review", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const saveParameter = async () => {
    setBusy(true);
    try {
      await performanceService.saveParameter(parameterForm, editingParameterId);
      toast.success(editingParameterId ? "Parameter updated" : "Parameter added");
      setParameterForm(emptyParameterForm);
      setEditingParameterId(null);
      await loadPerformance();
    } catch (error) {
      toast.error("Unable to save parameter", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const editParameter = (parameter) => {
    setEditingParameterId(parameter.id);
    setParameterForm({
      name: parameter.name || "",
      description: parameter.description || "",
      department: parameter.department === "All departments" ? "" : parameter.department || "",
      weight: String(parameter.weight || 1),
      isActive: parameter.isActive,
    });
  };

  return (
    <div className="module-shell" data-testid="performance-page">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="overline">Performance / Monthly evaluations</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Performance Management</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Monthly direct-report evaluations, department parameters, feedback sharing, and performance history.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <label htmlFor="performance-month" className="mb-1 block text-xs font-semibold text-muted-foreground">Review month</label>
          <Input id="performance-month" type="month" value={selectedMonth} max={`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`} onChange={(event) => setSelectedMonth(event.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Evaluations" value={summary.total} hint={activeMonth?.name || "current month"} icon={Users} accent="primary" testId="perf-kpi-total" />
        <StatCard label="Submitted" value={summary.submitted} hint={`${summary.pending} pending`} icon={ClipboardCheck} accent="success" testId="perf-kpi-submitted" />
        <StatCard label="Shared" value={summary.completed} hint="feedback visible to employees" icon={Clock} accent="accent" testId="perf-kpi-completed" />
        <StatCard label="Avg rating" value={summary.averageRating || 0} hint="0 ratings excluded" icon={Star} accent="warning" testId="perf-kpi-rating" />
      </div>

      {activeMonth && (
        <Card className="overflow-hidden border-border rounded-xl">
          <CardContent className="!p-5 sm:!px-6">
            <div className="grid min-h-[52px] grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(240px,340px)] sm:gap-8">
              <div className="min-w-0 self-center">
                <div className="break-words text-base font-semibold leading-6 text-foreground">{activeMonth.name}</div>
                <div className="mt-0.5 break-words text-sm leading-5 text-muted-foreground">
                  {formatMonthDate(activeMonth.periodStart)} to {formatMonthDate(activeMonth.periodEnd)}
                </div>
              </div>
              <div className="min-w-0 self-center">
                <div className="mb-2 flex items-center justify-between gap-4 text-sm leading-5">
                  <span className="font-medium text-muted-foreground">Shared feedback</span>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {summary.total ? Math.round((summary.completed / summary.total) * 100) : 0}%
                  </span>
                </div>
                <Progress value={summary.total ? (summary.completed / summary.total) * 100 : 0} className="h-2" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full bg-muted/50">
          {myReview && <TabsTrigger value="my-feedback">My feedback</TabsTrigger>}
          {canReviewTeam && <TabsTrigger value="team">{isPeople ? "All evaluations" : "Direct reports"}</TabsTrigger>}
          {canReviewTeam && <TabsTrigger value="summary">Summary</TabsTrigger>}
          {isPeople && <TabsTrigger value="parameters">Parameters</TabsTrigger>}
        </TabsList>

        {myReview && (
          <TabsContent value="my-feedback" className="mt-5">
            <Card className="border-border rounded-xl">
              <CardHeader>
                <CardTitle className="font-display text-base">My performance feedback</CardTitle>
                <p className="text-xs text-muted-foreground">Status: {myReview.status}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Metric label="Monthly rating" value={myReview.managerRating ?? "Pending"} />
                  <Metric label={myReview.averageWindow?.label || "Rolling average"} value={myReview.rollingAverage || 0} />
                  <Metric label="Review month" value={myReview.reviewMonth || activeMonth?.name || "-"} small />
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <FeedbackBlock title="Strengths" value={myReview.strengths} />
                  <FeedbackBlock title="Areas for improvement" value={myReview.improvementAreas} />
                  <FeedbackBlock title="Feedback / remarks" value={myReview.managerFeedback} />
                  <FeedbackBlock title="Action items" value={myReview.actionItems} />
                </div>
                {Boolean(myReview.parameterRatings?.length) && (
                  <div className="rounded-md border border-border bg-muted/20 p-3">
                    <div className="font-medium text-sm">Parameter ratings</div>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {myReview.parameterRatings.map((item) => (
                        <div key={item.parameterId} className="flex items-center justify-between gap-3 rounded-md bg-background px-3 py-2 text-sm">
                          <span className="min-w-0 truncate">{item.parameterName}</span>
                          <span className="font-semibold">{item.rating}/5</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {!myReview.sharedWithEmployee && <p className="text-sm text-muted-foreground">Completed feedback has not been shared by HR yet.</p>}
                {myReview.status === "Shared" && <Button onClick={() => acknowledgeReview(myReview)} disabled={busy}>Acknowledge feedback</Button>}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {canReviewTeam && (
          <TabsContent value="team" className="mt-5">
            <Card className="border-border rounded-xl">
              <CardHeader className="flex flex-col gap-2 border-b border-border/70 pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="font-display text-base">{isPeople ? "Company evaluations" : "Direct-report evaluations"}</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {summary.pending} pending for {activeMonth?.name || "the current month"}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  {reviews.length} {reviews.length === 1 ? "employee" : "employees"}
                </div>
              </CardHeader>
              <CardContent>
                {isPeople && (
                  <div className="mb-4 grid gap-2 md:grid-cols-4">
                    <Input value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)} placeholder="Filter employee" />
                    <Input value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} placeholder="Filter department" />
                    <Input value={managerFilter} onChange={(event) => setManagerFilter(event.target.value)} placeholder="Filter manager" />
                    <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="flex h-10 rounded-md border border-input bg-background px-3 text-sm">
                      <option value="">All statuses</option>
                      {["Pending", "Draft", "Submitted", "Shared", "Acknowledged", "Overdue"].map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </div>
                )}
                <div className="overflow-hidden rounded-xl border border-border">
                  <div className="overflow-x-auto">
                    <Table className="data-table min-w-[820px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Employee</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Monthly score</TableHead>
                          <TableHead>Evaluation progress</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {!filteredReviews.length && (
                          <TableRow>
                            <TableCell colSpan={5} className="py-12 text-center text-sm text-muted-foreground">
                              {loading ? "Loading evaluations..." : "No evaluations visible for this month."}
                            </TableCell>
                          </TableRow>
                        )}
                        {filteredReviews.map((review) => {
                          const draft = draftFor(review);
                          const applicableParameters = applicableParametersFor(review);
                          const ratedParameters = applicableParameters.filter((parameter) => (
                            draft.parameterRatings?.[parameter.id] !== undefined
                            && draft.parameterRatings?.[parameter.id] !== ""
                          )).length;

                          return (
                            <TableRow key={review.id} className="group h-[84px]" data-testid={`performance-review-${review.id}`}>
                              <TableCell className="py-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-primary/10 text-sm font-bold text-primary">
                                    {(review.employee?.name || "E").split(" ").map((part) => part[0]).slice(0, 2).join("")}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="truncate text-sm font-semibold text-foreground">{review.employee?.name}</div>
                                    <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                      {review.employee?.designation || "Employee"} / {review.employee?.department || "Unassigned"}
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell><StatusBadge status={statusTone(review.status)} /></TableCell>
                              <TableCell>
                                <div className="text-base font-bold text-foreground">{review.managerRating != null ? review.managerRating : "-"}</div>
                                <div className="mt-0.5 text-xs text-muted-foreground">out of 5</div>
                              </TableCell>
                              <TableCell className="min-w-[220px]">
                                <div className="flex items-center justify-between gap-3 text-xs">
                                  <span className="font-medium text-foreground">{ratedParameters} of {applicableParameters.length} parameters</span>
                                  <span className="text-muted-foreground">{review.averageWindow?.label}: {review.rollingAverage || 0}</span>
                                </div>
                                <Progress value={applicableParameters.length ? (ratedParameters / applicableParameters.length) * 100 : 0} className="mt-2 h-1.5" />
                                <div className="mt-1.5 text-xs text-muted-foreground">Manager: {review.managerName || "Unassigned"}</div>
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant={review.canEvaluate && review.status === "Pending" ? "default" : "outline"}
                                  size="sm"
                                  onClick={() => openEvaluation(review)}
                                >
                                  {review.canEvaluate ? (review.status === "Pending" ? "Evaluate" : "Open") : "View"}
                                  <ChevronRight />
                                </Button>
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
        )}

        {canReviewTeam && (
          <TabsContent value="summary" className="mt-5">
            <Card className="border-border rounded-xl">
              <CardHeader><CardTitle className="font-display text-base">Department rating summary</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={departmentData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="department" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <YAxis domain={[0, 5]} stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="average" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {isPeople && (
          <TabsContent value="parameters" className="mt-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_1fr]">
              <Card className="border-border rounded-xl">
                <CardHeader><CardTitle className="font-display text-base">{editingParameterId ? "Edit parameter" : "Add parameter"}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <Input value={parameterForm.name} onChange={(event) => setParameterForm({ ...parameterForm, name: event.target.value })} placeholder="Parameter name" />
                  <Input value={parameterForm.department} onChange={(event) => setParameterForm({ ...parameterForm, department: event.target.value })} placeholder="Department, or blank for all" />
                  <Input type="number" step="0.01" min="0" value={parameterForm.weight} onChange={(event) => setParameterForm({ ...parameterForm, weight: event.target.value })} placeholder="Weight" />
                  <Textarea rows={3} value={parameterForm.description} onChange={(event) => setParameterForm({ ...parameterForm, description: event.target.value })} placeholder="Description" />
                  <div className="flex gap-2">
                    <Button onClick={saveParameter} disabled={busy || !parameterForm.name.trim()}>{editingParameterId ? "Update parameter" : "Add parameter"}</Button>
                    {editingParameterId && <Button variant="outline" onClick={() => { setEditingParameterId(null); setParameterForm(emptyParameterForm); }}>Cancel</Button>}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border rounded-xl">
                <CardHeader><CardTitle className="font-display text-base">Department parameters</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {!parameters.length && <p className="text-sm text-muted-foreground">No parameters configured yet.</p>}
                  {parameters.map((parameter) => (
                    <div key={parameter.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
                      <div>
                        <div className="text-sm font-medium">{parameter.name}</div>
                        <div className="text-xs text-muted-foreground">{parameter.department} / weight {parameter.weight}</div>
                        {parameter.description && <div className="mt-1 text-xs text-muted-foreground">{parameter.description}</div>}
                      </div>
                      <Button variant="outline" size="sm" onClick={() => editParameter(parameter)}>Edit</Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

      </Tabs>

      <Dialog open={Boolean(evaluationReview)} onOpenChange={(open) => !open && setEvaluationReview(null)}>
        {evaluationReview && (() => {
          const draft = draftFor(evaluationReview);
          const applicableParameters = applicableParametersFor(evaluationReview);
          const calculatedScore = calculatedScoreFor(evaluationReview);
          const ratedParameters = applicableParameters.filter((parameter) => (
            draft.parameterRatings?.[parameter.id] !== undefined
            && draft.parameterRatings?.[parameter.id] !== ""
          )).length;

          return (
            <DialogContent className="performance-evaluation-dialog gap-0 p-0">
              <DialogHeader className="border-b border-border/70 px-5 py-4 pr-14 sm:px-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-sm">
                      {(evaluationReview.employee?.name || "E").split(" ").map((part) => part[0]).slice(0, 2).join("")}
                    </div>
                    <div className="min-w-0">
                      <DialogTitle className="truncate">{evaluationReview.employee?.name}</DialogTitle>
                      <DialogDescription className="truncate">
                        {evaluationReview.employee?.designation || "Employee"} / {evaluationReview.employee?.department || "Unassigned"}
                      </DialogDescription>
                    </div>
                  </div>
                  <StatusBadge status={statusTone(evaluationReview.status)} />
                </div>
              </DialogHeader>

              <div className="performance-evaluation-body px-4 py-4 sm:px-6 sm:py-5">
                <div className="performance-evaluation-layout mx-auto w-full max-w-[1060px] gap-5">
                  <section className="overflow-hidden rounded-xl border border-border">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
                      <div>
                        <h3 className="text-sm font-bold text-foreground">Parameter ratings</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">Rate each applicable parameter from 0 to 5.</p>
                      </div>
                      <span className="text-xs font-semibold text-muted-foreground">{ratedParameters}/{applicableParameters.length} rated</span>
                    </div>
                    <div className="divide-y divide-border">
                      {applicableParameters.map((parameter) => (
                        <div key={parameter.id} className="performance-rating-row gap-3 px-4 py-3">
                          <div className="min-w-0">
                            <label htmlFor={`rating-${evaluationReview.id}-${parameter.id}`} className="text-sm font-semibold text-foreground">
                              {parameter.name}
                            </label>
                            {parameter.description && <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{parameter.description}</p>}
                          </div>
                          <div className="performance-rating-control h-11 overflow-hidden rounded-lg border border-input bg-card shadow-sm transition-all focus-within:border-primary/55 focus-within:ring-4 focus-within:ring-primary/15">
                            <input
                              id={`rating-${evaluationReview.id}-${parameter.id}`}
                              type="number"
                              min="0"
                              max="5"
                              step="0.01"
                              value={draft.parameterRatings?.[parameter.id] ?? ""}
                              onChange={(event) => updateParameterRating(evaluationReview.id, parameter.id, event.target.value)}
                              placeholder="0.00"
                              className="min-w-0 border-0 bg-transparent px-3 text-right text-sm font-bold text-foreground outline-none placeholder:text-muted-foreground/70"
                            />
                            <span className="flex items-center border-l border-border bg-muted/40 px-2.5 text-xs font-semibold text-muted-foreground">/5</span>
                          </div>
                        </div>
                      ))}
                      {!applicableParameters.length && (
                        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                          No active parameters are configured for this department.
                        </p>
                      )}
                    </div>
                    <div className="border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
                      Use 0 for Not Applicable. Zero ratings are excluded from the monthly score.
                    </div>
                  </section>

                  <aside className="space-y-4">
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-primary">Monthly score</p>
                          <div className="mt-2 flex items-end gap-1">
                            <span className="text-4xl font-bold leading-none text-foreground">{calculatedScore}</span>
                            <span className="pb-1 text-sm font-semibold text-muted-foreground">/ 5</span>
                          </div>
                        </div>
                        <div className="text-right text-xs text-muted-foreground">
                          <div className="font-semibold text-foreground">{ratedParameters}/{applicableParameters.length}</div>
                          <div>parameters rated</div>
                        </div>
                      </div>
                      <Progress value={(calculatedScore / 5) * 100} className="mt-4 h-2" />
                    </div>
                    <div className="rounded-xl border border-border p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Review details</p>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                        <div>
                          <dt className="text-xs text-muted-foreground">Review month</dt>
                          <dd className="mt-0.5 font-semibold text-foreground">{evaluationReview.reviewMonth || activeMonth?.name || "Current month"}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Reporting manager</dt>
                          <dd className="mt-0.5 font-semibold text-foreground">{evaluationReview.managerName || "Unassigned"}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">{evaluationReview.averageWindow?.label || "Rolling average"}</dt>
                          <dd className="mt-0.5 font-semibold text-foreground">{evaluationReview.rollingAverage || 0}/5</dd>
                        </div>
                      </dl>
                    </div>
                    <section className="rounded-xl border border-border p-4">
                      <div className="mb-4">
                        <h3 className="text-sm font-bold text-foreground">Evaluation feedback</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">Add concise, actionable feedback.</p>
                      </div>
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label htmlFor={`strengths-${evaluationReview.id}`} className="text-xs font-bold text-foreground">Strengths</label>
                          <Textarea className="min-h-[72px] leading-5" id={`strengths-${evaluationReview.id}`} rows={2} value={draft.strengths} onChange={(event) => updateManagerDraft(evaluationReview.id, { strengths: event.target.value })} placeholder="What went particularly well?" />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor={`improvements-${evaluationReview.id}`} className="text-xs font-bold text-foreground">Areas for improvement</label>
                          <Textarea className="min-h-[72px] leading-5" id={`improvements-${evaluationReview.id}`} rows={2} value={draft.improvementAreas} onChange={(event) => updateManagerDraft(evaluationReview.id, { improvementAreas: event.target.value })} placeholder="Where can performance improve?" />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor={`feedback-${evaluationReview.id}`} className="text-xs font-bold text-foreground">Feedback / remarks</label>
                          <Textarea className="min-h-[72px] leading-5" id={`feedback-${evaluationReview.id}`} rows={2} value={draft.managerFeedback} onChange={(event) => updateManagerDraft(evaluationReview.id, { managerFeedback: event.target.value })} placeholder="Add overall feedback and context." />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor={`actions-${evaluationReview.id}`} className="text-xs font-bold text-foreground">Action items</label>
                          <Textarea className="min-h-[72px] leading-5" id={`actions-${evaluationReview.id}`} rows={2} value={draft.actionItems} onChange={(event) => updateManagerDraft(evaluationReview.id, { actionItems: event.target.value })} placeholder="Define clear next steps." />
                        </div>
                      </div>
                    </section>
                  </aside>
                </div>
              </div>

              <DialogFooter className="flex-wrap border-t border-border/70 bg-card px-5 py-3 sm:px-6">
                {isPeople && <Button variant="outline" onClick={() => sendReminder(evaluationReview)} disabled={busy || !["Pending", "Draft", "Overdue"].includes(evaluationReview.status)}>Remind</Button>}
                {isPeople && <Button variant="outline" onClick={() => reopenReview(evaluationReview)} disabled={busy || !["Submitted", "Shared"].includes(evaluationReview.status)}>Reopen</Button>}
                {isPeople && <Button variant="outline" onClick={() => shareReview(evaluationReview)} disabled={busy || evaluationReview.status !== "Submitted"}>Share feedback</Button>}
                {evaluationReview.canEvaluate && <Button variant="outline" onClick={() => saveDraft(evaluationReview)} disabled={busy}>Save draft</Button>}
                {evaluationReview.canEvaluate && <Button onClick={() => submitManager(evaluationReview)} disabled={busy || !applicableParameters.length}>Submit evaluation</Button>}
              </DialogFooter>
            </DialogContent>
          );
        })()}
      </Dialog>
    </div>
  );
}

function Metric({ label, value, small }) {
  return (
    <div className="rounded-md border border-border bg-muted/25 p-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={small ? "mt-1 text-sm font-semibold" : "mt-1 text-2xl font-bold"}>{value}</div>
    </div>
  );
}

function FeedbackBlock({ title, value }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3 text-sm">
      <div className="font-medium">{title}</div>
      <p className="mt-1 text-muted-foreground">{value || "Not shared yet."}</p>
    </div>
  );
}
