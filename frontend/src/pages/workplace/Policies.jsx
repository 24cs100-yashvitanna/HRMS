import { useEffect, useMemo, useState } from "react";
import { Upload, Download, ScrollText, Shield, Trash2, Archive, Pencil } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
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
  const updatedThisMonth = policies.filter((policy) => {
    const updatedAt = new Date(policy.updatedAt);
    const now = new Date();
    return updatedAt.getFullYear() === now.getFullYear() && updatedAt.getMonth() === now.getMonth();
  }).length;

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
    <div className="space-y-6" data-testid="policies-page">
      <PageHeader
        overline="Workplace · Compliance"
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

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Total policies</div>
          <div className="kpi-number mt-2">{policies.length}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Mandatory</div>
          <div className="kpi-number mt-2">{mandatoryCount}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Categories</div>
          <div className="kpi-number mt-2">{categoryCount}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Updated this month</div>
          <div className="kpi-number mt-2">{updatedThisMonth}</div>
        </div>
      </div>

      <FilterBar>
        <SearchField value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search policies..." testId="policy-search" />
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
          </SelectContent>
        </Select>
      </FilterBar>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading && <p className="text-sm text-muted-foreground">Loading policies...</p>}
        {!loading && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground">No policies found.</p>
        )}
        {filtered.map((policy) => (
          <Card key={policy.id} className="border-border rounded-xl shadow-none hover:-translate-y-0.5 hover:shadow-sm transition-all" data-testid={`policy-${policy.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ScrollText className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display font-semibold leading-tight">{policy.title}</div>
                    {policy.mandatory && <Badge className="bg-accent/15 text-accent border-accent/20 hover:bg-accent/20 shrink-0"><Shield className="h-3 w-3 mr-1" /> Required</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">{policy.category} · {policy.version}</div>
                  {policy.originalFileName && <div className="text-xs text-muted-foreground mt-1 truncate">{policy.originalFileName}</div>}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                <div>Updated {formatDate(policy.updatedAt)}</div>
                <div>{policy.size}</div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => viewPolicy(policy)} disabled={workingId === policy.id} data-testid={`view-policy-${policy.id}`}>View</Button>
                <Button variant="outline" size="sm" className="flex-1" onClick={() => downloadPolicy(policy)} disabled={workingId === policy.id} data-testid={`download-policy-${policy.id}`}><Download className="h-3.5 w-3.5 mr-1" /> Download</Button>
              </div>
              {canManage && (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEditDialog(policy)} disabled={workingId === policy.id}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="outline" size="sm" onClick={() => archivePolicy(policy)} disabled={workingId === policy.id}><Archive className="h-3.5 w-3.5" /></Button>
                  <Button variant="destructive" size="sm" onClick={() => deletePolicy(policy)} disabled={workingId === policy.id} data-testid={`delete-policy-${policy.id}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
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
