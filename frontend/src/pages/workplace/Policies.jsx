import { useEffect, useMemo, useState } from "react";
import {
  Upload,
  Download,
  ScrollText,
  Trash2,
  Archive,
  Pencil,
  MoreHorizontal,
  CheckCircle2,
  Tags,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterBar, SearchField } from "@/components/data/FilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { policyService } from "@/services/policyService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { useAuthStore } from "@/store/authStore";
import { formatDate } from "@/utils/format";

const MAX_POLICY_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_POLICY_EXTENSIONS = [".pdf", ".doc", ".docx", ".txt"];
const ACCEPTED_POLICY_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

const emptyForm = {
  title: "",
  category: "HR",
  version: "v1.0",
  mandatory: true,
  file: null,
};

const categories = ["HR", "Operations", "IT", "Finance", "Legal", "Benefits", "Company"];

const isAcceptedPolicyFile = (file) => {
  const name = file.name.toLowerCase();
  return ACCEPTED_POLICY_TYPES.includes(file.type) || ACCEPTED_POLICY_EXTENSIONS.some((extension) => name.endsWith(extension));
};

const getPolicyFilename = (policy) => {
  if (policy.originalFileName) return policy.originalFileName;
  return `${policy.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "policy"}.txt`;
};

const buildPolicyFormData = (form) => {
  const data = new FormData();
  data.append("title", form.title.trim());
  data.append("category", form.category);
  data.append("version", form.version.trim() || "v1.0");
  data.append("mandatory", String(Boolean(form.mandatory)));
  if (form.file) data.append("file", form.file);
  return data;
};

