import { useState, useMemo } from "react";
import { Plus, Edit3, Trash2, BadgeCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AppCard } from "@/components/AppCard";
import { FilterBar, SearchField } from "@/components/data/FilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { DESIGNATIONS } from "@/mock-data";

export default function Designations() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [form, setForm] = useState({ name: "", department: "", level: "", isManager: false });

  const filtered = useMemo(() => DESIGNATIONS.filter(d => {
    if (search && !d.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (dept !== "all" && d.department !== dept) return false;
    return true;
  }), [search, dept]);

  const save = () => {
    toast.success("Designation saved", { description: form.name });
    setOpen(false);
  };

  return (
    <div className="space-y-6" data-testid="designations-page">
      <PageHeader
        overline="Organization · Job titles"
        title="Designations"
        description="Define job titles, levels, and which titles grant manager permissions."
        actions={<Button onClick={() => setOpen(true)} data-testid="add-desig-btn"><Plus className="h-4 w-4 mr-1.5" /> New designation</Button>}
      />

      <FilterBar>
        <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search designation…" testId="desig-search" />
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger className="w-full sm:w-[200px]"><SelectValue placeholder="Department" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            <SelectItem value="Tech">Tech</SelectItem>
            <SelectItem value="Business">Business</SelectItem>
            <SelectItem value="HR">HR</SelectItem>
            <SelectItem value="—">Cross-functional</SelectItem>
          </SelectContent>
        </Select>
      </FilterBar>

      <AppCard>
        <CardHeader><CardTitle className="font-display text-base">All designations · {filtered.length}</CardTitle></CardHeader>
        <CardContent>
          <Table className="data-table">
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Employees</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(d => (
                <TableRow key={d.id} data-testid={`desig-row-${d.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                        <BadgeCheck className="h-4 w-4" />
                      </div>
                      <span className="font-medium">{d.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{d.department}</TableCell>
                  <TableCell><span className="font-mono text-xs px-2 py-0.5 rounded bg-muted">{d.level}</span></TableCell>
                  <TableCell>
                    {d.isManager
                      ? <Badge className="bg-accent/15 text-accent border-accent/20 hover:bg-accent/20">Manager role</Badge>
                      : <Badge variant="secondary" className="bg-muted text-muted-foreground">Individual contributor</Badge>}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{d.count}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8"><Edit3 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => toast.error("Designation removed")}><Trash2 className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </AppCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">New designation</DialogTitle>
            <DialogDescription>Job titles can be marked as Manager — granting team approval features.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Senior Engineer" data-testid="desig-name-input" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department</label>
                <Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}>
                  <SelectTrigger><SelectValue placeholder="Choose…" /></SelectTrigger>
                  <SelectContent>
                    {["Tech","Business","HR","—"].map(x => <SelectItem key={x} value={x}>{x === "—" ? "Cross-functional" : x}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Level</label>
                <Input value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} placeholder="e.g. IC3, M1" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.isManager} onChange={(e) => setForm({ ...form, isManager: e.target.checked })} className="h-4 w-4 rounded border-border" />
              Grant manager features (team attendance + leave approval)
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} data-testid="save-desig-btn">Create designation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
