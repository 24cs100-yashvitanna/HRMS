import { useEffect, useMemo, useState } from "react";
import { Plus, Edit3, Trash2, Building2, Users, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";

export default function Departments() {
  const employees = usePeopleStore((s) => s.employees);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const fetchEmployees = usePeopleStore((s) => s.fetchEmployees);
  const [departments, setDepartments] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [headId, setHeadId] = useState("__none__");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadDepartments = async () => {
    setLoading(true);
    try {
      setDepartments(await employeeService.fetchDepartments());
      await fetchOrganizationStructure();
    } catch (error) {
      toast.error("Unable to load departments", { description: getApiErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
    fetchEmployees();
  }, []);

  const stats = useMemo(() => {
    const largest = departments.slice().sort((a, b) => (b.members || 0) - (a.members || 0))[0];
    return {
      total: departments.length,
      largest: largest?.name || "-",
      members: departments.reduce((sum, item) => sum + Number(item.members || 0), 0),
      withoutHead: departments.filter((item) => !item.headId).length,
    };
  }, [departments]);

  const startCreate = () => {
    setEditing(null);
    setName("");
    setHeadId("__none__");
    setOpen(true);
  };

  const startEdit = (department) => {
    setEditing(department);
    setName(department.name || "");
    setHeadId(department.headId ? String(department.headId) : "__none__");
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { name: name.trim(), headId: headId === "__none__" ? null : headId };
      if (editing) await employeeService.updateDepartment(editing.id, payload);
      else await employeeService.createDepartment(payload);
      toast.success(editing ? "Department updated" : "Department created", { description: payload.name });
      setOpen(false);
      await loadDepartments();
    } catch (error) {
      toast.error("Unable to save department", { description: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (department) => {
    if (!window.confirm(`Delete "${department.name}"?`)) return;
    try {
      await employeeService.deleteDepartment(department.id);
      toast.success("Department deleted", { description: department.name });
      await loadDepartments();
    } catch (error) {
      toast.error("Unable to delete department", { description: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6" data-testid="departments-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Organization - Structure</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Departments</h2>
          <p className="text-sm text-muted-foreground mt-1">Create and manage departments and their leads.</p>
        </div>
        <Button onClick={startCreate} data-testid="add-dept-btn"><Plus className="h-4 w-4 mr-1.5" /> New department</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Total departments" value={stats.total} />
        <Stat label="Largest" value={stats.largest} />
        <Stat label="Total members" value={stats.members} />
        <Stat label="Without head" value={stats.withoutHead} />
      </div>

      <Card className="border-border rounded-xl">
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
              {loading && <TableRow><TableCell colSpan={4} className="text-sm text-muted-foreground py-8 text-center">Loading departments...</TableCell></TableRow>}
              {!loading && departments.map((department) => (
                <TableRow key={department.id} data-testid={`dept-row-${department.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-md flex items-center justify-center bg-primary/10 text-primary">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{department.name}</div>
                        <div className="text-xs text-muted-foreground">ID: {department.id}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{department.head || "-"}</TableCell>
                  <TableCell><span className="inline-flex items-center gap-1.5 text-sm"><Users className="h-3.5 w-3.5 text-muted-foreground" /> {department.members}</span></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEdit(department)} data-testid={`edit-dept-${department.id}`}><Edit3 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => remove(department)} data-testid={`delete-dept-${department.id}`}><Trash2 className="h-4 w-4" /></Button>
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
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Engineering" data-testid="dept-name-input" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department head</label>
              <Select value={headId} onValueChange={setHeadId}>
                <SelectTrigger data-testid="dept-head-input"><SelectValue placeholder="Choose a head" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No department head</SelectItem>
                  {employees.map((employee) => <SelectItem key={employee.id} value={employee.id}>{employee.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !name.trim()} data-testid="save-dept-btn">
              {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}{editing ? "Save changes" : "Create department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="surface-card rounded-xl p-5">
      <div className="overline">{label}</div>
      <div className="kpi-number mt-2 truncate">{value}</div>
    </div>
  );
}
