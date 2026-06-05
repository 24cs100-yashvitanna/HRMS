import { useEffect, useMemo, useState } from "react";
import { Plus, Edit3, Trash2, BadgeCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AppCard } from "@/components/AppCard";
import { FilterBar, SearchField } from "@/components/data/FilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";

const emptyForm = { name: "", departmentId: "__none__", isManager: false };

export default function Designations() {
  const departments = usePeopleStore((s) => s.departments);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const [designations, setDesignations] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadDesignations = async () => {
    setLoading(true);
    try {
      const [items] = await Promise.all([
        employeeService.fetchDesignations(),
        fetchOrganizationStructure(),
      ]);
      setDesignations(items);
    } catch (error) {
      toast.error("Unable to load designations", { description: getApiErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDesignations();
  }, []);

  const filtered = useMemo(() => designations.filter((designation) => {
    if (search && !designation.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (dept !== "all" && String(designation.departmentId || "__none__") !== dept) return false;
    return true;
  }), [search, dept, designations]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (designation) => {
    setEditing(designation);
    setForm({
      name: designation.name || "",
      departmentId: designation.departmentId ? String(designation.departmentId) : "__none__",
      isManager: Boolean(designation.isManager),
    });
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        departmentId: form.departmentId === "__none__" ? null : form.departmentId,
        isManager: Boolean(form.isManager),
      };
      if (editing) await employeeService.updateDesignation(editing.id, payload);
      else await employeeService.createDesignation(payload);
      toast.success(editing ? "Designation updated" : "Designation created", { description: payload.name });
      setOpen(false);
      await loadDesignations();
    } catch (error) {
      toast.error("Unable to save designation", { description: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (designation) => {
    if (!window.confirm(`Delete "${designation.name}"?`)) return;
    try {
      await employeeService.deleteDesignation(designation.id);
      toast.success("Designation deleted", { description: designation.name });
      await loadDesignations();
    } catch (error) {
      toast.error("Unable to delete designation", { description: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6" data-testid="designations-page">
      <PageHeader
        overline="Organization - Job titles"
        title="Designations"
        description="Define job titles, levels, and which titles grant manager permissions."
        actions={<Button onClick={openCreate} data-testid="add-desig-btn"><Plus className="h-4 w-4 mr-1.5" /> New designation</Button>}
      />

      <FilterBar>
        <SearchField value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search designation..." testId="desig-search" />
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger className="w-full sm:w-[220px]"><SelectValue placeholder="Department" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            <SelectItem value="__none__">Cross-functional</SelectItem>
            {departments.map((department) => <SelectItem key={department.id} value={department.id}>{department.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </FilterBar>

      <AppCard>
        <CardHeader><CardTitle className="font-display text-base">All designations - {filtered.length}</CardTitle></CardHeader>
        <CardContent>
          <Table className="data-table">
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Employees</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={5} className="text-sm text-muted-foreground text-center py-8">Loading designations...</TableCell></TableRow>}
              {!loading && filtered.map((designation) => (
                <TableRow key={designation.id} data-testid={`desig-row-${designation.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                        <BadgeCheck className="h-4 w-4" />
                      </div>
                      <span className="font-medium">{designation.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{designation.department || "Cross-functional"}</TableCell>
                  <TableCell>
                    {designation.isManager
                      ? <Badge className="bg-accent/15 text-accent border-accent/20 hover:bg-accent/20">Manager role</Badge>
                      : <Badge variant="secondary" className="bg-muted text-muted-foreground">Individual contributor</Badge>}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{designation.count}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(designation)}><Edit3 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => remove(designation)}><Trash2 className="h-4 w-4" /></Button>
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
            <DialogTitle className="font-display">{editing ? "Edit designation" : "New designation"}</DialogTitle>
            <DialogDescription>Job titles can be marked as Manager, granting team approval features.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Senior Engineer" data-testid="desig-name-input" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department</label>
              <Select value={form.departmentId} onValueChange={(value) => setForm({ ...form, departmentId: value })}>
                <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Cross-functional</SelectItem>
                  {departments.map((department) => <SelectItem key={department.id} value={department.id}>{department.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.isManager} onChange={(event) => setForm({ ...form, isManager: event.target.checked })} className="h-4 w-4 rounded border-border" />
              Grant manager features
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !form.name.trim()} data-testid="save-desig-btn">
              {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}{editing ? "Save changes" : "Create designation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
