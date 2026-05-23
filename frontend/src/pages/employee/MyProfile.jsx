import { useState } from "react";
import { Mail, Phone, MapPin, Calendar, Edit3, Upload, FileText, Shield, Building, BadgeCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";

import { useAuthStore } from "@/store/authStore";
import { employeeService } from "@/services/employeeService";
import { usePeopleStore } from "@/store/peopleStore";
import { getDirectReports, getReportingPath } from "@/utils/hierarchy";
import { initials, formatDate, formatCurrency } from "@/utils/format";

const EMPLOYEES = employeeService.getEmployees();

const DOCUMENTS = [
  { name: "Offer Letter.pdf", size: "224 KB", date: "2024-04-12", type: "Onboarding" },
  { name: "ID Proof.pdf", size: "1.2 MB", date: "2024-04-12", type: "Compliance" },
  { name: "Tax Form W4.pdf", size: "112 KB", date: "2024-04-13", type: "Tax" },
  { name: "Bank Details.pdf", size: "84 KB", date: "2024-04-13", type: "Payroll" },
];

export default function MyProfile() {
  const user = useAuthStore((s) => s.user);
  const employees = usePeopleStore((s) => s.employees);
  const baseEmp = employees.find((e) => e.id === user?.employeeId) || EMPLOYEES[8];
  const me = { ...baseEmp, ...user, salary: baseEmp.salary, code: baseEmp.code };
  const manager = me.reportingManagerId ? employees.find((employee) => employee.id === me.reportingManagerId) : null;
  const directReports = getDirectReports(employees, me);
  const reportingPath = getReportingPath(employees, me);

  const [editing, setEditing] = useState(false);

  return (
    <div className="space-y-6" data-testid="my-profile-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">My workspace · Personal</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">My profile</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage your personal information, documents and emergency details.</p>
        </div>
        <Button variant={editing ? "default" : "outline"} onClick={() => { setEditing(e => !e); if (editing) toast.success("Profile updated"); }} data-testid="profile-edit-toggle">
          <Edit3 className="h-4 w-4 mr-1.5" /> {editing ? "Save changes" : "Edit details"}
        </Button>
      </div>

      {/* Header card */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar className="h-20 w-20 ring-2 ring-border">
            <AvatarImage src={me.avatar} />
            <AvatarFallback className="text-xl">{initials(me.name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{me.name}</h2>
              <StatusBadge status="Active" />
              <Badge variant="secondary" className="bg-muted"><BadgeCheck className="h-3 w-3 mr-1" /> {me.designation}</Badge>
            </div>
            <div className="text-sm text-muted-foreground mt-1">{me.title} · {me.department}</div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {me.email}</span>
              <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {me.phone}</span>
              <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {me.location}</span>
              <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Joined {formatDate(me.joinedAt)}</span>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="personal" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="personal" data-testid="my-tab-personal">Personal</TabsTrigger>
          <TabsTrigger value="employment" data-testid="my-tab-emp">Employment</TabsTrigger>
          <TabsTrigger value="bank" data-testid="my-tab-bank">Bank & emergency</TabsTrigger>
          <TabsTrigger value="documents" data-testid="my-tab-docs">Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Personal details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                ["Full name", me.name],
                ["Email", me.email],
                ["Phone", me.phone],
                ["Date of birth", formatDate(me.birthday)],
                ["Location", me.location],
                ["Address", "Rua Lemos 12, Lisbon"],
              ].map(([label, val]) => (
                <div key={label} className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
                  {editing ? <Input defaultValue={val} /> : <div className="text-sm font-medium py-2">{val}</div>}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="employment">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Employment information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                ["Employee ID", me.code],
                ["Designation", me.designation],
                ["Department", me.department],
                ["Manager", manager?.name || me.manager || "Maya Okonkwo"],
                ["Reports to chain", reportingPath.length ? reportingPath.map((item) => item.name).join(" → ") : "—"],
                ["Employment type", me.employmentType || "Full-time"],
                ["Joined", formatDate(me.joinedAt)],
                ["Annual salary", formatCurrency(me.salary)],
                ["Currency", "INR"],
              ].map(([label, val]) => (
                <div key={label}>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
                  <div className="text-sm font-medium mt-1">{val}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bank">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base flex items-center gap-2"><Building className="h-4 w-4" /> Bank details</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {[["Account holder", me.name], ["Bank name", "Caixa Geral de Depósitos"], ["IBAN", "PT50 0035 0000 1234 5678 9012"], ["SWIFT", "CGDIPTPL"]].map(([k, v]) => (
                  <div key={k} className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k}</label>
                    {editing ? <Input defaultValue={v} /> : <div className="text-sm font-medium font-mono">{v}</div>}
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-border rounded-xl shadow-none">
              <CardHeader><CardTitle className="font-display text-base flex items-center gap-2"><Shield className="h-4 w-4" /> Emergency contact</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {[["Contact name", "Anika Khan"], ["Relationship", "Spouse"], ["Phone", "+44 7700 900123"], ["Email", "anika.k@mail.com"]].map(([k, v]) => (
                  <div key={k} className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k}</label>
                    {editing ? <Input defaultValue={v} /> : <div className="text-sm font-medium">{v}</div>}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">My documents</CardTitle>
              <Button variant="outline" size="sm" onClick={() => toast.success("File uploaded")} data-testid="my-docs-upload"><Upload className="h-4 w-4 mr-1.5" /> Upload</Button>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {DOCUMENTS.map((d, i) => (
                <div key={i} className="py-3 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center"><FileText className="h-5 w-5 text-muted-foreground" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{d.name}</div>
                    <div className="text-xs text-muted-foreground">{d.type} · {d.size} · {formatDate(d.date)}</div>
                  </div>
                  <Button variant="ghost" size="sm">View</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
