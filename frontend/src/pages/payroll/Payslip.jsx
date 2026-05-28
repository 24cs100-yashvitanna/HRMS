import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/StatusBadge";
import { COMPANY } from "@/mock-data";
import { payrollService } from "@/services/payrollService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { formatCurrency, initials } from "@/utils/format";

const PAYROLL_CURRENT = payrollService.getCurrentPayroll();

export default function Payslip() {
  const { id } = useParams();
  const [payslip, setPayslip] = useState(null);
  const fallback = PAYROLL_CURRENT.find((item) => String(item.employeeId) === String(id)) || PAYROLL_CURRENT[0];
  const p = payslip || fallback;

  useEffect(() => {
    let active = true;

    payrollService
      .fetchPayslip(id)
      .then((data) => {
        if (active) setPayslip(data);
      })
      .catch((error) => {
        toast.error("Unable to load payslip", {
          description: getApiErrorMessage(error, "Showing local fallback data."),
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  const totalDeductions = p.totalDeduction ?? ((p.tax || 0) + (p.insurance || 0) + (p.retirement || 0));
  const basicSalary = p.basicSalary ?? ((p.gross || 0) - (p.bonus || 0));
  const periodLabel = p.periodLabel || p.period || "Current period";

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
        <div className="bg-primary text-primary-foreground p-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="overline text-primary-foreground/60">{COMPANY.legalName}</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">Payslip</h2>
              <p className="text-primary-foreground/70 text-sm mt-1">{COMPANY.hq}</p>
            </div>
            <div className="text-right">
              <p className="overline text-primary-foreground/60">Pay period</p>
              <div className="font-display text-2xl font-semibold mt-1">{periodLabel}</div>
              <div className="mt-2"><StatusBadge status={p.status} /></div>
            </div>
          </div>
        </div>

        <CardContent className="p-8 space-y-8">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14"><AvatarImage src={p.avatar} /><AvatarFallback>{initials(p.employeeName)}</AvatarFallback></Avatar>
            <div className="flex-1">
              <div className="font-display text-xl font-semibold">{p.employeeName}</div>
              <div className="text-sm text-muted-foreground">{p.title || p.designation} - {p.department}</div>
            </div>
            <div className="text-right text-sm">
              <div className="text-muted-foreground">Employee ID</div>
              <div className="font-mono font-medium">{p.employeeId}</div>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <p className="overline mb-3">Earnings</p>
              <div className="space-y-3">
                <Row label="Basic salary" value={basicSalary} />
                <Row label="Allowance" value={p.allowance || p.bonus || 0} />
              </div>
              <Separator className="my-3" />
              <Row label="Total earnings" value={p.gross} bold />
            </div>
            <div>
              <p className="overline mb-3">Deductions</p>
              <div className="space-y-3">
                <Row label="Withholding deduction" value={p.tax || 0} negative />
                <Row label="Fixed deduction" value={p.fixedDeduction || p.retirement || 0} negative />
              </div>
              <Separator className="my-3" />
              <Row label="Total deductions" value={totalDeductions} bold negative />
            </div>
          </div>

          <Separator />

          <div className="bg-muted/40 rounded-xl border border-border p-6 flex items-center justify-between">
            <div>
              <p className="overline">Net pay</p>
              <p className="text-xs text-muted-foreground mt-1">Payroll item #{p.id}</p>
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
        {negative ? "-" : ""}{formatCurrency(Math.abs(value || 0))}
      </span>
    </div>
  );
}
