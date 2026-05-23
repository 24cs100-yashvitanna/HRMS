import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { useAuthStore, isManager } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { canAccessTeamTools } from "@/utils/hierarchy";

const DYNAMIC_PARAMS_DEFAULT = [
  { id: 'quality', label: 'Quality of Work' },
  { id: 'timeliness', label: 'Timeliness' },
  { id: 'collaboration', label: 'Collaboration' },
  { id: 'initiative', label: 'Initiative' },
];

// realistic dummy employees with history (month string, scores object)
const INITIAL_EMPLOYEES = [
  {
    id: 'E1001', name: 'Asha Mehta', department: 'Engineering', manager: 'Ravi Kumar', experienceYears: 3.2,
    history: [
      { month: '2026-02', scores: { quality: 4, timeliness: 4, collaboration: 4, initiative: 3 }, comments: 'Solid delivery' },
      { month: '2026-03', scores: { quality: 5, timeliness: 4, collaboration: 4, initiative: 4 }, comments: 'Great sprint' },
    ],
  },
  {
    id: 'E1002', name: 'Rahul Singh', department: 'Engineering', manager: 'Ravi Kumar', experienceYears: 1.3,
    history: [
      { month: '2026-02', scores: { quality: 0, timeliness: 3, collaboration: 3, initiative: 2 }, comments: 'NA for quality' },
    ],
  },
  {
    id: 'E2001', name: 'Priya Nair', department: 'HR', manager: 'Sunita Rao', experienceYears: 2.6,
    history: [
      { month: '2026-01', scores: { quality: 4, timeliness: 4, collaboration: 5, initiative: 4 }, comments: 'Consistent' },
    ],
  },
];

function avgExcludingZeros(values) {
  const filtered = values.filter(v => v !== 0 && v != null);
  if (filtered.length === 0) return 0;
  return filtered.reduce((s, v) => s + v, 0) / filtered.length;
}

function periodMonthsForEmployee(expYears) {
  return expYears > 2 ? 3 : 6; // quarterly for >2 years, half-yearly for <2 years
}

