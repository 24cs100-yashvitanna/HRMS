import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Plus, LayoutGrid, List, Download, MoreHorizontal, RefreshCw, Trash2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableHeader, TableRow, TableHead, TableBody, TableCell,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { DataTableShell } from "@/components/data/DataTableShell";
import { FilterBar, SearchField } from "@/components/data/FilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmployeeCard } from "@/pages/employees/_EmployeeCard";
import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { initials, formatCurrency } from "@/utils/format";
import { toast } from "sonner";

const EMPTY_EMPLOYEES = Array.from({ length: 5 });

function avatarSrc(avatar) {
  return typeof avatar === "string" && avatar.trim() ? avatar : undefined;
}

function employeeSearchText(employee) {
  return [
    employee.name,
    employee.email,
    employee.title,
    employee.designation,
    employee.department,
    employee.phone,
    employee.status,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function EmployeesList() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const departments = usePeopleStore((s) => s.departments);
  const isLoading = usePeopleStore((s) => s.isLoading);
  const error = usePeopleStore((s) => s.error);
  const fetchEmployees = usePeopleStore((s) => s.fetchEmployees);
  const updateEmployee = usePeopleStore((s) => s.updateEmployee);
  const forceDeleteEmployee = usePeopleStore((s) => s.forceDeleteEmployee);
  const importEmployees = usePeopleStore((s) => s.importEmployees);
  const [view, setView] = useState("table");
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const pageSize = 10;
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (normalizedSearch && !employeeSearchText(e).includes(normalizedSearch)) return false;
      if (dept !== "all" && e.departmentId !== dept) return false;
      if (status !== "all" && e.status !== status) return false;
      return true;
    });
  }, [employees, normalizedSearch, dept, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = !!normalizedSearch || dept !== "all" || status !== "all";
  const showInitialLoading = isLoading && employees.length === 0;
  const showingFrom = filtered.length ? (page - 1) * pageSize + 1 : 0;
  const showingTo = Math.min(page * pageSize, filtered.length);

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const clearFilters = () => {
    setSearch("");
    setDept("all");
    setStatus("all");
    setPage(1);
  };

  const exportEmployees = () => {
    const headers = ["ID", "Name", "Email", "Department", "Designation", "Phone", "Status", "Manager"];
    const csvRows = filtered.map((employee) => [
      employee.id,
      employee.name,
      employee.email,
      employee.department,
      employee.designation || employee.title,
      employee.phone,
      employee.status,
      employee.reportingManagerName || employee.manager || "",
    ]);
    const csv = [headers, ...csvRows]
      .map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "employees-export.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Employees exported", { description: `${filtered.length} row${filtered.length === 1 ? "" : "s"} downloaded.` });
  };

  const downloadTemplate = async (format = "xlsx") => {
    try {
      const blob = await employeeService.downloadImportTemplate(format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `employee-import-template.${format === "csv" ? "csv" : "xlsx"}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Template downloaded");
    } catch (error) {
      toast.error("Unable to download template", { description: getApiErrorMessage(error) });
    }
  };

  const openImport = () => {
    setImportFile(null);
    setImportResult(null);
    setImportOpen(true);
  };

  const runImport = async () => {
    if (!importFile) {
      toast.error("Choose a CSV or XLSX file first.");
      return;
    }

    setIsImporting(true);
    try {
      const result = await importEmployees(importFile);
      setImportResult(result);
      if (result.errors?.length) {
        const created = result.summary?.created || 0;
        const skipped = result.summary?.skipped || 0;
        const title = created ? "Partial import completed" : "Import validation failed";
        toast[created ? "success" : "error"](title, {
          description: `${created} created, ${skipped} skipped, ${result.errors.length} row-level issue${result.errors.length === 1 ? "" : "s"} found.`,
        });
      } else {
        toast.success("Employees imported", { description: `${result.summary?.created || 0} employee${result.summary?.created === 1 ? "" : "s"} created.` });
      }
    } catch (error) {
      toast.error("Unable to import employees", { description: getApiErrorMessage(error) });
    } finally {
      setIsImporting(false);
    }
  };

  const deactivateEmployee = async (employee) => {
    if (!window.confirm(`Deactivate "${employee.name}"?`)) return;
    try {
      await updateEmployee(employee.id, { status: "Inactive" });
      toast.success("Employee deactivated", { description: employee.name });
    } catch (error) {
      toast.error("Unable to deactivate employee", { description: getApiErrorMessage(error) });
    }
  };

  const releaseStaleDeleteDialogLock = () => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    window.requestAnimationFrame(() => {
      if (!document.querySelector("[data-employee-delete-dialog]")) {
        document.body.style.pointerEvents = "";
      }
    });
  };

  const openDeleteDialog = (employee) => {
    setTimeout(() => setDeleteTarget(employee), 0);
  };

  const confirmForceDelete = async () => {
    if (!deleteTarget) return;
    const employeeToDelete = deleteTarget;
    setIsDeleting(true);
    try {
      await forceDeleteEmployee(employeeToDelete.id);
      toast.success("Employee permanently deleted", { description: employeeToDelete.name });
      setDeleteTarget(null);
      releaseStaleDeleteDialogLock();
      await fetchEmployees();
    } catch (error) {
      toast.error("Unable to delete employee", { description: getApiErrorMessage(error) });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="module-shell" data-testid="employees-page">
      <PageHeader
        overline={`People · ${filtered.length} of ${employees.length}`}
        title="Employee directory"
        description={isLoading ? "Loading employees from backend..." : error ? "Showing saved employee data. Backend sync is unavailable." : "Search, filter and manage your team in one place."}
        actions={
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={exportEmployees} data-testid="employees-export-btn"><Download className="h-4 w-4 mr-1.5" /> Export</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex-1 sm:flex-none" data-testid="employees-template-btn"><Download className="h-4 w-4 mr-1.5" /> Download Template</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => downloadTemplate("xlsx")}>Excel template (.xlsx)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => downloadTemplate("csv")}>CSV template (.csv)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={openImport} data-testid="employees-bulk-import-btn"><Upload className="h-4 w-4 mr-1.5" /> Bulk Import</Button>
            <Button onClick={() => navigate("/employees/new")} className="flex-1 sm:flex-none" data-testid="employees-add-btn"><Plus className="h-4 w-4 mr-1.5" /> Add Employee</Button>
          </div>
        }
      />

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">Bulk import employees</DialogTitle>
            <DialogDescription>
              Upload the employee template as CSV or Excel. Rows are validated before employees are created.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm font-medium leading-6 text-muted-foreground">
              Required fields: name or firstName/lastName, email, phone, department, designation, role, employmentType, location, joiningDate, salary, and optional reportingManagerId or reportingManagerEmail. Do not include passwords; employees receive invite emails to create their password.
            </div>
            <Input
              type="file"
              accept=".csv,.xlsx"
              onChange={(event) => {
                setImportFile(event.target.files?.[0] || null);
                setImportResult(null);
              }}
              data-testid="employees-import-file"
            />
            {importResult?.summary && (
              <div className="rounded-xl border border-border p-4 text-sm" data-testid="employees-import-summary">
                <div className="font-medium">
                  Rows: {importResult.summary.totalRows} / Created: {importResult.summary.created} / Skipped: {importResult.summary.skipped || 0} / Failed: {importResult.summary.failed || 0} / Errors: {importResult.summary.errors}
                </div>
                {!!importResult.summary.managerLinks && <div className="text-xs text-muted-foreground mt-1">Manager links created: {importResult.summary.managerLinks}</div>}
              </div>
            )}
            {!!importResult?.errors?.length && (
              <div className="max-h-56 overflow-auto rounded-xl border border-destructive/20 bg-destructive/5" data-testid="employees-import-errors">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20">Row</TableHead>
                      <TableHead className="w-40">Field</TableHead>
                      <TableHead>Issue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importResult.errors.map((item, index) => (
                      <TableRow key={`${item.row}-${item.field}-${index}`}>
                        <TableCell className="font-mono text-xs">{item.row}</TableCell>
                        <TableCell className="font-mono text-xs">{item.field}</TableCell>
                        <TableCell className="text-sm">{item.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)} disabled={isImporting}>Close</Button>
            <Button onClick={runImport} disabled={isImporting} data-testid="employees-import-submit">
              <Upload className="h-4 w-4 mr-1.5" /> {isImporting ? "Importing..." : "Import Employees"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
            releaseStaleDeleteDialogLock();
          }
        }}
      >
        <DialogContent className="max-w-md" data-employee-delete-dialog>
          <DialogHeader>
            <DialogTitle className="font-display">Delete employee permanently?</DialogTitle>
            <DialogDescription>
              This action will permanently delete the employee and all related records. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm">
            <div className="font-medium text-foreground">{deleteTarget?.name}</div>
            <div className="mt-1 text-muted-foreground">{deleteTarget?.email}</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={confirmForceDelete} disabled={isDeleting} data-testid="employee-delete-confirm">
              <Trash2 className="h-4 w-4 mr-1.5" /> {isDeleting ? "Deleting..." : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FilterBar className="sm:p-4">
        <SearchField
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by name, email, role…"
          testId="employees-search"
        />
        <Select value={dept} onValueChange={(v) => { setDept(v); setPage(1); }}>
          <SelectTrigger className="w-full sm:w-[180px]" data-testid="employees-dept-filter"><SelectValue placeholder="Department" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-full sm:w-[160px]" data-testid="employees-status-filter"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="Active">Active</SelectItem>
            <SelectItem value="On Leave">On Leave</SelectItem>
            <SelectItem value="Probation">Probation</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-0 flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-sm sm:ml-auto">
          <Button
            size="sm" variant={view === "table" ? "default" : "ghost"}
            onClick={() => setView("table")} className="h-8 px-2.5"
            data-testid="employees-view-table"
          ><List className="h-4 w-4" /></Button>
          <Button
            size="sm" variant={view === "grid" ? "default" : "ghost"}
            onClick={() => setView("grid")} className="h-8 px-2.5"
            data-testid="employees-view-grid"
          ><LayoutGrid className="h-4 w-4" /></Button>
        </div>
      </FilterBar>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm" data-testid="employees-sync-error">
          <div className="flex items-start gap-2 text-destructive">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchEmployees} disabled={isLoading}>
            <RefreshCw className="h-4 w-4 mr-1.5" /> Retry
          </Button>
        </div>
      )}

      {view === "table" ? (
        <DataTableShell
          footer={
            <div className="border-t border-border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>Showing <span className="text-foreground font-medium">{showingFrom}–{showingTo}</span> of {filtered.length}</div>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} data-testid="emp-prev-page">Previous</Button>
                <span className="px-3 text-foreground font-medium">Page {page} / {totalPages}</span>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))} data-testid="emp-next-page">Next</Button>
              </div>
            </div>
          }
        >
          <Table className="data-table">
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Salary</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {showInitialLoading && EMPTY_EMPLOYEES.map((_, index) => (
                <TableRow key={`loading-${index}`}>
                  <TableCell><div className="h-10 skeleton-shimmer rounded-md" /></TableCell>
                  <TableCell><div className="h-4 skeleton-shimmer rounded-md" /></TableCell>
                  <TableCell><div className="h-4 skeleton-shimmer rounded-md" /></TableCell>
                  <TableCell><div className="h-4 skeleton-shimmer rounded-md" /></TableCell>
                  <TableCell><div className="h-4 skeleton-shimmer rounded-md" /></TableCell>
                  <TableCell><div className="h-4 skeleton-shimmer rounded-md" /></TableCell>
                  <TableCell />
                </TableRow>
              ))}
              {!showInitialLoading && paged.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="py-8">
                      <EmptyState
                        title={hasFilters ? "No employees match your filters" : "No employees found"}
                        description={hasFilters ? "Clear search or filters to see more people." : "Add an employee to start building the directory."}
                        action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : null}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {!showInitialLoading && paged.map(e => (
                <TableRow key={e.id} className="cursor-pointer group" onClick={() => navigate(`/employees/${e.id}`)} data-testid={`employee-row-${e.id}`}>
                  <TableCell>
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={avatarSrc(e.avatar)} />
                        <AvatarFallback>{initials(e.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="font-medium truncate">{e.name}</div>
                        <div className="text-xs text-muted-foreground truncate">{e.title}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell><span className="text-sm">{e.department}</span></TableCell>
                  <TableCell><span className="text-sm text-muted-foreground">{e.location}</span></TableCell>
                  <TableCell><span className="text-sm text-muted-foreground">{e.joinedAt}</span></TableCell>
                  <TableCell className="text-right font-mono text-sm">{formatCurrency(e.salary)}</TableCell>
                  <TableCell><StatusBadge status={e.status} /></TableCell>
                  <TableCell onClick={(ev) => ev.stopPropagation()}>
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100" data-testid={`employee-actions-${e.id}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/employees/${e.id}`)}>View profile</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/employees/${e.id}`, { state: { openEdit: true } })}>Edit details</DropdownMenuItem>
                        <DropdownMenuItem disabled>Send message</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => deactivateEmployee(e)}>Deactivate</DropdownMenuItem>
                        {isAdmin && (
                          <DropdownMenuItem className="text-destructive" onSelect={() => openDeleteDialog(e)}>
                            Delete employee
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTableShell>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {showInitialLoading && EMPTY_EMPLOYEES.map((_, index) => (
            <div key={`grid-loading-${index}`} className="surface-card rounded-xl p-5">
              <div className="h-12 skeleton-shimmer rounded-md" />
              <div className="mt-4 space-y-2">
                <div className="h-4 skeleton-shimmer rounded-md" />
                <div className="h-4 skeleton-shimmer rounded-md" />
                <div className="h-4 skeleton-shimmer rounded-md" />
              </div>
            </div>
          ))}
          {!showInitialLoading && paged.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 xl:col-span-4">
              <EmptyState
                title={hasFilters ? "No employees match your filters" : "No employees found"}
                description={hasFilters ? "Clear search or filters to see more people." : "Add an employee to start building the directory."}
                action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : null}
              />
            </div>
          )}
          {!showInitialLoading && paged.map(e => <EmployeeCard key={e.id} employee={e} />)}
        </div>
      )}
    </div>
  );
}
