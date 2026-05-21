import { useState } from "react";
import { Plus, Search, Briefcase, Calendar, MapPin, Star, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";

import {
  BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";

import { JOBS, CANDIDATES, PIPELINE_STAGES, INTERVIEWS, HIRING_FUNNEL } from "@/mock-data";
import { initials, formatDate } from "@/utils/format";

export default function Recruitment() {
  const [search, setSearch] = useState("");

  const open = JOBS.filter(j => j.status === "Open").length;
  const totalApplicants = JOBS.reduce((s, j) => s + j.applicants, 0);

  return (
    <div className="space-y-6" data-testid="recruitment-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Hiring · Q1 2026</p>
          <h2 className="font-display text-3xl font-semibold tracking-tight mt-1">Recruitment</h2>
          <p className="text-sm text-muted-foreground mt-1">Track jobs, candidates and interviews in one streamlined pipeline.</p>
        </div>
        <Button data-testid="recruit-post-btn"><Plus className="h-4 w-4 mr-1.5" /> Post a job</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Open positions" value={open} hint="across all departments" icon={Briefcase} accent="primary" testId="r-kpi-open" />
        <StatCard label="Active candidates" value={CANDIDATES.length} hint="in pipeline" icon={Users} accent="accent" testId="r-kpi-cand" />
        <StatCard label="Interviews this week" value={INTERVIEWS.length} hint="5 scheduled" icon={Calendar} accent="success" testId="r-kpi-int" />
        <StatCard label="Total applicants" value={totalApplicants} hint="all open roles" icon={Star} accent="warning" testId="r-kpi-app" />
      </div>

      <Tabs defaultValue="pipeline">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="pipeline" data-testid="rec-tab-pipe">Pipeline</TabsTrigger>
          <TabsTrigger value="jobs" data-testid="rec-tab-jobs">Jobs</TabsTrigger>
          <TabsTrigger value="interviews" data-testid="rec-tab-int">Interviews</TabsTrigger>
          <TabsTrigger value="funnel" data-testid="rec-tab-fun">Funnel</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="mt-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {PIPELINE_STAGES.map(stage => {
              const cards = CANDIDATES.filter(c => c.stage === stage.id);
              return (
                <div key={stage.id} className="bg-muted/40 rounded-xl border border-border p-3 min-h-[300px]" data-testid={`stage-${stage.id}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: stage.color }} />
                      <span className="text-xs font-semibold uppercase tracking-wider">{stage.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground bg-card border border-border rounded-full px-2 py-0.5">{cards.length}</span>
                  </div>
                  <div className="space-y-2">
                    {cards.slice(0, 6).map(c => (
                      <div key={c.id} className="bg-card border border-border rounded-md p-3 hover:shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-7 w-7"><AvatarImage src={c.avatar} /><AvatarFallback>{initials(c.name)}</AvatarFallback></Avatar>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium truncate">{c.name}</div>
                            <div className="text-[11px] text-muted-foreground truncate">{c.jobTitle}</div>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{c.location}</span>
                          <span className="flex items-center gap-0.5"><Star className="h-3 w-3 fill-accent text-accent" /> {c.rating}</span>
                        </div>
                      </div>
                    ))}
                    {cards.length === 0 && <div className="text-xs text-muted-foreground text-center py-6">No candidates</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="jobs" className="mt-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {JOBS.map(j => (
              <Card key={j.id} className="border-border rounded-xl shadow-none hover:-translate-y-0.5 hover:shadow-sm transition-all" data-testid={`job-${j.id}`}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-display text-base font-semibold leading-tight">{j.title}</div>
                      <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
                        <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" /> {j.department}</span>
                        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {j.location}</span>
                      </div>
                    </div>
                    <StatusBadge status={j.status} />
                  </div>
                  <div className="mt-4 flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="bg-muted">{j.type}</Badge>
                    <Badge variant="secondary" className="bg-muted">{j.openings} opening{j.openings > 1 ? 's' : ''}</Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{j.applicants} applicants</span>
                    <span>Posted {formatDate(j.posted)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="interviews" className="mt-5">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Upcoming interviews</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
              {INTERVIEWS.map(i => (
                <div key={i.id} className="py-4 flex items-center gap-4" data-testid={`interview-${i.id}`}>
                  <div className="h-12 w-12 rounded-md bg-muted flex flex-col items-center justify-center shrink-0">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground">{new Date(i.date).toLocaleString("en", { month: "short" })}</span>
                    <span className="font-display font-semibold text-lg leading-none">{new Date(i.date).getDate()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{i.candidate}</div>
                    <div className="text-xs text-muted-foreground">{i.job} · {i.round}</div>
                    <div className="text-xs text-muted-foreground mt-1">{i.time} · {i.type} · {i.panel.join(", ")}</div>
                  </div>
                  <Badge variant="secondary" className="bg-muted">{i.type}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="funnel" className="mt-5">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Hiring funnel · Q1 2026</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={HIRING_FUNNEL} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis type="category" dataKey="stage" stroke="hsl(var(--muted-foreground))" fontSize={11} width={90} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="count" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
