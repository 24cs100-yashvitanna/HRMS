import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Calendar, Download, Edit3, FileText, Mail, MapPin, Phone, Upload } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/StatusBadge";
import { employeeDocumentService } from "@/services/employeeDocumentService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";
import { useAuthStore } from "@/store/authStore";
import { getDirectReports, getManagerOptions, getReportingPath } from "@/utils/hierarchy";
import { formatDate, initials } from "@/utils/format";

const splitName = (name = "") => {
  const [firstName = "", ...rest] = name.split(" ");
  return { firstName, lastName: rest.join(" ") };
};

const avatarSrc = (avatar) => (typeof avatar === "string" && avatar.trim() ? avatar : undefined);

export default function EmployeeProfile() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);
  const employees = usePeopleStore((s) => s.employees);
  const departments = usePeopleStore((s) => s.departments);
  const designations = usePeopleStore((s) => s.designations);
  const fetchEmployeeById = usePeopleStore((s) => s.fetchEmployeeById);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const updateEmployee = usePeopleStore((s) => s.updateEmployee);
  const [profile, setProfile] = useState(null);
  const employee = profile;
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [loadMessage, setLoadMessage] = useState("Loading employee profile...");
  const [form, setForm] = useState({});

  const manager = employee?.reportingManagerId ? employees.find((item) => String(item.id) === String(employee.reportingManagerId)) : null;
  const directReports = employee ? getDirectReports(employees, employee) : [];
  const reportingPath = employee ? getReportingPath(employees, employee) : [];
  const selectedDepartment = form.departmentId || "";
  const managerOptions = useMemo(
    () => getManagerOptions(employees, selectedDepartment || null).filter((option) => String(option.value) !== String(employee?.id)),
    [employees, selectedDepartment, employee?.id]
  );
  const designationOptions = useMemo(
    () => designations.filter((designation) => !designation.departmentId || String(designation.departmentId) === String(selectedDepartment)),
    [designations, selectedDepartment]
  );

  const resetForm = (target = employee) => {
    if (!target) return;
    const name = splitName(target.name);
    setForm({
      firstName: name.firstName,
      lastName: name.lastName,
      email: target.email || "",
      phone: target.phone || "",
      avatar: target.avatar || "",
      departmentId: target.departmentId ? String(target.departmentId) : "",
      designationId: target.designationId ? String(target.designationId) : "",
      designation: target.designation || target.title || "",
      role: target.role || "employee",
      status: target.status || "Active",
      reportingManagerId: target.reportingManagerId ? String(target.reportingManagerId) : "__none__",
      joiningDate: target.joinedAt || target.joiningDate?.slice?.(0, 10) || "",
      salary: String(target.salary || target.annualSalary || ""),
      salaryEffectiveFrom: target.salaryEffectiveFrom?.slice?.(0, 10) || new Date().toISOString().slice(0, 10),
    });
  };

  const loadDocuments = async () => {
    try {
      setDocuments(await employeeDocumentService.fetchDocuments(id));
    } catch (error) {
      toast.error("Unable to load employee documents", { description: getApiErrorMessage(error) });
    }
  };

  useEffect(() => {
    fetchOrganizationStructure();
    setProfile(null);
    fetchEmployeeById(id).then((loaded) => {
      if (loaded && String(loaded.id) === String(id)) {
        setProfile(loaded);
      } else {
        setLoadMessage("Employee not found or not visible to your role.");
      }
    });
    loadDocuments();
  }, [id]);

  useEffect(() => {
    resetForm(employee);
  }, [employee?.id]);

  useEffect(() => {
    if (location.state?.openEdit && employee) setEditOpen(true);
  }, [location.state, employee]);

  if (!employee) {
    return (
      <div className="space-y-4" data-testid="employee-profile-page">
        <Link to="/employees" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to employees
        </Link>
        <Card className="border-border rounded-xl">
          <CardContent className="p-6 text-sm text-muted-foreground">{loadMessage}</CardContent>
        </Card>
      </div>
    );
  }

  const saveEmployee = async () => {
    setSaving(true);
    try {
      const department = departments.find((item) => String(item.id) === String(form.departmentId));
      const designation = designationOptions.find((item) => String(item.id) === String(form.designationId));
      await updateEmployee(employee.id, {
        name: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        avatar: form.avatar.trim() || null,
        departmentId: form.departmentId,
        department: department?.name,
        designationId: form.designationId || null,
        designation: designation?.name || form.designation,
        role: form.role,
        status: form.status,
        joinedAt: form.joiningDate,
        reportingManagerId: form.reportingManagerId === "__none__" ? null : form.reportingManagerId,
        salary: form.salary,
        salaryEffectiveFrom: form.salaryEffectiveFrom,
        currency: employee.currency || "INR",
      });
      toast.success("Employee updated", { description: employee.name });
      setEditOpen(false);
    } catch (error) {
      toast.error("Unable to update employee", { description: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const uploadDocument = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("type", "Employee");
      await employeeDocumentService.uploadDocument(employee.id, data);
      toast.success("Document uploaded", { description: file.name });
      await loadDocuments();
    } catch (error) {
      toast.error("Unable to upload document", { description: getApiErrorMessage(error) });
    } finally {
      setUploading(false);
    }
  };

  const downloadDocument = async (item) => {
    try {
      const { blob, filename } = await employeeDocumentService.downloadDocument(employee.id, item.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename || item.name;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error("Unable to download document", { description: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="space-y-6" data-testid="employee-profile-page">
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      <div className="surface-card rounded-xl p-6">
        <div className="flex flex-wrap items-start gap-5 justify-between">
          <div className="flex items-start gap-5 flex-1 min-w-0">
            <Avatar className="h-20 w-20 ring-2 ring-border">
              <AvatarImage src={avatarSrc(employee.avatar)} />
              <AvatarFallback className="text-xl">{initials(employee.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-2xl font-semibold">{employee.name}</h2>
                <StatusBadge status={employee.status} />
              </div>
              <div className="text-sm text-muted-foreground mt-1">{employee.title} - {employee.department}</div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {employee.email}</span>
                <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {employee.phone || "-"}</span>
                <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {employee.location || "-"}</span>
                <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Joined {formatDate(employee.joinedAt || employee.joiningDate)}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" disabled data-testid="profile-message-btn">Message</Button>
            <Button onClick={() => { resetForm(employee); setEditOpen(true); }} data-testid="profile-edit-btn"><Edit3 className="h-4 w-4 mr-1.5" /> Edit</Button>
          </div>
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-display">Edit employee</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="First name" value={form.firstName} onChange={(value) => setForm({ ...form, firstName: value })} />
            <Field label="Last name" value={form.lastName} onChange={(value) => setForm({ ...form, lastName: value })} />
            <Field label="Work email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} />
            <Field label="Phone" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />
            <Field label="Avatar URL" value={form.avatar} onChange={(value) => setForm({ ...form, avatar: value })} />
            <Field label="Start date" type="date" value={form.joiningDate} onChange={(value) => setForm({ ...form, joiningDate: value })} />
            <Field label="Annual salary (INR)" type="number" value={form.salary} onChange={(value) => setForm({ ...form, salary: value })} />
            <Field label="Salary effective from" type="date" value={form.salaryEffectiveFrom} onChange={(value) => setForm({ ...form, salaryEffectiveFrom: value })} />
            <SelectField label="Department" value={form.departmentId} onChange={(value) => setForm({ ...form, departmentId: value, designationId: "" })}>
              {departments.map((department) => <SelectItem key={department.id} value={department.id}>{department.name}</SelectItem>)}
            </SelectField>
            <SelectField label="Designation" value={form.designationId} onChange={(value) => setForm({ ...form, designationId: value })}>
              {designationOptions.map((designation) => <SelectItem key={designation.id} value={designation.id}>{designation.name}</SelectItem>)}
            </SelectField>
            <SelectField label="Role" value={form.role} onChange={(value) => setForm({ ...form, role: value })}>
              <SelectItem value="employee">Employee</SelectItem>
              <SelectItem value="hr">HR</SelectItem>
              {currentUser?.role === "admin" && <SelectItem value="admin">Admin</SelectItem>}
            </SelectField>
            <SelectField label="Status" value={form.status} onChange={(value) => setForm({ ...form, status: value })}>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="On Leave">On Leave</SelectItem>
              <SelectItem value="Probation">Probation</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
            </SelectField>
            <SelectField label="Reporting manager" value={form.reportingManagerId} onChange={(value) => setForm({ ...form, reportingManagerId: value })}>
              <SelectItem value="__none__">No manager</SelectItem>
              {managerOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={saveEmployee} disabled={saving}>{saving ? "Saving..." : "Save changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="overview" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-5">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Personal & employment</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <Info label="Employee ID" value={employee.code || employee.id} />
              <Info label="Department" value={employee.department} />
              <Info label="Title" value={employee.title || employee.designation} />
              <Info label="Manager" value={manager?.name || employee.reportingManagerName || "-"} />
              <Info label="Reports to chain" value={reportingPath.length ? reportingPath.map((item) => item.name).join(" -> ") : "-"} />
              <Info label="Direct reports" value={directReports.length} />
            </CardContent>
          </Card>
          {!!directReports.length && (
            <Card className="border-border rounded-xl">
              <CardHeader><CardTitle className="font-display text-base">Reporting hierarchy</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {directReports.map((report) => <Badge key={report.id} variant="secondary" className="bg-muted">{report.name}</Badge>)}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="documents">
          <Card className="border-border rounded-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Documents</CardTitle>
              <Button variant="outline" size="sm" asChild disabled={uploading} data-testid="docs-upload-btn">
                <label className="cursor-pointer">
                  <Upload className="h-4 w-4 mr-1.5" /> {uploading ? "Uploading..." : "Upload"}
                  <input type="file" className="hidden" onChange={uploadDocument} />
                </label>
              </Button>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {!documents.length && <div className="py-8 text-center text-sm text-muted-foreground">No documents uploaded yet.</div>}
              {documents.map((document, index) => (
                <div key={document.id} className="py-3 flex items-center gap-3" data-testid={`doc-${index}`}>
                  <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{document.name}</div>
                    <div className="text-xs text-muted-foreground">{document.type} - {document.size} - {formatDate(document.uploadedAt)}</div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => downloadDocument(document)}><Download className="h-4 w-4" /></Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Activity timeline</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">Employee timeline data is not available for this profile yet.</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      <Input type={type} value={value || ""} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function SelectField({ label, value, onChange, children }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-medium mt-0.5">{value || "-"}</div>
    </div>
  );
}
