import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { ClipboardCheck, Clock, Star, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

const emptyCycleForm = {
  name: "",
  periodStart: "",
  periodEnd: "",
};

const ratingOptions = [1, 2, 3, 4, 5];

const statusTone = (status) => {
  if (status === "Completed") return "Completed";
  if (status === "Manager Submitted" || status === "Self Submitted") return "On Track";
  return "Pending";
};

export default function Performance() {
  const user = useAuthStore((state) => state.user);
  const isPeople = user?.role === "admin" || user?.role === "hr";
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selectedCycleId, setSelectedCycleId] = useState("");
  const [cycleForm, setCycleForm] = useState(emptyCycleForm);
  const [selfDraft, setSelfDraft] = useState({ selfRating: "", selfAssessment: "" });
  const [managerDrafts, setManagerDrafts] = useState({});

  const loadPerformance = async (cycleId = selectedCycleId) => {
    setLoading(true);
    try {
      const data = await performanceService.fetchPerformance(cycleId || undefined);
      setPerformance(data);
      setSelectedCycleId(String(data?.activeCycle?.id || ""));
      setSelfDraft({
        selfRating: data?.me?.selfRating || "",
        selfAssessment: data?.me?.selfAssessment || "",
      });
    } catch (error) {
      toast.error("Unable to load performance reviews", { description: getApiErrorMessage(error) });
      setPerformance(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerformance("");
  }, []);

  const activeCycle = performance?.activeCycle;
  const summary = performance?.summary || { total: 0, submitted: 0, pending: 0, completed: 0, averageRating: 0 };
  const reviews = performance?.reviews || [];
  const selfReview = performance?.me;
  const canReviewTeam = isPeople || reviews.length > 0;
  const defaultTab = selfReview ? "self" : canReviewTeam ? "team" : "cycles";

  const departmentData = useMemo(() => {
    const byDept = new Map();
    reviews.forEach((review) => {
      const department = review.employee?.department || "Unassigned";
      const rating = review.managerRating || review.selfRating || 0;
      const row = byDept.get(department) || { department, total: 0, count: 0 };
      if (rating) {
        row.total += rating;
        row.count += 1;
      }
      byDept.set(department, row);
    });

    return Array.from(byDept.values()).map((row) => ({
      department: row.department,
      average: row.count ? Number((row.total / row.count).toFixed(1)) : 0,
    }));
  }, [reviews]);

  const submitSelf = async () => {
    if (!selfReview?.id) return;
    setBusy(true);
    try {
      await performanceService.submitSelfAssessment(selfReview.id, selfDraft);
      toast.success("Self-assessment submitted");
      await loadPerformance();
    } catch (error) {
      toast.error("Unable to submit self-assessment", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const updateManagerDraft = (reviewId, patch) => {
    setManagerDrafts((current) => ({
      ...current,
      [reviewId]: {
        managerRating: current[reviewId]?.managerRating || "",
        managerAssessment: current[reviewId]?.managerAssessment || "",
        managerFeedback: current[reviewId]?.managerFeedback || "",
        ...patch,
      },
    }));
  };

  const submitManager = async (review) => {
    const draft = managerDrafts[review.id] || {
      managerRating: review.managerRating || "",
      managerAssessment: review.managerAssessment || "",
      managerFeedback: review.managerFeedback || "",
    };

    setBusy(true);
    try {
      await performanceService.submitManagerAssessment(review.id, draft);
      toast.success("Manager assessment submitted", { description: review.employee?.name });
      await loadPerformance();
    } catch (error) {
      toast.error("Unable to submit manager assessment", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const createCycle = async () => {
    setBusy(true);
    try {
      await performanceService.createCycle(cycleForm);
      setCycleForm(emptyCycleForm);
      toast.success("Review cycle created");
      await loadPerformance("");
    } catch (error) {
      toast.error("Unable to create review cycle", { description: getApiErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const selectCycle = async (event) => {
    const cycleId = event.target.value;
    setSelectedCycleId(cycleId);
    await loadPerformance(cycleId);
  };

  return (
    <div className="space-y-6" data-testid="performance-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Performance · Review cycles</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Performance Management</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Self-assessments, manager reviews, status tracking, and lightweight feedback.
          </p>
        </div>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={selectedCycleId}
          onChange={selectCycle}
          disabled={loading || !performance?.cycles?.length}
          data-testid="performance-cycle-select"
        >
          {(performance?.cycles || []).map((cycle) => (
            <option key={cycle.id} value={cycle.id}>{cycle.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Reviews" value={summary.total} hint={activeCycle?.name || "active cycle"} icon={Users} accent="primary" testId="perf-kpi-total" />
        <StatCard label="Submitted" value={summary.submitted} hint={`${summary.pending} pending`} icon={ClipboardCheck} accent="success" testId="perf-kpi-submitted" />
        <StatCard label="Completed" value={summary.completed} hint="finalized reviews" icon={Clock} accent="accent" testId="perf-kpi-completed" />
        <StatCard label="Avg rating" value={summary.averageRating || 0} hint="manager/self average" icon={Star} accent="warning" testId="perf-kpi-rating" />
      </div>

      {activeCycle && (
        <Card className="border-border rounded-xl shadow-none">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium">{activeCycle.name}</div>
              <div className="text-xs text-muted-foreground">
                {formatDate(activeCycle.periodStart)} to {formatDate(activeCycle.periodEnd)}
              </div>
            </div>
            <div className="w-full sm:w-64">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">Completion</span>
                <span>{summary.total ? Math.round((summary.completed / summary.total) * 100) : 0}%</span>
              </div>
              <Progress value={summary.total ? (summary.completed / summary.total) * 100 : 0} className="h-2" />
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue={defaultTab}>
        <TabsList className="bg-muted/50 flex flex-wrap h-auto">
          {selfReview && <TabsTrigger value="self">Self-assessment</TabsTrigger>}
          {canReviewTeam && <TabsTrigger value="team">{isPeople ? "All reviews" : "Team reviews"}</TabsTrigger>}
          {canReviewTeam && <TabsTrigger value="summary">Summary</TabsTrigger>}
          {isPeople && <TabsTrigger value="cycles">Cycles</TabsTrigger>}
        </TabsList>

        {selfReview && (
          <TabsContent value="self" className="mt-5">
            <Card className="border-border rounded-xl shadow-none">
              <CardHeader>
                <CardTitle className="font-display text-base">My self-assessment</CardTitle>
                <p className="text-xs text-muted-foreground">Status: {selfReview.status}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-3">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rating</label>
                    <select
                      className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={selfDraft.selfRating}
                      onChange={(event) => setSelfDraft({ ...selfDraft, selfRating: event.target.value })}
                    >
                      <option value="">Select rating</option>
                      {ratingOptions.map((rating) => <option key={rating} value={rating}>{rating}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Self-assessment</label>
                    <Textarea
                      className="mt-1"
                      rows={5}
                      value={selfDraft.selfAssessment}
                      onChange={(event) => setSelfDraft({ ...selfDraft, selfAssessment: event.target.value })}
                      placeholder="Summarize outcomes, strengths, blockers, and support needed."
                    />
                  </div>
                </div>
                {selfReview.managerFeedback && (
                  <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
                    <div className="font-medium">Manager feedback</div>
                    <p className="text-muted-foreground mt-1">{selfReview.managerFeedback}</p>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button onClick={submitSelf} disabled={busy}>Submit self-assessment</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {canReviewTeam && (
          <TabsContent value="team" className="mt-5">
            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">{isPeople ? "Company reviews" : "Team reviews"}</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Self</TableHead>
                      <TableHead>Manager review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!reviews.length && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                          {loading ? "Loading reviews..." : "No reviews visible for this cycle."}
                        </TableCell>
                      </TableRow>
                    )}
                    {reviews.map((review) => {
                      const draft = managerDrafts[review.id] || review;

                      return (
                        <TableRow key={review.id} data-testid={`performance-review-${review.id}`}>
                          <TableCell>
                            <div className="font-medium text-sm">{review.employee?.name}</div>
                            <div className="text-xs text-muted-foreground">{review.employee?.designation || "Employee"} · {review.employee?.department || "Unassigned"}</div>
                            <div className="text-xs text-muted-foreground">Manager: {review.managerName || "Unassigned"}</div>
                          </TableCell>
                          <TableCell><StatusBadge status={statusTone(review.status)} /></TableCell>
                          <TableCell className="min-w-[220px]">
                            <div className="text-sm">{review.selfRating ? `${review.selfRating}/5` : "Not submitted"}</div>
                            <div className="text-xs text-muted-foreground line-clamp-3">{review.selfAssessment || "No self-assessment yet."}</div>
                          </TableCell>
                          <TableCell className="min-w-[320px] space-y-2">
                            <div className="grid grid-cols-[96px_1fr] gap-2">
                              <select
                                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                                value={draft.managerRating || ""}
                                onChange={(event) => updateManagerDraft(review.id, { managerRating: event.target.value })}
                              >
                                <option value="">Rating</option>
                                {ratingOptions.map((rating) => <option key={rating} value={rating}>{rating}</option>)}
                              </select>
                              <Input
                                value={draft.managerAssessment || ""}
                                onChange={(event) => updateManagerDraft(review.id, { managerAssessment: event.target.value })}
                                placeholder="Assessment summary"
                              />
                            </div>
                            <Textarea
                              rows={2}
                              value={draft.managerFeedback || ""}
                              onChange={(event) => updateManagerDraft(review.id, { managerFeedback: event.target.value })}
                              placeholder="Feedback for employee"
                            />
                            <div className="flex justify-end">
                              <Button size="sm" onClick={() => submitManager(review)} disabled={busy}>Submit manager review</Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {canReviewTeam && (
          <TabsContent value="summary" className="mt-5">
            <Card className="border-border rounded-xl shadow-none">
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
          <TabsContent value="cycles" className="mt-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border-border rounded-xl shadow-none">
                <CardHeader><CardTitle className="font-display text-base">Create review cycle</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <Input value={cycleForm.name} onChange={(event) => setCycleForm({ ...cycleForm, name: event.target.value })} placeholder="Cycle name" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input type="date" value={cycleForm.periodStart} onChange={(event) => setCycleForm({ ...cycleForm, periodStart: event.target.value })} />
                    <Input type="date" value={cycleForm.periodEnd} onChange={(event) => setCycleForm({ ...cycleForm, periodEnd: event.target.value })} />
                  </div>
                  <Button onClick={createCycle} disabled={busy || !cycleForm.name || !cycleForm.periodStart || !cycleForm.periodEnd}>Create cycle</Button>
                </CardContent>
              </Card>

              <Card className="border-border rounded-xl shadow-none">
                <CardHeader><CardTitle className="font-display text-base">Existing cycles</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {(performance?.cycles || []).map((cycle) => (
                    <div key={cycle.id} className="flex items-center justify-between rounded-md border border-border p-3">
                      <div>
                        <div className="text-sm font-medium">{cycle.name}</div>
                        <div className="text-xs text-muted-foreground">{formatDate(cycle.periodStart)} to {formatDate(cycle.periodEnd)}</div>
                      </div>
                      <StatusBadge status={cycle.status === "Closed" ? "Completed" : "Active"} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
