import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Building2, ClipboardList, Users, Shield, Bell, User, Plus, Trash2 } from "lucide-react";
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

import { employeeService } from "@/services/employeeService";
import { settingsService } from "@/services/settingsService";
import { lifecycleService } from "@/services/lifecycleService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { initials } from "@/utils/format";

const EMPTY_COMPANY = {
  name: "",
  legalName: "",
  domain: "",
  industry: "",
  hq: "",
  timezone: "",
  currency: "",
  founded: "",
  tagline: "",
};

const ROLES = employeeService.getRoles();

export default function Settings() {
  const user = useAuthStore((s) => s.user);
  const departments = usePeopleStore((s) => s.departments);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const [settings, setSettings] = useState({ company: EMPTY_COMPANY, notifications: {} });
  const [companyForm, setCompanyForm] = useState(EMPTY_COMPANY);
  const [notificationForm, setNotificationForm] = useState({});
  const [profileForm, setProfileForm] = useState({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", location: user?.location || "" });
  const [checklistType, setChecklistType] = useState("onboarding");
  const [checklist, setChecklist] = useState(null);
  const [checklistLoading, setChecklistLoading] = useState(false);
  const [checklistBusy, setChecklistBusy] = useState(false);
  const [newChecklistItem, setNewChecklistItem] = useState({ title: "", required: true, requiresDocument: false });

  useEffect(() => {
    fetchOrganizationStructure();

    settingsService.fetchSettings()
      .then((data) => {
        if (!data) return;
        setSettings(data);
        setCompanyForm(data.company || EMPTY_COMPANY);
        setNotificationForm(data.notifications || {});
      })
      .catch((error) => {
        toast.error("Unable to load settings", { description: getApiErrorMessage(error) });
      });
  }, [fetchOrganizationStructure]);

  const loadChecklist = async (type = checklistType) => {
    setChecklistLoading(true);
    try {
      setChecklist(await lifecycleService.fetchDefaultChecklist(type));
    } catch (error) {
      toast.error("Unable to load lifecycle checklist", { description: getApiErrorMessage(error) });
    } finally {
      setChecklistLoading(false);
    }
  };

  useEffect(() => {
    loadChecklist(checklistType);
  }, [checklistType]);

  useEffect(() => {
    setProfileForm({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", location: user?.location || "" });
  }, [user]);

  const saveCompany = async () => {
    try {
      const updated = await settingsService.updateSettings({ company: companyForm });
      setSettings(updated);
      toast.success("Company settings saved");
    } catch (error) {
      toast.error("Unable to save company settings", { description: getApiErrorMessage(error) });
    }
  };

  const saveNotifications = async () => {
    try {
      const updated = await settingsService.updateSettings({ notifications: notificationForm });
      setSettings(updated);
      toast.success("Notification preferences saved");
    } catch (error) {
      toast.error("Unable to save notifications", { description: getApiErrorMessage(error) });
    }
  };

  const saveProfile = async () => {
    try {
      await employeeService.updateEmployee(user.employeeId, {
        name: profileForm.name,
        email: profileForm.email,
        phone: profileForm.phone,
      });
      toast.success("Profile updated");
    } catch (error) {
      toast.error("Unable to update profile", { description: getApiErrorMessage(error) });
    }
  };

  const addChecklistItem = async () => {
    if (!newChecklistItem.title.trim()) return;
    setChecklistBusy(true);
    try {
      await lifecycleService.addDefaultChecklistItem({
        type: checklistType,
        ...newChecklistItem,
        sortOrder: (checklist?.tasks?.length || 0) * 10 + 10,
      });
      setNewChecklistItem({ title: "", required: true, requiresDocument: false });
      await loadChecklist(checklistType);
      toast.success("Checklist item added");
    } catch (error) {
      toast.error("Unable to add checklist item", { description: getApiErrorMessage(error) });
    } finally {
      setChecklistBusy(false);
    }
  };

  const updateChecklistItem = async (item, updates) => {
    setChecklistBusy(true);
    try {
      await lifecycleService.updateDefaultChecklistItem(item.id, { type: checklistType, ...updates });
      await loadChecklist(checklistType);
      toast.success("Checklist item updated");
    } catch (error) {
      toast.error("Unable to update checklist item", { description: getApiErrorMessage(error) });
    } finally {
      setChecklistBusy(false);
    }
  };

  const deleteChecklistItem = async (item) => {
    setChecklistBusy(true);
    try {
      await lifecycleService.deleteDefaultChecklistItem(item.id, checklistType);
      await loadChecklist(checklistType);
      toast.success("Checklist item removed");
    } catch (error) {
      toast.error("Unable to remove checklist item", { description: getApiErrorMessage(error) });
    } finally {
      setChecklistBusy(false);
    }
  };

  const moveChecklistItem = async (item, direction) => {
    const tasks = checklist?.tasks || [];
    const index = tasks.findIndex((task) => task.id === item.id);
    const target = tasks[index + direction];
    if (!target) return;
    setChecklistBusy(true);
    try {
      await Promise.all([
        lifecycleService.updateDefaultChecklistItem(item.id, { type: checklistType, sortOrder: target.sortOrder ?? index * 10 }),
        lifecycleService.updateDefaultChecklistItem(target.id, { type: checklistType, sortOrder: item.sortOrder ?? (index + direction) * 10 }),
      ]);
      await loadChecklist(checklistType);
      toast.success("Checklist order updated");
    } catch (error) {
      toast.error("Unable to reorder checklist", { description: getApiErrorMessage(error) });
    } finally {
      setChecklistBusy(false);
    }
  };

  return (
    <div className="module-shell" data-testid="settings-page">
      <div>
        <p className="overline">Workspace</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Manage your company, team structure, permissions and personal preferences.</p>
      </div>

      <Tabs defaultValue="company" className="space-y-5">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="company" data-testid="set-tab-co"><Building2 className="h-3.5 w-3.5 mr-1.5" /> Company</TabsTrigger>
          <TabsTrigger value="departments" data-testid="set-tab-dept"><Users className="h-3.5 w-3.5 mr-1.5" /> Departments</TabsTrigger>
          <TabsTrigger value="roles" data-testid="set-tab-role"><Shield className="h-3.5 w-3.5 mr-1.5" /> Roles</TabsTrigger>
          <TabsTrigger value="checklists" data-testid="set-tab-checklists"><ClipboardList className="h-3.5 w-3.5 mr-1.5" /> Checklists</TabsTrigger>
          <TabsTrigger value="notifications" data-testid="set-tab-notif"><Bell className="h-3.5 w-3.5 mr-1.5" /> Notifications</TabsTrigger>
          <TabsTrigger value="profile" data-testid="set-tab-prof"><User className="h-3.5 w-3.5 mr-1.5" /> Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Company information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl">
              {[
                ["Company name", "name"],
                ["Legal entity", "legalName"],
                ["Domain", "domain"],
                ["Industry", "industry"],
                ["Headquarters", "hq"],
                ["Time zone", "timezone"],
                ["Currency", "currency"],
                ["Founded", "founded"],
              ].map(([label, key]) => (
                <div key={label} className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
                  <Input value={companyForm[key] || ""} onChange={(event) => setCompanyForm({ ...companyForm, [key]: event.target.value })} />
                </div>
              ))}
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tagline</label>
                <Textarea value={companyForm.tagline || ""} onChange={(event) => setCompanyForm({ ...companyForm, tagline: event.target.value })} rows={2} />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <Button onClick={saveCompany} data-testid="save-company">Save changes</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments">
          <Card className="border-border rounded-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Departments</CardTitle>
              <Button size="sm" onClick={() => window.location.assign("/departments")} data-testid="add-dept-btn"><Plus className="h-4 w-4 mr-1" /> Add department</Button>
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
                  {departments.map(d => (
                    <TableRow key={d.id} data-testid={`dept-row-${d.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                          <span className="font-medium">{d.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{d.head}</TableCell>
                      <TableCell className="font-mono text-sm">{d.members}</TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => window.location.assign("/departments")}><Trash2 className="h-4 w-4 text-muted-foreground" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="checklists">
          <Card className="border-border rounded-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-3">
              <div>
                <CardTitle className="font-display text-base">Default lifecycle checklists</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">These company defaults are copied into an employee checklist when onboarding or offboarding starts.</p>
              </div>
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={checklistType}
                onChange={(event) => setChecklistType(event.target.value)}
              >
                <option value="onboarding">Onboarding</option>
                <option value="offboarding">Offboarding</option>
              </select>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_auto_auto] gap-3 items-center">
                <Input
                  value={newChecklistItem.title}
                  onChange={(event) => setNewChecklistItem({ ...newChecklistItem, title: event.target.value })}
                  placeholder={`Add ${checklistType} checklist item`}
                />
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Switch checked={newChecklistItem.required} onCheckedChange={(checked) => setNewChecklistItem({ ...newChecklistItem, required: checked })} />
                  Required
                </label>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Switch checked={newChecklistItem.requiresDocument} onCheckedChange={(checked) => setNewChecklistItem({ ...newChecklistItem, requiresDocument: checked })} />
                  Document upload
                </label>
                <Button onClick={addChecklistItem} disabled={checklistBusy || !newChecklistItem.title.trim()}>
                  <Plus className="h-4 w-4 mr-1.5" /> Add item
                </Button>
              </div>

              <div className="space-y-2">
                {checklistLoading && <div className="text-center text-sm text-muted-foreground py-8">Loading checklist...</div>}
                {!checklistLoading && !(checklist?.tasks || []).length && <div className="text-center text-sm text-muted-foreground py-8">No checklist items yet.</div>}
                {(checklist?.tasks || []).map((item, index, tasks) => (
                  <div key={item.id} className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto_auto_auto] gap-3 items-center rounded-lg border border-border p-3">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" disabled={checklistBusy || index === 0} onClick={() => moveChecklistItem(item, -1)}>
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" disabled={checklistBusy || index === tasks.length - 1} onClick={() => moveChecklistItem(item, 1)}>
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                    <Input
                      value={item.title}
                      onChange={(event) => setChecklist({ ...checklist, tasks: tasks.map((task) => task.id === item.id ? { ...task, title: event.target.value } : task) })}
                      onBlur={(event) => {
                        const title = event.target.value.trim();
                        if (title) updateChecklistItem(item, { title });
                      }}
                    />
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Switch checked={item.required} disabled={checklistBusy} onCheckedChange={(checked) => updateChecklistItem(item, { required: checked })} />
                      Required
                    </label>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Switch checked={item.requiresDocument} disabled={checklistBusy} onCheckedChange={(checked) => updateChecklistItem(item, { requiresDocument: checked })} />
                      Document
                    </label>
                    <Button variant="ghost" size="icon" className="h-8 w-8" disabled={checklistBusy} onClick={() => deleteChecklistItem(item)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles">
          <Card className="border-border rounded-xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="font-display text-base">Roles & permissions</CardTitle>
              <Button size="sm" disabled data-testid="add-role-btn"><Plus className="h-4 w-4 mr-1" /> New role</Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {ROLES.map(r => (
                  <div key={r.id} className="border border-border/80 rounded-lg p-4 flex flex-wrap items-center gap-4" data-testid={`role-${r.id}`}>
                    <div className="h-10 w-10 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                      <Shield className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.users} users · {r.permissions} permissions</div>
                    </div>
                    <Badge variant="secondary" className="bg-muted">{r.permissions} perms</Badge>
                    <Button variant="outline" size="sm" disabled>Manage</Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card className="border-border rounded-xl">
            <CardHeader><CardTitle className="font-display text-base">Notification preferences</CardTitle></CardHeader>
            <CardContent className="space-y-1 divide-y divide-border">
              {[
                ["Leave requests", "Notify me when a team member requests time off"],
                ["Payroll reminders", "Send me reminders before each pay cycle"],
                ["Performance reviews", "Updates on monthly evaluation progress"],
                ["New hires", "Alert when an offer is signed"],
                ["Compliance alerts", "Critical compliance updates"],
                ["Weekly digest", "Summary of the week every Monday"],
              ].map(([label, desc], i) => (
                <div key={label} className="flex items-center justify-between py-4" data-testid={`notif-pref-${i}`}>
                  <div className="pr-4">
                    <Label className="text-sm font-medium">{label}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                  </div>
                  <Switch
                    checked={notificationForm[label] ?? false}
                    onCheckedChange={(checked) => setNotificationForm({ ...notificationForm, [label]: checked })}
                  />
                </div>
              ))}
              <div className="pt-4 flex justify-end">
                <Button onClick={saveNotifications}>Save preferences</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card className="border-border rounded-xl">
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
                  ["Full name", "name"],
                  ["Work email", "email"],
                  ["Phone", "phone"],
                  ["Location", "location"],
                ].map(([label, key]) => (
                  <div key={label} className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
                    <Input value={profileForm[key] || ""} onChange={(event) => setProfileForm({ ...profileForm, [key]: event.target.value })} disabled={key === "location"} />
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button onClick={saveProfile} data-testid="save-profile">Save profile</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
