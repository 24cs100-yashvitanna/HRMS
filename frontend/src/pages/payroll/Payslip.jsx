import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/StatusBadge";
import { COMPANY } from "@/mock-data";
import { payrollService } from "@/services/payrollService";
import { formatCurrency, initials } from "@/utils/format";

const PAYROLL_CURRENT = payrollService.getCurrentPayroll();

export default function Payslip() {
  const { id } = useParams();
  const p = PAYROLL_CURRENT.find(x => x.employeeId === id) || PAYROLL_CURRENT[0];

  return (
    <div className="space-y-6 max-w-4xl" data-testid="payslip-page">
      <div className="flex items-center justify-between">
        <Link to="/payroll" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to payroll
        </Link>
        <div className="flex gap-2">
          <Button variant="outline" size="sm"><Printer className="h-4 w-4 mr-1.5" /> Print</Button>
          <Button size="sm" data-testid="payslip-download"><Download className="h-4 w-4 mr-1.5" /> Download PDF</Button>
        </div>
      </div>

      <Card className="border-border rounded-xl shadow-none overflow-hidden">
        {/* header */}
        <div className="bg-primary text-primary-foreground p-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="overline text-primary-foreground/60">{COMPANY.legalName}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Payslip</h2>
              <p className="text-primary-foreground/70 text-sm mt-1">{COMPANY.hq}</p>
            </div>
            <div className="text-right">
              <p className="overline text-primary-foreground/60">Pay period</p>
              <div className="font-display text-2xl font-semibold mt-1">{p.period}</div>
              <div className="mt-2"><StatusBadge status={p.status} /></div>
            </div>
          </div>
        </div>

        <CardContent className="p-8 space-y-8">
          {/* employee */}
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14"><AvatarImage src={p.avatar} /><AvatarFallback>{initials(p.employeeName)}</AvatarFallback></Avatar>
            <div className="flex-1">
              <div className="font-display text-xl font-semibold">{p.employeeName}</div>
              <div className="text-sm text-muted-foreground">{p.title} · {p.department}</div>
            </div>
            <div className="text-right text-sm">
              <div className="text-muted-foreground">Employee ID</div>
              <div className="font-mono font-medium">{p.employeeId}</div>
            </div>
          </div>

          <Separator />

          {/* earnings & deductions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <p className="overline mb-3">Earnings</p>
              <div className="space-y-3">
                <Row label="Base salary" value={p.gross - p.bonus} />
                <Row label="Performance bonus" value={p.bonus} />
              </div>
              <Separator className="my-3" />
              <Row label="Total earnings" value={p.gross} bold />
            </div>
            <div>
              <p className="overline mb-3">Deductions</p>
              <div className="space-y-3">
                <Row label="Income tax (22%)" value={p.tax} negative />
                <Row label="Health insurance" value={p.insurance} negative />
                <Row label="Retirement (401k)" value={p.retirement} negative />
              </div>
              <Separator className="my-3" />
              <Row label="Total deductions" value={p.tax + p.insurance + p.retirement} bold negative />
            </div>
          </div>

          <Separator />

          {/* net pay */}
          <div className="bg-muted/40 rounded-xl border border-border p-6 flex items-center justify-between">
            <div>
              <p className="overline">Net pay</p>
              <p className="text-xs text-muted-foreground mt-1">Will be deposited on {p.period.split(" ")[0]} 28, 2026</p>
            </div>
            <div className="font-display text-4xl font-semibold tracking-tight">{formatCurrency(p.net)}</div>
          </div>

          <p className="text-xs text-muted-foreground">
            This payslip is generated automatically. For any discrepancies, contact people@{COMPANY.domain}.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value, negative, bold }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={bold ? "font-semibold" : "text-muted-foreground"}>{label}</span>
      <span className={`font-mono ${bold ? "font-semibold" : ""} ${negative ? "text-destructive" : ""}`}>
        {negative ? "-" : ""}{formatCurrency(Math.abs(value))}
      </span>
    </div>
  );
}
