import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, LayoutGrid, List, Download, MoreHorizontal } from "lucide-react";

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
import { DataTableShell } from "@/components/data/DataTableShell";
import { FilterBar, SearchField } from "@/components/data/FilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmployeeCard } from "@/pages/employees/_EmployeeCard";
import { employeeService } from "@/services/employeeService";
import { usePeopleStore } from "@/store/peopleStore";
import { initials, formatCurrency } from "@/utils/format";

const DEPARTMENTS = employeeService.getDepartments();

export default function EmployeesList() {
  const navigate = useNavigate();
  const employees = usePeopleStore((s) => s.employees);
  const isLoading = usePeopleStore((s) => s.isLoading);
  const error = usePeopleStore((s) => s.error);
  const fetchEmployees = usePeopleStore((s) => s.fetchEmployees);
  const [view, setView] = useState("table");
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (search && !`${e.name} ${e.email} ${e.title}`.toLowerCase().includes(search.toLowerCase())) return false;
      if (dept !== "all" && e.departmentId !== dept) return false;
      if (status !== "all" && e.status !== status) return false;
      return true;
    });
  }, [employees, search, dept, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6" data-testid="employees-page">
      <PageHeader
        overline={`People · ${filtered.length} of ${employees.length}`}
        title="Employee directory"
        description={isLoading ? "Loading employees from backend..." : error ? "Showing saved employee data. Backend sync is unavailable." : "Search, filter and manage your team in one place."}
        actions={
          <div className="flex w-full sm:w-auto items-center gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" data-testid="employees-export-btn"><Download className="h-4 w-4 mr-1.5" /> Export</Button>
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

      {view === "table" ? (
        <DataTableShell
          footer={
            <div className="border-t border-border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>Showing <span className="text-foreground font-medium">{(page-1)*pageSize + 1}–{Math.min(page*pageSize, filtered.length)}</span> of {filtered.length}</div>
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
              {paged.map(e => (
                <TableRow key={e.id} className="cursor-pointer group" onClick={() => navigate(`/employees/${e.id}`)} data-testid={`employee-row-${e.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={e.avatar} />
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
                        <DropdownMenuItem>Edit details</DropdownMenuItem>
                        <DropdownMenuItem>Send message</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive">Deactivate</DropdownMenuItem>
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
          {paged.map(e => <EmployeeCard key={e.id} employee={e} />)}
        </div>
      )}
    </div>
  );
}
