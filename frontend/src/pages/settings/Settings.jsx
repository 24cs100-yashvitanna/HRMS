import { useState } from "react";
import { Building2, Users, Shield, Bell, User, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

import { COMPANY } from "@/mock-data";
import { employeeService } from "@/services/employeeService";
import { useAuthStore } from "@/store/authStore";
import { initials } from "@/utils/format";

const DEPARTMENTS = employeeService.getDepartments();
const ROLES = employeeService.getRoles();

export default function Settings() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div>
        <p className="overline">Workspace</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Manage your company, team structure, permissions and personal preferences.</p>
      </div>

      <Tabs defaultValue="company" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="company" data-testid="set-tab-co"><Building2 className="h-3.5 w-3.5 mr-1.5" /> Company</TabsTrigger>
          <TabsTrigger value="departments" data-testid="set-tab-dept"><Users className="h-3.5 w-3.5 mr-1.5" /> Departments</TabsTrigger>
          <TabsTrigger value="roles" data-testid="set-tab-role"><Shield className="h-3.5 w-3.5 mr-1.5" /> Roles</TabsTrigger>
          <TabsTrigger value="notifications" data-testid="set-tab-notif"><Bell className="h-3.5 w-3.5 mr-1.5" /> Notifications</TabsTrigger>
          <TabsTrigger value="profile" data-testid="set-tab-prof"><User className="h-3.5 w-3.5 mr-1.5" /> Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Company information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl">
              {[
                ["Company name", COMPANY.name],
                ["Legal entity", COMPANY.legalName],
                ["Domain", COMPANY.domain],
                ["Industry", COMPANY.industry],
                ["Headquarters", COMPANY.hq],
                ["Time zone", COMPANY.timezone],
                ["Currency", COMPANY.currency],
                ["Founded", COMPANY.founded],
              ].map(([label, val]) => (
                <div key={label} className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
                  <Input defaultValue={val} />
                </div>
              ))}
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tagline</label>
                <Textarea defaultValue={COMPANY.tagline} rows={2} />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <Button onClick={() => toast.success("Company settings saved")} data-testid="save-company">Save changes</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Departments</CardTitle>
              <Button size="sm" onClick={() => toast.success("Department added")} data-testid="add-dept-btn"><Plus className="h-4 w-4 mr-1" /> Add department</Button>
            </CardHeader>
            <CardContent>
              <Table className="data-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Department</TableHead>
                    <TableHead>Head</TableHead>
                    <TableHead>Members</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {DEPARTMENTS.map(d => (
                    <TableRow key={d.id} data-testid={`dept-row-${d.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                          <span className="font-medium">{d.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{d.head}</TableCell>
                      <TableCell className="font-mono text-sm">{d.members}</TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-8 w-8"><Trash2 className="h-4 w-4 text-muted-foreground" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Roles & permissions</CardTitle>
              <Button size="sm" onClick={() => toast.success("Role created")} data-testid="add-role-btn"><Plus className="h-4 w-4 mr-1" /> New role</Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {ROLES.map(r => (
                  <div key={r.id} className="border border-border rounded-lg p-4 flex flex-wrap items-center gap-4" data-testid={`role-${r.id}`}>
                    <div className="h-10 w-10 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                      <Shield className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.users} users · {r.permissions} permissions</div>
                    </div>
                    <Badge variant="secondary" className="bg-muted">{r.permissions} perms</Badge>
                    <Button variant="outline" size="sm">Manage</Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Notification preferences</CardTitle></CardHeader>
            <CardContent className="space-y-1 divide-y divide-border">
              {[
                ["Leave requests", "Notify me when a team member requests time off"],
                ["Payroll reminders", "Send me reminders before each pay cycle"],
                ["Performance reviews", "Updates on review cycle progress"],
                ["New hires", "Alert when an offer is signed"],
                ["Compliance alerts", "Critical compliance updates"],
                ["Weekly digest", "Summary of the week every Monday"],
              ].map(([label, desc], i) => (
                <div key={label} className="flex items-center justify-between py-4" data-testid={`notif-pref-${i}`}>
                  <div className="pr-4">
                    <Label className="text-sm font-medium">{label}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                  </div>
                  <Switch defaultChecked={i % 2 === 0} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card className="border-border rounded-xl shadow-none">
            <CardHeader><CardTitle className="font-display text-base">Your profile</CardTitle></CardHeader>
            <CardContent className="space-y-6 max-w-2xl">
              <div className="flex items-center gap-5">
                <Avatar className="h-20 w-20"><AvatarImage src={user?.avatar} /><AvatarFallback>{initials(user?.name)}</AvatarFallback></Avatar>
                <div>
                  <div className="font-display text-lg font-semibold">{user?.name}</div>
                  <div className="text-sm text-muted-foreground">{user?.title} · {user?.department}</div>
                  <Button variant="outline" size="sm" className="mt-3">Change avatar</Button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[
                  ["Full name", user?.name],
                  ["Work email", user?.email],
                  ["Phone", user?.phone],
                  ["Location", user?.location],
                ].map(([label, val]) => (
                  <div key={label} className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
                    <Input defaultValue={val} />
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button onClick={() => toast.success("Profile updated")} data-testid="save-profile">Save profile</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