export default function Policies() {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === "admin" || user?.role === "hr";

  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");
  const [policies, setPolicies] = useState([]);
  const [open, setOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewType, setPreviewType] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState(null);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const loadPolicies = async () => {
    setLoading(true);
    try {
      setPolicies(await policyService.fetchPolicies());
    } catch (error) {
      toast.error("Unable to load policies", {
        description: getApiErrorMessage(error, "Backend policy service is unavailable."),
      });
      setPolicies([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolicies();
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const filtered = useMemo(() => policies.filter((policy) => {
    if (search && !policy.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (cat !== "all" && policy.category !== cat) return false;
    return true;
  }), [policies, search, cat]);

  const mandatoryCount = policies.filter((policy) => policy.mandatory).length;
  const categoryCount = new Set(policies.map((policy) => policy.category)).size;
  const optionalCount = Math.max(0, policies.length - mandatoryCount);
  const mandatoryRate = policies.length ? Math.round((mandatoryCount / policies.length) * 100) : 0;
  const categoryRate = categories.length ? Math.round((categoryCount / categories.length) * 100) : 0;
  const updatedThisMonth = policies.filter((policy) => {
    const updatedAt = new Date(policy.updatedAt);
    const now = new Date();
    return updatedAt.getFullYear() === now.getFullYear() && updatedAt.getMonth() === now.getMonth();
  }).length;
  const latestPolicyUpdate = policies
    .map((policy) => policy.updatedAt)
    .filter(Boolean)
    .sort((a, b) => new Date(b) - new Date(a))[0];

  const resetDialog = () => {
    setOpen(false);
    setEditingPolicy(null);
    setForm(emptyForm);
  };

  const openUploadDialog = () => {
    setEditingPolicy(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEditDialog = (policy) => {
    setViewOpen(false);
    setEditingPolicy(policy);
    setForm({
      title: policy.title || "",
      category: policy.category || "HR",
      version: policy.version || "v1.0",
      mandatory: Boolean(policy.mandatory),
      file: null,
    });
    setOpen(true);
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setForm((current) => ({ ...current, file: null }));
      return;
    }

    if (!isAcceptedPolicyFile(file)) {
      toast.error("Unsupported file type", { description: "Upload a PDF, DOC, DOCX, or TXT policy file." });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_POLICY_FILE_SIZE) {
      toast.error("File is too large", { description: "Upload a policy document up to 10 MB." });
      event.target.value = "";
      return;
    }

    setForm((current) => ({
      ...current,
      file,
      title: current.title || file.name.replace(/\.[^.]+$/, ""),
    }));
  };

  const savePolicy = async () => {
    if (!canManage) return;
    if (!editingPolicy && !form.file) {
      toast.error("Document is required", { description: "Choose a PDF, DOC, DOCX, or TXT file." });
      return;
    }

    setSaving(true);
    try {
      const payload = buildPolicyFormData(form);
      const saved = editingPolicy
        ? await policyService.updatePolicy(editingPolicy.id, payload)
        : await policyService.createPolicy(payload);

      setPolicies((current) => {
        if (!editingPolicy) return [saved, ...current];
        return current.map((policy) => (policy.id === saved.id ? saved : policy));
      });
      toast.success(editingPolicy ? "Policy updated" : "Policy uploaded", { description: saved.title });
      resetDialog();
    } catch (error) {
      toast.error(editingPolicy ? "Unable to update policy" : "Unable to upload policy", {
        description: getApiErrorMessage(error, "Please check the policy details and try again."),
      });
    } finally {
      setSaving(false);
    }
  };

  const viewPolicy = async (policy) => {
    setWorkingId(policy.id);
    try {
      const [details, blob] = await Promise.all([
        policyService.fetchPolicy(policy.id),
        policyService.previewPolicy(policy.id),
      ]);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedPolicy(details);
      setPreviewType(details.mimeType || blob.type);
      setPreviewUrl(URL.createObjectURL(blob));
      setViewOpen(true);
    } catch (error) {
      toast.error("Unable to open policy", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setWorkingId(null);
    }
  };

  const downloadPolicy = async (policy) => {
    setWorkingId(policy.id);
    try {
      const { blob, filename } = await policyService.downloadPolicy(policy.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename || getPolicyFilename(policy);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Policy downloaded", { description: policy.title });
    } catch (error) {
      toast.error("Unable to download policy", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setWorkingId(null);
    }
  };

  const archivePolicy = async (policy) => {
    if (!canManage) return;
    if (!window.confirm(`Archive "${policy.title}"?`)) return;

    setWorkingId(policy.id);
    try {
      await policyService.archivePolicy(policy.id);
      setPolicies((current) => current.filter((item) => item.id !== policy.id));
      toast.success("Policy archived", { description: policy.title });
    } catch (error) {
      toast.error("Unable to archive policy", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setWorkingId(null);
    }
  };

  const deletePolicy = async (policy) => {
    if (!canManage) return;
    if (!window.confirm(`Permanently delete "${policy.title}"?`)) return;

    setWorkingId(policy.id);
    try {
      await policyService.deletePolicy(policy.id);
      setPolicies((current) => current.filter((item) => item.id !== policy.id));
      if (selectedPolicy?.id === policy.id) {
        setViewOpen(false);
        setSelectedPolicy(null);
      }
      toast.success("Policy deleted", { description: policy.title });
    } catch (error) {
      toast.error("Unable to delete policy", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <div className="module-shell" data-testid="policies-page">
      <PageHeader
        overline="Workplace / Compliance"
        title="Company policies"
        description={canManage ? "Upload and maintain company policy documents." : "Read and acknowledge company policies."}
        actions={canManage && (
          <Button onClick={openUploadDialog} data-testid="upload-policy-btn">
            <Upload className="h-4 w-4 mr-1.5" /> Upload policy
          </Button>
        )}
      />

      <Dialog open={open} onOpenChange={(nextOpen) => {
        if (nextOpen) setOpen(true);
        else resetDialog();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">{editingPolicy ? "Edit policy" : "Upload policy"}</DialogTitle>
            <DialogDescription>
              {editingPolicy ? "Update metadata or replace the stored document." : "Add a PDF, Word document, or text policy file."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Document</label>
              <Input type="file" accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={handleFileChange} data-testid="policy-file-input" />
              {form.file && <p className="text-xs text-muted-foreground">{form.file.name}</p>}
              {editingPolicy && !form.file && <p className="text-xs text-muted-foreground">Current file: {editingPolicy.originalFileName || "Stored document"}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Remote Work Policy" data-testid="policy-title-input" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category</label>
                <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Version</label>
                <Input value={form.version} onChange={(event) => setForm({ ...form, version: event.target.value })} data-testid="policy-version-input" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mandatory</label>
                <Select value={form.mandatory ? "yes" : "no"} onValueChange={(value) => setForm({ ...form, mandatory: value === "yes" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetDialog}>Cancel</Button>
            <Button onClick={savePolicy} disabled={saving || !form.title.trim() || (!editingPolicy && !form.file)} data-testid="save-policy-btn">
              {saving ? "Saving..." : "Save policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={viewOpen} onOpenChange={(nextOpen) => {
        setViewOpen(nextOpen);
        if (!nextOpen && previewUrl) {
          URL.revokeObjectURL(previewUrl);
          setPreviewUrl("");
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">{selectedPolicy?.title || "Policy"}</DialogTitle>
            <DialogDescription>{selectedPolicy?.originalFileName || "Stored policy document"}</DialogDescription>
          </DialogHeader>
          {selectedPolicy && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <PolicyField label="Category" value={selectedPolicy.category} />
                <PolicyField label="Version" value={selectedPolicy.version} />
                <PolicyField label="Mandatory" value={selectedPolicy.mandatory ? "Yes" : "No"} />
                <PolicyField label="Size" value={selectedPolicy.size} />
                <PolicyField label="Updated" value={formatDate(selectedPolicy.updatedAt)} />
                <PolicyField label="Updated by" value={selectedPolicy.updatedBy} />
              </div>
              <PolicyPreview policy={selectedPolicy} previewUrl={previewUrl} previewType={previewType} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewOpen(false)}>Close</Button>
            {selectedPolicy && (
              <Button onClick={() => downloadPolicy(selectedPolicy)} data-testid="download-selected-policy-btn">
                <Download className="h-4 w-4 mr-1.5" /> Download
              </Button>
            )}
            {canManage && selectedPolicy && (
              <>
                <Button variant="outline" onClick={() => openEditDialog(selectedPolicy)} disabled={workingId === selectedPolicy.id}>
                  <Pencil className="h-4 w-4 mr-1.5" /> Edit
                </Button>
                <Button variant="outline" onClick={() => archivePolicy(selectedPolicy)} disabled={workingId === selectedPolicy.id}>
                  <Archive className="h-4 w-4 mr-1.5" /> Archive
                </Button>
                <Button variant="destructive" onClick={() => deletePolicy(selectedPolicy)} disabled={workingId === selectedPolicy.id} data-testid="delete-selected-policy-btn">
                  <Trash2 className="h-4 w-4 mr-1.5" /> Delete
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-4">
        <PolicySummaryTile
          label="Total policies"
          value={policies.length}
          detail={`${filtered.length} visible in current view`}
          icon={ScrollText}
          tone="primary"
          progress={policies.length ? 100 : 0}
        />
        <PolicySummaryTile
          label="Mandatory"
          value={mandatoryCount}
          detail={`${optionalCount} optional documents`}
          icon={CheckCircle2}
          tone="accent"
          progress={mandatoryRate}
        />
        <PolicySummaryTile
          label="Categories"
          value={categoryCount}
          detail={`${categories.length} available groups`}
          icon={Tags}
          tone="success"
          progress={categoryRate}
        />
        <PolicySummaryTile
          label="Updated this month"
          value={updatedThisMonth}
          detail={latestPolicyUpdate ? `Latest ${formatDate(latestPolicyUpdate)}` : "No recent updates"}
          icon={CalendarClock}
          tone="warning"
          progress={policies.length ? Math.round((updatedThisMonth / policies.length) * 100) : 0}
        />
      </div>

      <FilterBar>
        <SearchField value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search policies..." testId="policy-search" />
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
          </SelectContent>
        </Select>
      </FilterBar>

      <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
        {loading && <p className="text-sm font-medium text-muted-foreground">Loading policies...</p>}
        {!loading && filtered.length === 0 && (
          <p className="text-sm font-medium text-muted-foreground">No policies found.</p>
        )}
        {filtered.map((policy) => (
          <Card key={policy.id} className="group h-full overflow-hidden rounded-2xl border-border bg-card transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_18px_42px_hsl(222_47%_11%/0.08)]" data-testid={`policy-${policy.id}`}>
            <CardContent className="flex h-full min-h-[184px] flex-col p-0">
              <div className="flex min-w-0 flex-1 items-start gap-3 p-5 pb-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <ScrollText className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="line-clamp-2 min-w-0 font-display text-[17px] font-extrabold leading-snug text-foreground" title={policy.title}>{policy.title}</div>
                    {policy.mandatory && <span className="shrink-0 pt-0.5 text-[11px] font-bold text-accent">Required</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted-foreground">
                    <span>{policy.category}</span>
                    <span className="h-1 w-1 rounded-full bg-border" />
                    <span>{policy.version}</span>
                    <span className="h-1 w-1 rounded-full bg-border" />
                    <span>{policy.size || "-"}</span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-muted-foreground/80">Updated {formatDate(policy.updatedAt)}</div>
                </div>
              </div>
              <div className="mt-auto flex items-center gap-2 border-t border-border/70 bg-muted/15 px-5 py-3">
                <Button size="sm" className="h-9 flex-1 shadow-none" onClick={() => viewPolicy(policy)} disabled={workingId === policy.id} data-testid={`view-policy-${policy.id}`}>View policy</Button>
                <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 bg-background" onClick={() => downloadPolicy(policy)} disabled={workingId === policy.id} data-testid={`download-policy-${policy.id}`} aria-label={`Download ${policy.title}`}><Download className="h-4 w-4" /></Button>
                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 bg-background" disabled={workingId === policy.id} aria-label={`Manage ${policy.title}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onClick={() => openEditDialog(policy)}>
                        <Pencil className="h-4 w-4" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => archivePolicy(policy)}>
                        <Archive className="h-4 w-4" /> Archive
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deletePolicy(policy)} data-testid={`delete-policy-${policy.id}`}>
                        <Trash2 className="h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function PolicySummaryTile({ label, value, detail, icon: Icon, tone, progress = 0 }) {
  const toneClasses = {
    primary: "bg-primary/10 text-primary",
    accent: "bg-accent/10 text-accent",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
  };
  const barClasses = {
    primary: "bg-primary",
    accent: "bg-accent",
    success: "bg-success",
    warning: "bg-warning",
  };
  const safeProgress = Math.max(0, Math.min(100, progress));

  return (
    <div className="surface-card flex min-h-[156px] flex-col justify-between rounded-xl p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="overline leading-[1.35]">{label}</div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClasses[tone] || toneClasses.primary}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div>
        <div className="kpi-number mt-3">{value}</div>
        <div className="mt-2 text-sm font-medium leading-5 text-muted-foreground">{detail}</div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className={`h-full rounded-full ${barClasses[tone] || barClasses.primary}`} style={{ width: `${safeProgress}%` }} />
        </div>
      </div>
    </div>
  );
}

function PolicyField({ label, value }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-medium">{value || "-"}</div>
    </div>
  );
}

function PolicyPreview({ policy, previewUrl, previewType }) {
  const fileName = policy.originalFileName?.toLowerCase() || "";
  const isPdf = previewType === "application/pdf" || fileName.endsWith(".pdf");
  const isText = previewType === "text/plain" || fileName.endsWith(".txt");

  if (!previewUrl) {
    return <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">Loading preview...</div>;
  }

  if (isPdf) {
    return (
      <div className="rounded-lg border border-border overflow-hidden bg-muted/30">
        <iframe title={policy.title} src={previewUrl} className="w-full h-[60vh]" />
      </div>
    );
  }

  if (isText) {
    return (
      <iframe title={policy.title} src={previewUrl} className="w-full h-[60vh] rounded-lg border border-border bg-muted/30" />
    );
  }

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
      Browser preview is limited for Word documents. Download the original file to view it.
    </div>
  );
}

