import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Calendar, Download, Edit3, FileText, Mail, Phone, Upload } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { employeeDocumentService } from "@/services/employeeDocumentService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { getDirectReports, getReportingPath } from "@/utils/hierarchy";
import { formatDate, initials } from "@/utils/format";

export default function MyProfile() {
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const fetchEmployeeById = usePeopleStore((s) => s.fetchEmployeeById);
  const updateEmployee = usePeopleStore((s) => s.updateEmployee);
  const employee = employees.find((item) => String(item.id) === String(user?.employeeId)) || user;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [form, setForm] = useState({ name: "", phone: "", avatar: "" });
  const reportingPath = useMemo(() => getReportingPath(employees, employee), [employees, employee]);
  const directReports = useMemo(() => getDirectReports(employees, employee), [employees, employee]);

  const loadDocuments = async () => {
    if (!user?.employeeId) return;
    try {
      setDocuments(await employeeDocumentService.fetchDocuments(user.employeeId));
    } catch (error) {
      toast.error("Unable to load documents", { description: getApiErrorMessage(error) });
    }
  };

  useEffect(() => {
    if (user?.employeeId) {
      fetchEmployeeById(user.employeeId);
      loadDocuments();
    }
  }, [user?.employeeId]);

  useEffect(() => {
    setForm({ name: employee?.name || "", phone: employee?.phone || "", avatar: employee?.avatar || "" });
  }, [employee?.id, employee?.name, employee?.phone, employee?.avatar]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await updateEmployee(user.employeeId, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        avatar: form.avatar.trim() || null,
      });
      toast.success("Profile updated");
      setEditing(false);
    } catch (error) {
      toast.error("Unable to update profile", { description: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const toggleEditing = () => {
    if (editing) saveProfile();
    else setEditing(true);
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
      await employeeDocumentService.uploadDocument(user.employeeId, data);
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
      const { blob, filename } = await employeeDocumentService.downloadDocument(user.employeeId, item.id);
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
    <div className="module-shell" data-testid="my-profile-page">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="overline">My workspace - Personal</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">My profile</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage your personal information and documents.</p>
        </div>
        <Button variant={editing ? "default" : "outline"} onClick={toggleEditing} disabled={saving} data-testid="profile-edit-toggle">
          <Edit3 className="h-4 w-4 mr-1.5" /> {editing ? (saving ? "Saving..." : "Save changes") : "Edit details"}
        </Button>
      </div>

      <div className="surface-card rounded-xl p-6 sm:p-7">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar className="h-20 w-20 ring-2 ring-border">
            <AvatarImage src={employee?.avatar} />
            <AvatarFallback className="text-xl">{initials(employee?.name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-display text-2xl font-semibold">{employee?.name}</h2>
              <StatusBadge status={employee?.status || "Active"} />
              <Badge variant="secondary" className="bg-muted"><BadgeCheck className="h-3 w-3 mr-1" /> {employee?.designation}</Badge>
            </div>
            <div className="text-sm text-muted-foreground mt-1">{employee?.title || employee?.designation} - {employee?.department}</div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {employee?.email}</span>
              <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {employee?.phone || "-"}</span>
              <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Joined {formatDate(employee?.joinedAt || employee?.joiningDate)}</span>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="personal" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="employment">Employment</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Personal details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Editable label="Full name" editing={editing} value={form.name} onChange={(value) => setForm({ ...form, name: value })} />
              <ReadOnly label="Email" value={employee?.email} />
              <Editable label="Phone" editing={editing} value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />
              <Editable label="Avatar URL" editing={editing} value={form.avatar} onChange={(value) => setForm({ ...form, avatar: value })} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="employment">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Employment information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <ReadOnly label="Employee ID" value={employee?.code || employee?.id} />
              <ReadOnly label="Designation" value={employee?.designation} />
              <ReadOnly label="Department" value={employee?.department} />
              <ReadOnly label="Reports to chain" value={reportingPath.length ? reportingPath.map((item) => item.name).join(" -> ") : "-"} />
              <ReadOnly label="Direct reports" value={directReports.length} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="border-border rounded-xl">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <CardTitle className="font-display text-base">My documents</CardTitle>
              <Button variant="outline" size="sm" asChild disabled={uploading} data-testid="my-docs-upload">
                <label className="cursor-pointer">
                  <Upload className="h-4 w-4 mr-1.5" /> {uploading ? "Uploading..." : "Upload"}
                  <input type="file" className="hidden" onChange={uploadDocument} />
                </label>
              </Button>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {!documents.length && <div className="py-8 text-center text-sm text-muted-foreground">No documents uploaded yet.</div>}
              {documents.map((document) => (
                <div key={document.id} className="flex items-center gap-3 py-3">
                  <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center"><FileText className="h-5 w-5 text-muted-foreground" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{document.name}</div>
                    <div className="text-xs text-muted-foreground">{document.type} - {document.size} - {formatDate(document.uploadedAt)}</div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => downloadDocument(document)}><Download className="h-4 w-4 mr-1" /> View</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Editable({ label, editing, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      {editing ? <Input value={value || ""} onChange={(event) => onChange(event.target.value)} /> : <div className="text-sm font-medium py-2">{value || "-"}</div>}
    </div>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className="text-sm font-medium mt-1">{value || "-"}</div>
    </div>
  );
}
