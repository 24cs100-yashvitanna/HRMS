import { useState, useMemo } from "react";
import { Upload, FileText, Download, Search, ScrollText, Shield } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { POLICIES } from "@/mock-data";
import { useAuthStore } from "@/store/authStore";
import { formatDate } from "@/utils/format";

export default function Policies() {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === "admin" || user?.role === "hr";

  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");

  const filtered = useMemo(() => POLICIES.filter(p => {
    if (search && !p.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (cat !== "all" && p.category !== cat) return false;
    return true;
  }), [search, cat]);

  const mandatoryCount = POLICIES.filter(p => p.mandatory).length;

  return (
    <div className="space-y-6" data-testid="policies-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Workplace · Compliance</p>
          <h2 className="font-display text-3xl font-semibold tracking-tight mt-1">Company policies</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {canManage ? "Upload and maintain company policy documents." : "Read and acknowledge company policies."}
          </p>
        </div>
        {canManage && (
          <Button onClick={() => toast.success("Policy uploaded", { description: "Document is now visible to all employees" })} data-testid="upload-policy-btn">
            <Upload className="h-4 w-4 mr-1.5" /> Upload policy
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Total policies</div>
          <div className="kpi-number mt-2">{POLICIES.length}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Mandatory</div>
          <div className="kpi-number mt-2">{mandatoryCount}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Categories</div>
          <div className="kpi-number mt-2">5</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="overline">Updated this month</div>
          <div className="kpi-number mt-2">2</div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-3 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search policies…" className="pl-9" data-testid="policy-search" />
        </div>
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            <SelectItem value="HR">HR</SelectItem>
            <SelectItem value="Operations">Operations</SelectItem>
            <SelectItem value="IT">IT</SelectItem>
            <SelectItem value="Finance">Finance</SelectItem>
            <SelectItem value="Legal">Legal</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(p => (
          <Card key={p.id} className="border-border rounded-xl shadow-none hover:-translate-y-0.5 hover:shadow-sm transition-all" data-testid={`policy-${p.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ScrollText className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display font-semibold leading-tight">{p.title}</div>
                    {p.mandatory && <Badge className="bg-accent/15 text-accent border-accent/20 hover:bg-accent/20 shrink-0"><Shield className="h-3 w-3 mr-1" /> Required</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">{p.category} · {p.version}</div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                <div>Updated {formatDate(p.updatedAt)}</div>
                <div>{p.size}</div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" data-testid={`view-policy-${p.id}`}>View</Button>
                <Button variant="outline" size="sm" className="flex-1"><Download className="h-3.5 w-3.5 mr-1" /> Download</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
