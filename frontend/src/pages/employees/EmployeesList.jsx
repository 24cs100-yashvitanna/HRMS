import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Plus, LayoutGrid, List, Download, MoreHorizontal, RefreshCw } from "lucide-react";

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
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { DataTableShell } from "@/components/data/DataTableShell";
import { FilterBar, SearchField } from "@/components/data/FilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmployeeCard } from "@/pages/employees/_EmployeeCard";
import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";
import { initials, formatCurrency } from "@/utils/format";
import { toast } from "sonner";

const DEPARTMENTS = employeeService.getDepartments();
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
  const employees = usePeopleStore((s) => s.employees);
  const isLoading = usePeopleStore((s) => s.isLoading);
  const error = usePeopleStore((s) => s.error);
  const fetchEmployees = usePeopleStore((s) => s.fetchEmployees);
  const updateEmployee = usePeopleStore((s) => s.updateEmployee);
  const [view, setView] = useState("table");
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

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

  const deactivateEmployee = async (employee) => {
    if (!window.confirm(`Deactivate "${employee.name}"?`)) return;
    try {
      await updateEmployee(employee.id, { status: "Inactive" });
      toast.success("Employee deactivated", { description: employee.name });
    } catch (error) {
      toast.error("Unable to deactivate employee", { description: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6" data-testid="employees-page">
      <PageHeader
        overline={`People · ${filtered.length} of ${employees.length}`}
        title="Employee directory"
        description={isLoading ? "Loading employees from backend..." : error ? "Showing saved employee data. Backend sync is unavailable." : "Search, filter and manage your team in one place."}
        actions={
          <div className="flex w-full sm:w-auto items-center gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={exportEmployees} data-testid="employees-export-btn"><Download className="h-4 w-4 mr-1.5" /> Export</Button>
            <Button onClick={() => navigate("/employees/new")} className="flex-1 sm:flex-none" data-testid="employees-add-btn"><Plus className="h-4 w-4 mr-1.5" /> Add Employee</Button>
          </div>
        }
      />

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
            {DEPARTMENTS.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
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
        <div className="ml-0 sm:ml-auto flex items-center gap-1 border border-border rounded-md p-0.5">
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
                    <div className="flex items-center gap-3">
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
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity" data-testid={`employee-actions-${e.id}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/employees/${e.id}`)}>View profile</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/employees/${e.id}`, { state: { openEdit: true } })}>Edit details</DropdownMenuItem>
                        <DropdownMenuItem disabled>Send message</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => deactivateEmployee(e)}>Deactivate</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTableShell>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
