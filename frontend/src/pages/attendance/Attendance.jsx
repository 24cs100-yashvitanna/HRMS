import { useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, Clock, Download, Loader2, LogIn, LogOut, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { EmptyState } from "@/components/EmptyState";

import { attendanceService } from "@/services/attendanceService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { initials } from "@/utils/format";

const toDateOnly = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const toTimeOnly = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

const normalizeText = (value) => String(value || "").trim().toLowerCase();

const GEOLOCATION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
};

const getCurrentLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location Access Required. Please enable GPS/Location Services to mark attendance."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(new Error("Permission Required. Allow location access to continue with attendance check-in."));
          return;
        }

        reject(new Error("Unable to fetch location. Please try again."));
      },
      GEOLOCATION_OPTIONS
    );
  });

export default function Attendance() {
  const user = useAuthStore((state) => state.user);
  const isAdminView = user?.role === "admin" || user?.role === "hr";
  const isTeamView = !isAdminView && Number(user?.directReportsCount || 0) > 0;
  const showEmployeeColumns = isAdminView || isTeamView;
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const loadHistory = async () => {
    setLoading(true);
    try {
      const attendance = await attendanceService.getAttendanceHistory();
      setRecords([
        ...attendance.sort((left, right) => {
          const dateDiff = String(right.date).localeCompare(String(left.date));
          if (dateDiff !== 0) return dateDiff;
          return String(right.checkIn || "").localeCompare(String(left.checkIn || ""));
        }),
      ]);
    } catch (error) {
      toast.error("Unable to load attendance", {
        description: getApiErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const todayKey = new Date().toISOString().slice(0, 10);
  const normalizedSearch = normalizeText(search);
  const visibleRecords = useMemo(() => {
    const base = showEmployeeColumns
      ? records
      : records.filter((record) => String(record.employeeId) === String(user?.employeeId));
    return base.filter((record) => {
      if (status !== "all" && record.status !== status) return false;
      if (!normalizedSearch) return true;
      return [record.employeeName, record.department, record.status, record.date, record.checkIn, record.checkOut]
        .filter(Boolean)
        .some((value) => normalizeText(value).includes(normalizedSearch));
    });
  }, [records, showEmployeeColumns, user?.employeeId, status, normalizedSearch]);

  const todayRecord = records.find((record) => String(record.employeeId) === String(user?.employeeId) && record.date === todayKey);
  const checkedInToday = !!todayRecord?.checkIn;
  const checkedOutToday = !!todayRecord?.checkOut;
  const todayVisible = visibleRecords.filter((record) => record.date === todayKey);
  const presentToday = todayVisible.filter((record) => record.checkIn && !record.checkOut).length;
  const completedToday = todayVisible.filter((record) => record.checkOut).length;
  const totalHours = visibleRecords.reduce((sum, record) => sum + (Number(record.hours) || 0), 0);
  const lastRecordUpdatedAt = visibleRecords[0]?.updatedAt || null;

  const handleCheckIn = async () => {
    setActionLoading(true);
    try {
      const location = await getCurrentLocation();
      const result = await attendanceService.checkIn(location);
      toast.success(result.message || "Checked in successfully", {
        description: "Your attendance was recorded for today.",
      });
      await loadHistory();
    } catch (error) {
      toast.error("Unable to check in", {
        description: error?.response ? getApiErrorMessage(error) : error.message,
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    try {
      const location = await getCurrentLocation();
      const result = await attendanceService.checkOut(location);
      toast.success(result.message || "Checked out successfully", {
        description: "Your work session has been closed.",
      });
      await loadHistory();
    } catch (error) {
      toast.error("Unable to check out", {
        description: error?.response ? getApiErrorMessage(error) : error.message,
      });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="module-shell" data-testid="attendance-page">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="overline">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
            {isAdminView ? "Attendance list" : isTeamView ? "Team attendance" : "My attendance"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdminView
              ? "View attendance history for the organization."
              : isTeamView
                ? "Review your attendance and the reporting team's attendance history."
                : "Check in, check out, and review your history."}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <div className="text-left sm:text-right">
            <div className="text-xs text-muted-foreground">Current time</div>
            <div className="font-mono font-medium">{new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
          {checkedOutToday ? (
            <Button variant="outline" disabled className="sm:min-w-32" data-testid="check-out-btn">
              <LogOut className="h-4 w-4 mr-1.5" /> Checked out
            </Button>
          ) : checkedInToday ? (
            <Button variant="outline" onClick={handleCheckOut} disabled={actionLoading} className="sm:min-w-32" data-testid="check-out-btn">
              {actionLoading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <LogOut className="h-4 w-4 mr-1.5" />}
              Check out
            </Button>
          ) : (
            <Button onClick={handleCheckIn} disabled={actionLoading} className="sm:min-w-32" data-testid="check-in-btn">
              {actionLoading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <LogIn className="h-4 w-4 mr-1.5" />}
              Check in
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Records" value={visibleRecords.length} hint="loaded from backend" icon={CalendarIcon} accent="primary" testId="kpi-records" />
        <StatCard label="Present today" value={presentToday} hint="checked in, not checked out" icon={Clock} accent="success" testId="kpi-present" />
        <StatCard label="Checked out today" value={completedToday} hint="completed shifts" icon={LogOut} accent="warning" testId="kpi-checked-out" />
        <StatCard label="Total hours" value={`${totalHours.toFixed(1)}h`} hint="current filtered view" icon={Clock} accent="accent" testId="kpi-hours" />
      </div>

      <Card className="border-border rounded-xl">
        <CardHeader className="space-y-3 sm:space-y-0 sm:flex sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="font-display text-base">Attendance history</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isAdminView ? "All employees" : isTeamView ? "You and your reporting team" : "Your records"}
            </p>
          </div>
          <div className="text-xs text-muted-foreground">
            {lastRecordUpdatedAt ? `Last updated ${toTimeOnly(lastRecordUpdatedAt)}` : "No records loaded yet"}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="control-panel flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={showEmployeeColumns ? "Search employee, department, date..." : "Search history..."}
                className="pl-9"
                data-testid="att-search"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full sm:w-[170px]" data-testid="att-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="Present">Present</SelectItem>
                <SelectItem value="Late">Late</SelectItem>
                <SelectItem value="Checked Out">Checked Out</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <Button variant="outline" onClick={loadHistory} disabled={loading} className="flex-1 sm:flex-none">
                <RefreshCw className={loading ? "h-4 w-4 mr-1.5 animate-spin" : "h-4 w-4 mr-1.5"} />
                Refresh
              </Button>
              <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="Download attendance history">
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border">
            <div className="overflow-x-auto">
            <Table className="data-table">
              <TableHeader>
                <TableRow>
                  {showEmployeeColumns && <TableHead>Employee</TableHead>}
                  {showEmployeeColumns && <TableHead>Department</TableHead>}
                  <TableHead>Date</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead>Check-out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  Array.from({ length: 4 }).map((_, index) => (
                    <TableRow key={`attendance-skeleton-${index}`}>
                      {showEmployeeColumns && (
                        <TableCell>
                          <div className="h-10 w-40 rounded-md skeleton-shimmer" />
                        </TableCell>
                      )}
                      {showEmployeeColumns && <TableCell><div className="h-4 w-24 rounded skeleton-shimmer" /></TableCell>}
                      <TableCell><div className="h-4 w-24 rounded skeleton-shimmer" /></TableCell>
                      <TableCell><div className="h-4 w-20 rounded skeleton-shimmer" /></TableCell>
                      <TableCell><div className="h-4 w-20 rounded skeleton-shimmer" /></TableCell>
                      <TableCell><div className="h-4 w-16 rounded skeleton-shimmer" /></TableCell>
                      <TableCell><div className="h-6 w-20 rounded-full skeleton-shimmer" /></TableCell>
                    </TableRow>
                  ))
                )}
                {!loading && visibleRecords.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={showEmployeeColumns ? 7 : 5}>
                      <div className="py-8">
                        <EmptyState
                          icon={CalendarIcon}
                          title="No attendance records found"
                          description={normalizedSearch || status !== "all"
                            ? "Try clearing search or filters to see more results."
                            : "Check in to create your first attendance record."}
                          action={(normalizedSearch || status !== "all") ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSearch("");
                                setStatus("all");
                              }}
                            >
                              Clear filters
                            </Button>
                          ) : null}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )}
                {!loading && visibleRecords.map((record) => (
                  <TableRow key={record.id} data-testid={`att-row-${record.id}`}>
                    {showEmployeeColumns && (
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={record.avatar || undefined} />
                            <AvatarFallback>{initials(record.employeeName || "Employee")}</AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-sm">{record.employeeName}</span>
                        </div>
                      </TableCell>
                    )}
                    {showEmployeeColumns && <TableCell className="text-sm">{record.department || "-"}</TableCell>}
                    <TableCell className="text-sm">{toDateOnly(record.date)}</TableCell>
                    <TableCell className="font-mono text-sm">{toTimeOnly(record.checkIn)}</TableCell>
                    <TableCell className="font-mono text-sm">{toTimeOnly(record.checkOut)}</TableCell>
                    <TableCell className="font-mono text-sm">{Number(record.hours || 0).toFixed(1)}h</TableCell>
                    <TableCell><StatusBadge status={record.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
