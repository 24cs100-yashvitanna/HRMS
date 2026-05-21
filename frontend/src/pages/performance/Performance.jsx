import { Star, Target, TrendingUp, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

import { PERFORMANCE, GOALS, REVIEW_CYCLE, KPI_CATEGORIES } from "@/mock-data";
import { initials } from "@/utils/format";

export default function Performance() {
  const avgScore = (PERFORMANCE.reduce((s, p) => s + p.score, 0) / PERFORMANCE.length).toFixed(2);
  const top = PERFORMANCE.slice().sort((a, b) => b.score - a.score)[0];
  const goalsOnTrack = GOALS.filter(g => g.status === "On Track" || g.status === "Completed").length;

  const radarData = KPI_CATEGORIES.map((c, i) => ({
    category: c,
    Team: 3.6 + (i % 3) * 0.3,
    Top: 4.3 + (i % 2) * 0.2,
  }));

  return (
    <div className="space-y-6" data-testid="performance-page">
      <div>
        <p className="overline">Performance · Q1 2026 cycle</p>
        <h2 className="font-display text-3xl font-semibold tracking-tight mt-1">Performance management</h2>
        <p className="text-sm text-muted-foreground mt-1">Track KPIs, goals and conduct fair, structured reviews.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Avg team score" value={avgScore} hint="out of 5.00" icon={Star} accent="success" testId="perf-kpi-score" />
        <StatCard label="Goals on track" value={`${goalsOnTrack}/${GOALS.length}`} hint="Q1 OKRs" icon={Target} accent="primary" testId="perf-kpi-goals" />
        <StatCard label="Reviews complete" value="22/47" hint="manager phase" icon={ClipboardCheck} accent="accent" testId="perf-kpi-rev" />
        <StatCard label="Top performer" value={top?.score.toFixed(1)} hint={top?.employee} icon={TrendingUp} accent="warning" testId="perf-kpi-top" />
      </div>

      <Tabs defaultValue="dashboard">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="dashboard" data-testid="perf-tab-dash">Dashboard</TabsTrigger>
          <TabsTrigger value="goals" data-testid="perf-tab-goals">Goals</TabsTrigger>
          <TabsTrigger value="reviews" data-testid="perf-tab-rev">Reviews</TabsTrigger>
          <TabsTrigger value="cycle" data-testid="perf-tab-cyc">Review cycle</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="mt-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">KPI balance · Team vs Top performer</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={320}>
                  <RadarChart data={radarData} outerRadius="75%">
                    <PolarGrid stroke="hsl(var(--border))" />
                    <PolarAngleAxis dataKey="category" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <PolarRadiusAxis angle={90} stroke="hsl(var(--muted-foreground))" fontSize={10} />
                    <Radar dataKey="Team" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.25} />
                    <Radar dataKey="Top" stroke="hsl(var(--chart-2))" fill="hsl(var(--chart-2))" fillOpacity={0.15} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  </RadarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Performance leaderboard</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {PERFORMANCE.slice().sort((a,b)=>b.score-a.score).slice(0,6).map((p, i) => (
                  <div key={p.employeeId} className="flex items-center gap-3" data-testid={`leader-${p.employeeId}`}>
                    <div className="w-6 font-mono text-xs text-muted-foreground">{String(i+1).padStart(2,'0')}</div>
                    <Avatar className="h-9 w-9"><AvatarImage src={p.avatar} /><AvatarFallback>{initials(p.employee)}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{p.employee}</div>
                      <div className="text-xs text-muted-foreground truncate">{p.title}</div>
                    </div>
                    <div className="font-display font-semibold">{p.score.toFixed(1)}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">All team scores</CardTitle></CardHeader>
            <CardContent>
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Goals</TableHead>
                    <TableHead>Rating</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PERFORMANCE.slice(0, 12).map(p => (
                    <TableRow key={p.employeeId}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8"><AvatarImage src={p.avatar} /><AvatarFallback>{initials(p.employee)}</AvatarFallback></Avatar>
                          <span className="font-medium text-sm">{p.employee}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{p.department}</TableCell>
                      <TableCell className="font-mono text-sm">{p.score.toFixed(1)} / 5</TableCell>
                      <TableCell className="text-sm">{p.goalsCompleted}/{p.goalsTotal}</TableCell>
                      <TableCell><StatusBadge status={p.rating} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="goals" className="mt-5 space-y-3">
          {GOALS.map(g => (
            <Card key={g.id} className="border-border rounded-xl shadow-none" data-testid={`goal-${g.id}`}>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-display font-semibold">{g.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">Owner: {g.owner} · {g.quarter} · Due {g.dueDate}</div>
                  </div>
                  <StatusBadge status={g.status} />
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-semibold">{g.progress}%</span>
                  </div>
                  <Progress value={g.progress} className="h-2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="reviews" className="mt-5">
          <Card className="border-border rounded-xl shadow-none max-w-2xl">
            <CardHeader>
              <CardTitle className="font-display text-base">Quarterly review · Q1 2026</CardTitle>
              <p className="text-xs text-muted-foreground">Provide concrete feedback grounded in observations.</p>
            </CardHeader>
            <CardContent className="space-y-5">
              {["Strengths & wins this quarter", "Areas for growth", "Goals for next quarter"].map((label, i) => (
                <div key={label} className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
                  <Textarea rows={3} placeholder="Be specific. Use examples." data-testid={`review-${i}`} />
                </div>
              ))}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Overall rating</label>
                <div className="flex items-center gap-2">
                  {["Needs Improvement", "Meets", "Exceeds", "Outstanding"].map(r => (
                    <button key={r} className="px-3 py-1.5 text-xs font-medium rounded border border-border hover:border-accent hover:text-accent transition-colors" data-testid={`rating-${r}`}>{r}</button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline">Save draft</Button>
                <Button onClick={() => toast.success("Review submitted")} data-testid="submit-review">Submit review</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cycle" className="mt-5">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Review cycle progress</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              {REVIEW_CYCLE.map(c => (
                <div key={c.phase}>
                  <div className="flex justify-between text-sm">
                    <div>
                      <div className="font-medium">{c.phase}</div>
                      <div className="text-xs text-muted-foreground">Due {c.deadline}</div>
                    </div>
                    <div className="font-mono">{c.complete} / {c.total}</div>
                  </div>
                  <Progress value={(c.complete / c.total) * 100} className="h-2 mt-2" />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
