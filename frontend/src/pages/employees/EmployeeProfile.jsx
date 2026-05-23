import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Phone, MapPin, Calendar, Briefcase, Building, Users, FileText, Activity, Download, Edit3 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";

import { employeeService } from "@/services/employeeService";
import { usePeopleStore } from "@/store/peopleStore";
import { getDirectReports, getReportingPath } from "@/utils/hierarchy";
import { initials, formatCurrency, formatDate } from "@/utils/format";

const EMPLOYEES = employeeService.getEmployees();

const DOCUMENTS = [
  { name: "Offer Letter.pdf", size: "224 KB", date: "2024-01-15", type: "Onboarding" },
  { name: "ID Verification.pdf", size: "1.2 MB", date: "2024-01-15", type: "Compliance" },
  { name: "Tax Form W4.pdf", size: "112 KB", date: "2024-01-16", type: "Tax" },
  { name: "NDA — Signed.pdf", size: "180 KB", date: "2024-01-15", type: "Legal" },
  { name: "Performance Review Q4.pdf", size: "340 KB", date: "2025-12-20", type: "Review" },
];

const TIMELINE = [
  { date: "2026-02-08", event: "Submitted Q1 self-assessment", type: "review" },
  { date: "2026-01-22", event: "Promoted to Senior Engineer", type: "promotion" },
  { date: "2025-12-15", event: "Completed Q4 performance review", type: "review" },
  { date: "2025-09-04", event: "Took 5 days annual leave", type: "leave" },
  { date: "2024-01-15", event: "Joined Futurrizon HR", type: "milestone" },
];

export default function EmployeeProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const employees = usePeopleStore((s) => s.employees);
  const e = employees.find(x => x.id === id) || EMPLOYEES[0];
  const manager = e.reportingManagerId ? employees.find((employee) => employee.id === e.reportingManagerId) : null;
  const directReports = getDirectReports(employees, e);
  const reportingPath = getReportingPath(employees, e);

  return (
    <div className="space-y-6" data-testid="employee-profile-page">
      <Link to="/employees" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to employees
      </Link>

      {/* Header card */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex flex-wrap items-start gap-5 justify-between">
          <div className="flex items-start gap-5 flex-1 min-w-0">
            <Avatar className="h-20 w-20 ring-2 ring-border">
              <AvatarImage src={e.avatar} />
              <AvatarFallback className="text-xl">{initials(e.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-2xl font-semibold tracking-tight">{e.name}</h2>
                <StatusBadge status={e.status} />
              </div>
              <div className="text-sm text-muted-foreground mt-1">{e.title} · {e.department}</div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {e.email}</span>
                <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {e.phone}</span>
                <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {e.location}</span>
                <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Joined {formatDate(e.joinedAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" data-testid="profile-message-btn">Message</Button>
            <Button data-testid="profile-edit-btn"><Edit3 className="h-4 w-4 mr-1.5" /> Edit</Button>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="documents" data-testid="tab-documents">Documents</TabsTrigger>
          <TabsTrigger value="timeline" data-testid="tab-timeline">Timeline</TabsTrigger>
          <TabsTrigger value="compensation" data-testid="tab-comp">Compensation</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Personal & employment</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                {[
                  ["Employee ID", e.code],
                  ["Department", e.department],
                  ["Title", e.title],
                  ["Employment type", e.employmentType],
                  ["Manager", manager?.name || e.manager],
                  ["Reports to chain", reportingPath.length ? reportingPath.map((item) => item.name).join(" → ") : "—"],
                  ["Location", e.location],
                  ["Date of birth", formatDate(e.birthday)],
                  ["Joined", formatDate(e.joinedAt)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div>
                    <div className="font-medium mt-0.5">{v}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Skills</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(e.skills?.length ? e.skills : ["Communication", "Leadership", "Strategy"]).map(s => (
                  <Badge key={s} variant="secondary" className="bg-muted">{s}</Badge>
                ))}
              </CardContent>
              <Separator />
              <CardHeader><CardTitle className="font-display text-base">Quick stats</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Leave balance</span><span className="font-semibold">13 / 24 days</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Performance rating</span><span className="font-semibold">4.6 / 5.0</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Goals on track</span><span className="font-semibold">4 / 6</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tenure</span><span className="font-semibold">2 yrs 1 mo</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Direct reports</span><span className="font-semibold">{directReports.length}</span></div>
              </CardContent>
            </Card>

            {directReports.length > 0 && (
              <Card className="border-border rounded-xl shadow-none lg:col-span-3">
                <CardHeader><CardTitle className="font-display text-base">Reporting hierarchy</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Direct reports</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {directReports.map((report) => (
                        <Badge key={report.id} variant="secondary" className="bg-muted">{report.name}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Reporting chain</div>
                    <div className="mt-2 text-muted-foreground">{reportingPath.length ? reportingPath.map((item) => item.name).join(" → ") : "—"}</div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Documents</CardTitle>
              <Button variant="outline" size="sm" data-testid="docs-upload-btn">Upload</Button>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                {DOCUMENTS.map((d, i) => (
                  <div key={i} className="py-3 flex items-center gap-3" data-testid={`doc-${i}`}>
                    <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{d.name}</div>
                      <div className="text-xs text-muted-foreground">{d.type} · {d.size} · {formatDate(d.date)}</div>
                    </div>
                    <Button variant="ghost" size="icon"><Download className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Activity timeline</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative border-l border-border pl-6 space-y-6">
                {TIMELINE.map((t, i) => (
                  <li key={i} className="relative" data-testid={`timeline-${i}`}>
                    <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full bg-accent ring-4 ring-background" />
                    <div className="text-xs text-muted-foreground">{formatDate(t.date)}</div>
                    <div className="text-sm font-medium mt-0.5">{t.event}</div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="compensation">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Compensation summary</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 text-sm">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Annual salary</div>
                <div className="kpi-number mt-1">{formatCurrency(e.salary)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Monthly gross</div>
                <div className="kpi-number mt-1">{formatCurrency(e.salary / 12)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Last bonus</div>
                <div className="kpi-number mt-1">{formatCurrency(e.salary * 0.08)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Next review</div>
                <div className="kpi-number mt-1">Mar 31</div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
