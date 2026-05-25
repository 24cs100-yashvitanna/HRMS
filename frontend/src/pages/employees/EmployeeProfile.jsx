import { useParams, Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Mail, Phone, MapPin, Calendar, Briefcase, Building, Users, FileText, Activity, Download, Edit3 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";

import { EMPLOYEES as MOCK_EMPLOYEES } from "@/mock-data";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";
import { getDirectReports, getManagerOptions, getReportingPath } from "@/utils/hierarchy";
import { initials, formatCurrency, formatDate } from "@/utils/format";

const EMPLOYEES = MOCK_EMPLOYEES;

const editSchema = z.object({
  firstName: z.string().trim().min(2, "First name must be at least 2 characters"),
  lastName: z.string().trim().min(2, "Last name must be at least 2 characters"),
  email: z.string().trim().email("Enter a valid work email"),
  phone: z.string().trim().min(7, "Phone must be at least 7 characters"),
  department: z.string().min(1, "Select a department"),
  designation: z.string().trim().min(2, "Designation must be at least 2 characters"),
  designationId: z.string().optional(),
  role: z.string().min(1, "Select an access role"),
  employmentType: z.string().min(1, "Select employment type"),
  location: z.string().trim().min(2, "Location must be at least 2 characters"),
  startDate: z.string().min(4, "Select a start date"),
  salary: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid salary"),
  avatar: z.string().trim().optional().refine((value) => !value || /^https?:\/\/\S+$/i.test(value), "Enter a valid avatar URL"),
  reportingManagerId: z.string().optional(),
});

function avatarSrc(avatar) {
  return typeof avatar === "string" && avatar.trim() ? avatar : undefined;
}

function getErrorDescription(error) {
  return getApiErrorMessage(error, "Please check the employee details and try again.");
}

function splitEmployeeName(employee) {
  if (employee.firstName || employee.lastName) {
    return {
      firstName: employee.firstName || employee.name?.split(" ")[0] || "",
      lastName: employee.lastName || employee.name?.split(" ").slice(1).join(" ") || "",
    };
  }

  const [firstName = "", ...rest] = (employee.name || "").split(" ");
  return { firstName, lastName: rest.join(" ") };
}

function getEditDefaults(employee) {
  const name = splitEmployeeName(employee);

  return {
    firstName: name.firstName,
    lastName: name.lastName,
    email: employee.email || "",
    phone: employee.phone || "",
    department: employee.departmentId || "",
    designation: employee.designation || employee.title || "",
    designationId: employee.designationId || "",
    role: employee.role || "employee",
    employmentType: employee.employmentType || "Full-time",
    location: employee.location || "",
    startDate: employee.joinedAt || "",
    salary: employee.salary ? String(employee.salary) : "0",
    avatar: employee.avatar || "",
    reportingManagerId: employee.reportingManagerId || "__none__",
  };
}

const DOCUMENTS = [
  { name: "Offer Letter.pdf", size: "224 KB", date: "2024-01-15", type: "Onboarding" },
  { name: "ID Verification.pdf", size: "1.2 MB", date: "2024-01-15", type: "Compliance" },
  { name: "Tax Form W4.pdf", size: "112 KB", date: "2024-01-16", type: "Tax" },
  { name: "NDA — Signed.pdf", size: "180 KB", date: "2024-01-15", type: "Legal" },
  { name: "Performance Review Q4.pdf", size: "340 KB", date: "2025-12-20", type: "Review" },
];

const TIMELINE = [
  { date: "2026-02-08", event: "Submitted Q1 self-assessment", type: "review" },
  { date: "2026-01-22", event: "Promoted to Senior Engineer", type: "promotion" },
  { date: "2025-12-15", event: "Completed Q4 performance review", type: "review" },
  { date: "2025-09-04", event: "Took 5 days annual leave", type: "leave" },
  { date: "2024-01-15", event: "Joined Futurrizon HR", type: "milestone" },
];

export default function EmployeeProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const employees = usePeopleStore((s) => s.employees);
  const departments = usePeopleStore((s) => s.departments);
  const designations = usePeopleStore((s) => s.designations);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const fetchEmployeeById = usePeopleStore((s) => s.fetchEmployeeById);
  const updateEmployee = usePeopleStore((s) => s.updateEmployee);
  const [editOpen, setEditOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const e = employees.find(x => x.id === id) || EMPLOYEES[0];
  const manager = e.reportingManagerId ? employees.find((employee) => employee.id === e.reportingManagerId) : null;
  const directReports = getDirectReports(employees, e);
  const reportingPath = getReportingPath(employees, e);
  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: getEditDefaults(e),
  });
  const selectedDepartment = watch("department");
  const managerOptions = useMemo(
    () => getManagerOptions(employees, selectedDepartment || null).filter((option) => option.value !== e.id),
    [employees, selectedDepartment, e.id]
  );
  const designationOptions = useMemo(
    () => designations.filter((designation) => !designation.departmentId || designation.departmentId === selectedDepartment),
    [designations, selectedDepartment]
  );

  useEffect(() => {
    fetchEmployeeById(id);
    fetchOrganizationStructure();
  }, [fetchEmployeeById, fetchOrganizationStructure, id]);

  useEffect(() => {
    if (editOpen) reset(getEditDefaults(e));
  }, [e, editOpen, reset]);

  const onEditSubmit = async (data) => {
    setIsSubmitting(true);

    try {
      const department = departments.find((item) => item.id === data.department) || departments[0] || { name: e.department };
      const reportingManager = employees.find((employee) => employee.id === data.reportingManagerId) || null;
      const designation = data.designation.trim();
      const updated = await updateEmployee(e.id, {
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        name: `${data.firstName.trim()} ${data.lastName.trim()}`,
        email: data.email.trim(),
        phone: data.phone.trim(),
        departmentId: data.department,
        department: department.name,
        designation,
        designationId: data.designationId || null,
        title: designation,
        role: data.role,
        employmentType: data.employmentType,
        location: data.location.trim(),
        joinedAt: data.startDate,
        salary: Number(data.salary),
        avatar: data.avatar?.trim() || null,
        reportingManagerId: data.reportingManagerId === "__none__" ? null : data.reportingManagerId || null,
        reportingManagerName: reportingManager?.name || null,
        manager: reportingManager?.name || "—",
        isManager: /manager|lead|head/i.test(designation),
      });

      toast.success("Employee updated", { description: `${updated.name} was saved successfully.` });
      setEditOpen(false);
    } catch (error) {
      toast.error("Unable to update employee", {
        description: getErrorDescription(error),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const fld = (label, name, type = "text", placeholder = "") => (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      <Input type={type} placeholder={placeholder} {...register(name)} data-testid={`edit-${name}`} />
      {errors[name] && <p className="text-xs text-destructive">{errors[name].message}</p>}
    </div>
  );

  return (
    <div className="space-y-6" data-testid="employee-profile-page">
      <Link to="/employees" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to employees
      </Link>

      {/* Header card */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex flex-wrap items-start gap-5 justify-between">
          <div className="flex items-start gap-5 flex-1 min-w-0">
            <Avatar className="h-20 w-20 ring-2 ring-border">
              <AvatarImage src={avatarSrc(e.avatar)} />
              <AvatarFallback className="text-xl">{initials(e.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-2xl font-semibold tracking-tight">{e.name}</h2>
                <StatusBadge status={e.status} />
              </div>
              <div className="text-sm text-muted-foreground mt-1">{e.title} · {e.department}</div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {e.email}</span>
                <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {e.phone}</span>
                <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {e.location}</span>
                <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Joined {formatDate(e.joinedAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" data-testid="profile-message-btn">Message</Button>
            <Button onClick={() => setEditOpen(true)} data-testid="profile-edit-btn"><Edit3 className="h-4 w-4 mr-1.5" /> Edit</Button>
          </div>
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Edit employee</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit(onEditSubmit)} className="space-y-5">
            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Personal information</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {fld("First name", "firstName", "text", "e.g. Avery")}
                {fld("Last name", "lastName", "text", "e.g. Vela")}
                {fld("Work email", "email", "email", "name@futurrizon.co")}
                {fld("Phone", "phone", "tel", "+1 (555) 123-4567")}
                {fld("Avatar URL", "avatar", "url", "https://example.com/avatar.jpg")}
              </CardContent>
            </Card>

            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Role & employment</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department</label>
                  <Select value={watch("department")} onValueChange={(v) => setValue("department", v, { shouldValidate: true })}>
                    <SelectTrigger data-testid="edit-department"><SelectValue placeholder="Select department" /></SelectTrigger>
                    <SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                  </Select>
                  {errors.department && <p className="text-xs text-destructive">{errors.department.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Designation</label>
                  <Select
                    value={watch("designationId") || ""}
                    onValueChange={(v) => {
                      const selected = designationOptions.find((designationOption) => designationOption.id === v);
                      setValue("designationId", v, { shouldValidate: true });
                      setValue("designation", selected?.name || "", { shouldValidate: true });
                    }}
                  >
                    <SelectTrigger data-testid="edit-designation"><SelectValue placeholder="Select designation" /></SelectTrigger>
                    <SelectContent>
                      {designationOptions.map((designationOption) => (
                        <SelectItem key={designationOption.id} value={designationOption.id}>{designationOption.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.designation && <p className="text-xs text-destructive">{errors.designation.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Access role</label>
                  <Select value={watch("role")} onValueChange={(v) => setValue("role", v, { shouldValidate: true })}>
                    <SelectTrigger data-testid="edit-role"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employee">Employee</SelectItem>
                      <SelectItem value="hr">HR</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Employment type</label>
                  <Select value={watch("employmentType")} onValueChange={(v) => setValue("employmentType", v, { shouldValidate: true })}>
                    <SelectTrigger data-testid="edit-emp-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Full-time">Full-time</SelectItem>
                      <SelectItem value="Part-time">Part-time</SelectItem>
                      <SelectItem value="Contract">Contract</SelectItem>
                      <SelectItem value="Intern">Intern</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reporting manager</label>
                  <Select value={watch("reportingManagerId")} onValueChange={(v) => setValue("reportingManagerId", v, { shouldValidate: true })}>
                    <SelectTrigger data-testid="edit-reporting-manager"><SelectValue placeholder="Select manager" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No manager / top level</SelectItem>
                      {managerOptions.map((managerOption) => (
                        <SelectItem key={managerOption.value} value={managerOption.value}>
                          {managerOption.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">Choose the reporting manager for hierarchy-based approvals and team visibility.</p>
                </div>
                {fld("Location", "location", "text", "e.g. Berlin, DE")}
                {fld("Start date", "startDate", "date")}
                {fld("Annual salary (INR)", "salary", "number", "850000")}
              </CardContent>
            </Card>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)} disabled={isSubmitting} data-testid="edit-cancel-btn">Cancel</Button>
              <Button type="submit" disabled={isSubmitting} data-testid="edit-submit-btn">
                {isSubmitting ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="overview" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="documents" data-testid="tab-documents">Documents</TabsTrigger>
          <TabsTrigger value="timeline" data-testid="tab-timeline">Timeline</TabsTrigger>
          <TabsTrigger value="compensation" data-testid="tab-comp">Compensation</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Personal & employment</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                {[
                  ["Employee ID", e.code],
                  ["Department", e.department],
                  ["Title", e.title],
                  ["Employment type", e.employmentType],
                  ["Manager", manager?.name || e.manager],
                  ["Reports to chain", reportingPath.length ? reportingPath.map((item) => item.name).join(" → ") : "—"],
                  ["Location", e.location],
                  ["Date of birth", formatDate(e.birthday)],
                  ["Joined", formatDate(e.joinedAt)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div>
                    <div className="font-medium mt-0.5">{v}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base">Skills</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(e.skills?.length ? e.skills : ["Communication", "Leadership", "Strategy"]).map(s => (
                  <Badge key={s} variant="secondary" className="bg-muted">{s}</Badge>
                ))}
              </CardContent>
              <Separator />
              <CardHeader><CardTitle className="font-display text-base">Quick stats</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Leave balance</span><span className="font-semibold">13 / 24 days</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Performance rating</span><span className="font-semibold">4.6 / 5.0</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Goals on track</span><span className="font-semibold">4 / 6</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tenure</span><span className="font-semibold">2 yrs 1 mo</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Direct reports</span><span className="font-semibold">{directReports.length}</span></div>
              </CardContent>
            </Card>

            {directReports.length > 0 && (
              <Card className="border-border rounded-xl shadow-none lg:col-span-3">
                <CardHeader><CardTitle className="font-display text-base">Reporting hierarchy</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Direct reports</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {directReports.map((report) => (
                        <Badge key={report.id} variant="secondary" className="bg-muted">{report.name}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Reporting chain</div>
                    <div className="mt-2 text-muted-foreground">{reportingPath.length ? reportingPath.map((item) => item.name).join(" → ") : "—"}</div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Documents</CardTitle>
              <Button variant="outline" size="sm" data-testid="docs-upload-btn">Upload</Button>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                {DOCUMENTS.map((d, i) => (
                  <div key={i} className="py-3 flex items-center gap-3" data-testid={`doc-${i}`}>
                    <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{d.name}</div>
                      <div className="text-xs text-muted-foreground">{d.type} · {d.size} · {formatDate(d.date)}</div>
                    </div>
                    <Button variant="ghost" size="icon"><Download className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Activity timeline</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative border-l border-border pl-6 space-y-6">
                {TIMELINE.map((t, i) => (
                  <li key={i} className="relative" data-testid={`timeline-${i}`}>
                    <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full bg-accent ring-4 ring-background" />
                    <div className="text-xs text-muted-foreground">{formatDate(t.date)}</div>
                    <div className="text-sm font-medium mt-0.5">{t.event}</div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="compensation">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Compensation summary</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 text-sm">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Annual salary</div>
                <div className="kpi-number mt-1">{formatCurrency(e.salary)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Monthly gross</div>
                <div className="kpi-number mt-1">{formatCurrency(e.salary / 12)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Last bonus</div>
                <div className="kpi-number mt-1">{formatCurrency(e.salary * 0.08)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Next review</div>
                <div className="kpi-number mt-1">Mar 31</div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
