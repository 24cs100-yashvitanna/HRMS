import { useEffect, useState } from "react";
import { Edit2, Pin, Megaphone, Bell, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { EmptyState } from "@/components/EmptyState";

import { announcementService } from "@/services/announcementService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { formatDate } from "@/utils/format";
import { cn } from "@/lib/utils";

const PRIORITY_STYLES = {
  High: "bg-destructive/10 text-destructive border-destructive/20",
  Medium: "bg-warning/10 text-warning border-warning/20",
  Low: "bg-muted text-muted-foreground border-border",
};

export default function Announcements() {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === "admin" || user?.role === "hr";
  const [open, setOpen] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: "", body: "", category: "Company", priority: "Medium", visibility: "all", pinned: false });

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      setAnnouncements(await announcementService.fetchAnnouncements());
    } catch (error) {
      toast.error("Unable to load announcements", {
        description: getApiErrorMessage(error, "No stored announcements were loaded."),
      });
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const source = announcements;
  const pinned = source.filter(a => a.pinned);
  const recent = source.filter(a => !a.pinned);
  const notices = source.slice(0, 4).map((item) => ({
    id: item.id,
    title: item.title,
    date: item.postedAt,
  }));

  const resetForm = () => {
    setEditing(null);
    setForm({ title: "", body: "", category: "Company", priority: "Medium", visibility: "all", pinned: false });
  };

  const openCreate = () => {
    resetForm();
    setOpen(true);
  };

  const openEdit = (announcement) => {
    setEditing(announcement);
    setForm({
      title: announcement.title || "",
      body: announcement.body || "",
      category: announcement.category || "Company",
      priority: announcement.priority || "Medium",
      visibility: announcement.visibility || "all",
      pinned: Boolean(announcement.pinned),
    });
    setOpen(true);
  };

  const post = async () => {
    setSaving(true);
    try {
      if (editing) {
        await announcementService.updateAnnouncement(editing.id, form);
      } else {
        await announcementService.createAnnouncement(form);
      }
      toast.success(editing ? "Announcement updated" : "Announcement posted", { description: form.title || "Announcement" });
      setOpen(false);
      resetForm();
      await loadAnnouncements();
    } catch (error) {
      toast.error(editing ? "Unable to update announcement" : "Unable to post announcement", {
        description: getApiErrorMessage(error, "Please check the details and try again."),
      });
    } finally {
      setSaving(false);
    }
  };

  const togglePinned = async (announcement) => {
    setAnnouncements((items) => items.map((item) => item.id === announcement.id ? { ...item, pinned: !item.pinned } : item));
    try {
      await announcementService.updateAnnouncement(announcement.id, { pinned: !announcement.pinned });
      await loadAnnouncements();
    } catch (error) {
      toast.error("Unable to update pin", {
        description: getApiErrorMessage(error, "Please try again."),
      });
      await loadAnnouncements();
    }
  };

  const deleteAnnouncement = async (announcement) => {
    setAnnouncements((items) => items.filter((item) => item.id !== announcement.id));
    try {
      await announcementService.deleteAnnouncement(announcement.id);
      toast.success("Announcement deleted", { description: announcement.title });
      await loadAnnouncements();
    } catch (error) {
      toast.error("Unable to delete announcement", {
        description: getApiErrorMessage(error, "Please try again."),
      });
      await loadAnnouncements();
    }
  };

  return (
    <div className="module-shell" data-testid="announcements-page">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="overline">Workplace · Communication</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Announcements & notice board</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {canManage ? "Share company-wide updates and pin important notices." : "Stay informed about company-wide updates."}
          </p>
        </div>
        {canManage && (
          <Dialog open={open} onOpenChange={(value) => {
            setOpen(value);
            if (!value) resetForm();
          }}>
            <Button onClick={openCreate} data-testid="post-announce-btn"><Plus className="h-4 w-4 mr-1.5" /> Post announcement</Button>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display">{editing ? "Edit announcement" : "New announcement"}</DialogTitle>
                <DialogDescription>Post a lightweight company update with role visibility.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Q1 All-Hands meeting" data-testid="ann-title-input" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Body</label>
                  <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="What do people need to know?" data-testid="ann-body-input" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category</label>
                    <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["Company","HR","Operations","People","Benefits"].map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Priority</label>
                    <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["Low","Medium","High"].map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Visibility</label>
                    <Select value={form.visibility} onValueChange={(v) => setForm({ ...form, visibility: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[
                          ["all", "All employees"],
                          ["employee", "Employees"],
                          ["hr", "HR"],
                          ["admin", "Admins"],
                        ].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pinned</label>
                    <Select value={form.pinned ? "yes" : "no"} onValueChange={(v) => setForm({ ...form, pinned: v === "yes" })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="no">No</SelectItem>
                        <SelectItem value="yes">Yes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={post} disabled={saving} data-testid="save-ann-btn">{saving ? "Saving..." : editing ? "Save changes" : "Post announcement"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Tabs defaultValue="board">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="board" data-testid="ann-tab-board">Notice board</TabsTrigger>
          <TabsTrigger value="all" data-testid="ann-tab-all">All announcements</TabsTrigger>
        </TabsList>

        <TabsContent value="board" className="mt-5 space-y-4">
          {loading && <p className="text-sm text-muted-foreground">Loading announcements...</p>}
          {pinned.length > 0 && (
            <div>
              <div className="overline mb-3 flex items-center gap-1.5"><Pin className="h-3 w-3" /> Pinned</div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {pinned.map(a => (
                  <Card key={a.id} className="h-full rounded-xl border-accent/20 bg-accent/5" data-testid={`pinned-${a.id}`}>
                    <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6 lg:p-6 lg:pt-6">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Megaphone className="h-4 w-4 text-accent" />
                          <Badge variant="secondary" className={cn("border", PRIORITY_STYLES[a.priority])}>{a.priority}</Badge>
                          <Badge variant="secondary" className="bg-muted">{a.category}</Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">{formatDate(a.postedAt)}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold mt-3 leading-tight">{a.title}</h3>
                      <p className="text-sm text-muted-foreground mt-2">{a.body}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-muted-foreground">Posted by {a.author}</div>
                        {canManage && <AnnouncementActions announcement={a} onEdit={openEdit} onTogglePin={togglePinned} onDelete={deleteAnnouncement} />}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="overline mb-3 flex items-center gap-1.5"><Bell className="h-3 w-3" /> Notices</div>
            <div className="surface-card divide-y divide-border overflow-hidden rounded-xl">
              {!loading && notices.length === 0 && (
                <EmptyState
                  icon={Bell}
                  title="No notices yet"
                  description="Company announcements and important updates will appear here."
                />
              )}
              {notices.map(n => (
                <div key={n.id} className="flex items-center gap-4 p-4 transition-colors hover:bg-muted/35" data-testid={`notice-${n.id}`}>
                  <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center shrink-0">
                    <Bell className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{n.title}</div>
                    <div className="text-xs text-muted-foreground">{formatDate(n.date)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="all" className="mt-5 space-y-3">
          {!loading && !source.length && (
            <EmptyState
              icon={Megaphone}
              title="No announcements yet"
              description="Published company updates will be available in this section."
            />
          )}
          {[...pinned, ...recent].map(a => (
            <Card key={a.id} className="border-border rounded-xl" data-testid={`ann-${a.id}`}>
              <CardContent className="p-5 pt-5 sm:p-6 sm:pt-6 lg:p-6 lg:pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {a.pinned && <Pin className="h-3.5 w-3.5 text-accent" />}
                    <Badge variant="secondary" className={cn("border", PRIORITY_STYLES[a.priority])}>{a.priority}</Badge>
                    <Badge variant="secondary" className="bg-muted">{a.category}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(a.postedAt)}</span>
                </div>
                <h3 className="font-display text-lg font-semibold mt-2 leading-tight">{a.title}</h3>
                <p className="text-sm text-muted-foreground mt-2">{a.body}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-muted-foreground">Posted by {a.author}</div>
                  {canManage && <AnnouncementActions announcement={a} onEdit={openEdit} onTogglePin={togglePinned} onDelete={deleteAnnouncement} />}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AnnouncementActions({ announcement, onEdit, onTogglePin, onDelete }) {
  return (
    <div className="flex items-center gap-1.5">
      <Button variant="ghost" size="sm" onClick={() => onTogglePin(announcement)} data-testid={`ann-pin-${announcement.id}`}>
        <Pin className="h-3.5 w-3.5 mr-1" /> {announcement.pinned ? "Unpin" : "Pin"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onEdit(announcement)} data-testid={`ann-edit-${announcement.id}`}>
        <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
      </Button>
      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => onDelete(announcement)} data-testid={`ann-delete-${announcement.id}`}>
        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
      </Button>
    </div>
  );
}
