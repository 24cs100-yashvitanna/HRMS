import { useEffect, useMemo, useState } from "react";
import { Building2, Edit3, Loader2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { AppCard } from "@/components/AppCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";

export default function Departments() {
  const employees = usePeopleStore((state) => state.employees);
  const fetchEmployees = usePeopleStore((state) => state.fetchEmployees);
  const fetchOrganizationStructure = usePeopleStore((state) => state.fetchOrganizationStructure);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [headId, setHeadId] = useState("__none__");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const items = await employeeService.fetchDepartments();
      setDepartments(items);
      await fetchOrganizationStructure();
    } catch (error) {
      toast.error("Unable to load departments", { description: getApiErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    fetchEmployees();
  }, []);

  const summary = useMemo(() => {
    const largest = departments.slice().sort((a, b) => Number(b.members || 0) - Number(a.members || 0))[0];
    return {
      total: departments.length,
      largest: largest?.name || "-",
      members: departments.reduce((sum, department) => sum + Number(department.members || 0), 0),
      withoutHead: departments.filter((department) => !department.headId).length,
    };
  }, [departments]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setHeadId("__none__");
    setOpen(true);
  };

  const openEdit = (department) => {
    setEditing(department);
    setName(department.name || "");
    setHeadId(department.headId ? String(department.headId) : "__none__");
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        headId: headId === "__none__" ? null : headId,
      };
      if (editing) await employeeService.updateDepartment(editing.id, payload);
      else await employeeService.createDepartment(payload);
      toast.success(editing ? "Department updated" : "Department created", { description: payload.name });
      setOpen(false);
      await load();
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
      await load();
    } catch (error) {
      toast.error("Unable to delete department", { description: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6" data-testid="departments-page">
      <PageHeader
        overline="Organization - Structure"
        title="Departments"
        description="Create and manage departments and their leads."
        actions={<Button onClick={openCreate} data-testid="add-dept-btn"><Plus className="mr-1.5 h-4 w-4" /> New department</Button>}
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Summary label="Total departments" value={summary.total} />
        <Summary label="Largest" value={summary.largest} />
        <Summary label="Total members" value={summary.members} />
        <Summary label="Without head" value={summary.withoutHead} />
      </div>

      <AppCard>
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
              {loading && <TableRow><TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">Loading departments...</TableCell></TableRow>}
              {!loading && departments.map((department) => (
                <TableRow key={department.id} data-testid={`dept-row-${department.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></div>
                      <div>
                        <div className="font-medium">{department.name}</div>
                        <div className="text-xs text-muted-foreground">ID: {department.id}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{department.head || "-"}</TableCell>
                  <TableCell><span className="inline-flex items-center gap-1.5 text-sm"><Users className="h-3.5 w-3.5 text-muted-foreground" /> {department.members}</span></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(department)} data-testid={`edit-dept-${department.id}`} title="Edit department"><Edit3 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => remove(department)} data-testid={`delete-dept-${department.id}`} title="Delete department"><Trash2 className="h-4 w-4" /></Button>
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
            <DialogTitle className="font-display">{editing ? "Edit department" : "New department"}</DialogTitle>
            <DialogDescription>Departments group employees by function and reporting line.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase text-muted-foreground">Name</label>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Technology" data-testid="dept-name-input" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase text-muted-foreground">Department head</label>
              <Select value={headId} onValueChange={setHeadId}>
                <SelectTrigger data-testid="dept-head-input"><SelectValue placeholder="Choose a head" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No department head</SelectItem>
                  {employees.map((employee) => <SelectItem key={employee.id} value={String(employee.id)}>{employee.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !name.trim()} data-testid="save-dept-btn">
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Create department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Summary({ label, value }) {
  return (
    <div className="surface-card min-w-0 rounded-xl p-4">
      <div className="overline">{label}</div>
      <div className="mt-2 truncate text-2xl font-bold">{value}</div>
    </div>
  );
}