export default function Performance() {
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [params, setParams] = useState(DYNAMIC_PARAMS_DEFAULT);
  const [selectedDept, setSelectedDept] = useState('All');
  const [activeMonth] = useState('2026-04');
  const [drafts, setDrafts] = useState({});
  const [reminded, setReminded] = useState({});
  const user = useAuthStore(state => state.user);
  const userIsManager = isManager(user);
  const isHRorAdmin = user?.role === 'hr' || user?.role === 'admin';
  const peopleEmployees = usePeopleStore((state) => state.employees);
  const canManageTeam = canAccessTeamTools(user, peopleEmployees);
  const userCanEvaluate = userIsManager && canManageTeam;

  const departments = useMemo(() => ['All', ...Array.from(new Set(employees.map(e => e.department)))], [employees]);

  // aggregated averages per department (current month average excluding 0)
  const deptAverages = useMemo(() => {
    const map = {};
    employees.forEach(emp => {
      const latest = emp.history.find(h => h.month === activeMonth);
      const score = latest ? avgExcludingZeros(Object.values(latest.scores)) : 0;
      map[emp.department] = map[emp.department] || { total: 0, count: 0 };
      if (score > 0) { map[emp.department].total += score; map[emp.department].count += 1; }
    });
    return Object.keys(map).map(dep => ({ department: dep, avg: map[dep].count ? +(map[dep].total / map[dep].count).toFixed(2) : 0 }));
  }, [employees, activeMonth]);

  function handleParamAdd(label) {
    if (!label) return;
    setParams(p => [...p, { id: label.toLowerCase().replace(/\s+/g,'_'), label }]);
  }

  function saveDraft(empId, data) {
    setDrafts(d => ({ ...d, [empId]: data }));
    toast.success('Draft saved');
  }

  function submitEvaluation(empId) {
    const data = drafts[empId];
    if (!data) return toast.error('No evaluation to submit');
    // validate ratings 0-5
    const ratings = Object.values(data.scores || {});
    const invalid = ratings.some(r => r < 0 || r > 5 || r == null);
    if (invalid) return toast.error('Ratings must be between 0 and 5 (0 = N/A)');
    setEmployees(list => list.map(emp => emp.id === empId ? { ...emp, history: [{ month: activeMonth, scores: data.scores, comments: data.comments }, ...emp.history] } : emp));
    setDrafts(d => { const copy = { ...d }; delete copy[empId]; return copy; });
    toast.success('Evaluation submitted');
  }

  function sendReminder(empId) {
    setReminded(r => ({ ...r, [empId]: true }));
    toast.success('Reminder sent');
  }

  function computeAggregatedForPeriod(emp) {
    const months = periodMonthsForEmployee(emp.experienceYears);
    const lastN = emp.history.slice(0, months);
    // compute average excluding zeros across all params and months
    const scores = [];
    lastN.forEach(h => { Object.values(h.scores || {}).forEach(v => scores.push(v)); });
    return +(avgExcludingZeros(scores)).toFixed(2);
  }

  // For managers, show only their direct reports in the Monthly Evaluation form
  const filteredEmployees = useMemo(() => {
    const byDept = employees.filter(e => selectedDept === 'All' ? true : e.department === selectedDept);
    if (userCanEvaluate) {
      return byDept.filter(emp => emp.manager === user?.name);
    }
    if (isHRorAdmin) return byDept;
    // regular employees: show only themselves in forms (but forms hidden for regulars)
    return byDept.filter(emp => emp.id === user?.employeeId);
  }, [employees, selectedDept, user, userCanEvaluate, isHRorAdmin]);

  return (
    <div className="space-y-6" data-testid="performance-page">
      <div>
        <p className="overline">Performance · Monthly evaluations</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Performance Management — HR</h2>
        <p className="text-sm text-muted-foreground mt-1">Monthly manager evaluations, department-wise tracking, HR monitoring and history.</p>
      </div>

      <Tabs defaultValue={isHRorAdmin ? "hr-dashboard" : userCanEvaluate ? "monthly-form" : "history"}>
        <TabsList className="bg-muted/50">
          <TabsTrigger value="hr-dashboard">HR Dashboard</TabsTrigger>
          {userCanEvaluate && <TabsTrigger value="monthly-form">Monthly Evaluation</TabsTrigger>}
          <TabsTrigger value="history">Employee History</TabsTrigger>
          {isHRorAdmin && <TabsTrigger value="monitor">HR Monitoring</TabsTrigger>}
          <TabsTrigger value="cycle">Review Cycle</TabsTrigger>
          {isHRorAdmin && <TabsTrigger value="params">Parameter Management</TabsTrigger>}
          <TabsTrigger value="feedback">Feedback & Remarks</TabsTrigger>
        </TabsList>

        <TabsContent value="hr-dashboard" className="mt-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="p-4">
              <CardHeader>
                <CardTitle className="text-base">Department averages ({activeMonth})</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ height: 200 }}>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={deptAverages}>
                      <XAxis dataKey="department" />
                      <YAxis domain={[0,5]} />
                      <Tooltip />
                      <Bar dataKey="avg" fill="hsl(var(--accent))" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="p-4">
              <CardHeader><CardTitle className="text-base">Pending vs Submitted</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {filteredEmployees.map(emp => {
                    const has = emp.history.some(h => h.month === activeMonth);
                    return (
                      <div key={emp.id} className="flex items-center justify-between">
                        <div>
                          <div className="font-medium">{emp.name}</div>
                          <div className="text-xs text-muted-foreground">{emp.department} · {emp.manager}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          {has ? <Badge>Submitted</Badge> : <Badge variant="outline">Pending</Badge>}
                          {!has && <Button size="sm" onClick={() => sendReminder(emp.id)}>Remind</Button>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="p-4">
              <CardHeader><CardTitle className="text-base">Quick stats</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div>Employees: {employees.length}</div>
                  <div>Departments: {departments.length - 1}</div>
                  <div>Pending evaluations: {employees.filter(e => !e.history.find(h => h.month === activeMonth)).length}</div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="monthly-form" className="mt-5 space-y-4">
          {!userCanEvaluate ? (
            <Card>
              <CardHeader><CardTitle>Access restricted</CardTitle></CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">Monthly evaluations can only be performed by reporting managers with direct reports. If you are a manager, ensure your team hierarchy is assigned in your profile.</div>
              </CardContent>
            </Card>
          ) : (<React.Fragment>
          <div className="flex items-center gap-3">
            <label className="text-sm">Department</label>
            <Select onValueChange={setSelectedDept} defaultValue={selectedDept}>
              <SelectTrigger className="w-48"><SelectValue>{selectedDept}</SelectValue></SelectTrigger>
              <SelectContent>
                {departments.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="ml-auto text-xs text-muted-foreground">Month: {activeMonth}</div>
          </div>

          {filteredEmployees.map(emp => (
            <Card key={emp.id} className="border-border rounded-xl shadow-none">
              <CardHeader>
                <div className="flex justify-between w-full items-center">
                  <div>
                    <div className="font-medium">{emp.name} <span className="text-xs text-muted-foreground">{emp.id} · {emp.department}</span></div>
                    <div className="text-xs text-muted-foreground">Manager: {emp.manager} · Exp: {emp.experienceYears} yrs</div>
                  </div>
                  <div className="text-sm">Avg (period): {computeAggregatedForPeriod(emp)} / 5</div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    {params.map(p => (
                      <div key={p.id} className="flex items-center gap-3 mb-2">
                        <label className="w-40 text-sm">{p.label}</label>
                        <Input type="number" min={0} max={5} step={1} defaultValue={drafts[emp.id]?.scores?.[p.id] ?? emp.history.find(h=>h.month===activeMonth)?.scores?.[p.id] ?? ''} onChange={(e)=>{
                          const v = e.target.value === '' ? null : Number(e.target.value);
                          setDrafts(d => ({ ...d, [emp.id]: { ...(d[emp.id]||{}), scores: { ...(d[emp.id]?.scores||{}), [p.id]: v } } }));
                        }} />
                      </div>
                    ))}
                  </div>
                  <div>
                    <label className="text-sm">Strengths & improvements</label>
                    <Textarea rows={5} placeholder="Strengths and improvement remarks" defaultValue={drafts[emp.id]?.comments ?? ''} onChange={(e)=>{
                      const v = e.target.value;
                      setDrafts(d => ({ ...d, [emp.id]: { ...(d[emp.id]||{}), comments: v } }));
                    }} />
                    <div className="flex justify-end gap-2 mt-3">
                      <Button variant="outline" onClick={()=>saveDraft(emp.id, drafts[emp.id] ?? { scores: {}, comments: '' })}>Save Draft</Button>
                      <Button onClick={()=>submitEvaluation(emp.id)}>Submit</Button>
                    </div>
                  </div>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">Auto average excludes 0 (Not Applicable) ratings.</div>
              </CardContent>
            </Card>
          ))}
          </React.Fragment>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-5">
          <Card>
            <CardHeader><CardTitle>Employee Performance History</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Month</TableHead>
                    <TableHead>Average</TableHead>
                    <TableHead>Comments</TableHead>
                    <TableHead>Period Calc</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.flatMap(emp => emp.history.map(h => ({ emp, h }))).map(({ emp, h }) => (
                    <TableRow key={`${emp.id}-${h.month}`}>
                      <TableCell>{emp.name}</TableCell>
                      <TableCell className="text-sm">{h.month}</TableCell>
                      <TableCell>{avgExcludingZeros(Object.values(h.scores)).toFixed(2)} / 5</TableCell>
                      <TableCell className="text-sm">{h.comments}</TableCell>
                      <TableCell>{computeAggregatedForPeriod(emp)} / 5</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monitor" className="mt-5">
          {!isHRorAdmin ? (
            <Card>
              <CardHeader><CardTitle>Access restricted</CardTitle></CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">HR Monitoring and reminders are available to HR and Admin roles only.</div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader><CardTitle>HR Monitoring & Reminders</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {employees.map(emp => {
                    const submitted = emp.history.some(h => h.month === activeMonth);
                    return (
                      <div key={emp.id} className="flex items-center justify-between">
                        <div>
                          <div className="font-medium">{emp.name} <span className="text-xs text-muted-foreground">{emp.department}</span></div>
                          <div className="text-xs text-muted-foreground">Last submission: {emp.history[0]?.month ?? '—'}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-sm">{submitted ? 'Submitted' : 'Pending'}</div>
                          <Button size="sm" onClick={() => { sendReminder(emp.id); }}>Send Reminder</Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="cycle" className="mt-5">
          <Card>
            <CardHeader><CardTitle>Review Cycle Tracking</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>Monthly evaluations collected for active month: {activeMonth}</div>
                <div>Quarterly/Half-yearly aggregation rules:</div>
                <ul className="list-disc pl-6 text-sm text-muted-foreground">
                  <li>Employees &gt; 2 years: quarterly (last 3 months averaged excluding N/A)</li>
                  <li>Employees &lt;= 2 years: half-yearly (last 6 months averaged excluding N/A)</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="params" className="mt-5">
          {!isHRorAdmin ? (
            <Card>
              <CardHeader><CardTitle>Access restricted</CardTitle></CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">Parameter management is available to HR and Admin only.</div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader><CardTitle>Dynamic Parameter Management</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {params.map(p => (
                    <div key={p.id} className="flex items-center justify-between">
                      <div>{p.label}</div>
                      <div className="text-xs text-muted-foreground">id: {p.id}</div>
                    </div>
                  ))}
                  <div className="flex gap-2 mt-3">
                    <Input placeholder="New parameter label" id="new-param" />
                    <Button onClick={() => {
                      const el = document.getElementById('new-param');
                      if (!el) return;
                      const v = el.value.trim(); if (!v) return; handleParamAdd(v); el.value = '';
                    }}>Add</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="feedback" className="mt-5">
          <Card>
            <CardHeader><CardTitle>Feedback & Remarks</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {employees.flatMap(e => e.history.map(h => ({ emp: e, h }))).map(({ emp, h }, i) => (
                  <div key={`${emp.id}-${i}`} className="p-3 border rounded">
                    <div className="flex justify-between">
                      <div className="font-medium">{emp.name} · {h.month}</div>
                      <div className="text-xs text-muted-foreground">Avg: {avgExcludingZeros(Object.values(h.scores)).toFixed(2)}</div>
                    </div>
                    <div className="text-sm mt-2">{h.comments}</div>
                    <div className="flex justify-end mt-2">
                      <Button size="sm" onClick={() => toast.success('Shared with employee')}>Share with employee</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
  );
}
