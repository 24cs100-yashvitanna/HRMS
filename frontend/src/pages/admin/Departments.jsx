import { useState } from "react";
import { Plus, Edit3, Trash2, Building2, Users, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { employeeService } from "@/services/employeeService";

const DEPARTMENTS = employeeService.getDepartments();

export default function Departments() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [head, setHead] = useState("");

  const startCreate = () => { setEditing(null); setName(""); setHead(""); setOpen(true); };
  const startEdit = (d) => { setEditing(d); setName(d.name); setHead(d.head); setOpen(true); };

  const save = () => {
    toast.success(editing ? "Department updated" : "Department created", { description: name });
    setOpen(false);
  };

  return (
    <div className="space-y-6" data-testid="departments-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Organization · Structure</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Departments</h2>
          <p className="text-sm text-muted-foreground mt-1">Create and manage departments and their leads.</p>
        </div>
        <Button onClick={startCreate} data-testid="add-dept-btn"><Plus className="h-4 w-4 mr-1.5" /> New department</Button>
      </div>

      {/* Stat strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Total departments</div>
          <div className="kpi-number mt-2">{DEPARTMENTS.length}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Largest</div>
          <div className="kpi-number mt-2">{DEPARTMENTS.slice().sort((a,b)=>b.members-a.members)[0].name}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Total members</div>
          <div className="kpi-number mt-2">{DEPARTMENTS.reduce((s,d)=>s+d.members,0)}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Without head</div>
          <div className="kpi-number mt-2">0</div>
        </div>
      </div>

      <Card className="border-border rounded-xl shadow-none">
        <CardHeader><CardTitle className="font-display text-base">All departments</CardTitle></CardHeader>
        <CardContent>
          <Table className="data-table">
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Head</TableHead>
                <TableHead>Members</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {DEPARTMENTS.map(d => (
                <TableRow key={d.id} data-testid={`dept-row-${d.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-md flex items-center justify-center" style={{ background: `${d.color}20`, color: d.color }}>
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{d.name}</div>
                        <div className="text-xs text-muted-foreground">ID: {d.id}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{d.head}</TableCell>
                  <TableCell><span className="inline-flex items-center gap-1.5 text-sm"><Users className="h-3.5 w-3.5 text-muted-foreground" /> {d.members}</span></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEdit(d)} data-testid={`edit-dept-${d.id}`}><Edit3 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => toast.error("Department removed", { description: d.name })} data-testid={`delete-dept-${d.id}`}><Trash2 className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">{editing ? "Edit department" : "New department"}</DialogTitle>
            <DialogDescription>Departments group employees by function and reporting line.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Name</label>
              <Input value={name} onChange={(e)=>setName(e.target.value)} placeholder="e.g. Engineering" data-testid="dept-name-input" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department head</label>
              <Input value={head} onChange={(e)=>setHead(e.target.value)} placeholder="e.g. Maya Okonkwo" data-testid="dept-head-input" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} data-testid="save-dept-btn">{editing ? "Save changes" : "Create department"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
