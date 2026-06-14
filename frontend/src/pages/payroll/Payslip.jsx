import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import { payrollService } from "@/services/payrollService";
import { settingsService } from "@/services/settingsService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { formatCurrency } from "@/utils/format";

const EMPTY_COMPANY = {
  legalName: "",
  hq: "",
  domain: "",
};

export default function Payslip() {
  const { id } = useParams();
  const [payslip, setPayslip] = useState(null);
  const [company, setCompany] = useState(EMPTY_COMPANY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      payrollService.fetchPayslip(id),
      settingsService.fetchSettings().catch(() => null),
    ])
      .then(([data, settings]) => {
        if (!active) return;
        setPayslip(data);
        setCompany(settings?.company || EMPTY_COMPANY);
      })
      .catch((error) => {
        if (active) setPayslip(null);
        toast.error("Unable to load payslip", {
          description: getApiErrorMessage(error, "Please try again."),
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="text-sm text-muted-foreground" data-testid="payslip-page">Loading payslip...</div>;
  }

  if (!payslip) {
    return (
      <div className="space-y-4 max-w-4xl" data-testid="payslip-page">
        <Link to="/payroll" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to payroll
        </Link>
        <Card className="border-border rounded-xl">
          <CardContent className="p-8 text-sm text-muted-foreground">Payslip was not found for this employee or payroll item.</CardContent>
        </Card>
      </div>
    );
  }

  const p = payslip;
  const totalDeductions = p.totalDeduction ?? ((p.tax || 0) + (p.insurance || 0) + (p.retirement || 0));
  const basicSalary = p.basicSalary ?? ((p.gross || 0) - (p.bonus || 0));
  const periodLabel = p.periodLabel || p.period || "Current period";
  const payslipRows = getPayslipRows({ p, basicSalary, totalDeductions });

  const handlePrint = () => {
    const printWindow = window.open("", "_blank", "width=900,height=700");

    if (!printWindow) {
      toast.error("Unable to open print view", {
        description: "Please allow pop-ups for this site and try again.",
      });
      return;
    }

    printWindow.document.write(buildPayslipHtml({ p, periodLabel, rows: payslipRows, company }));
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const handleDownload = () => {
    const pdf = buildPayslipPdf({ p, periodLabel, rows: payslipRows, company });
    const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `payslip-${p.employeeId}-${p.period || periodLabel}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Payslip downloaded", { description: `${p.employeeName} - ${periodLabel}` });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="payslip-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/payroll" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to payroll
        </Link>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button variant="outline" size="sm" onClick={handlePrint} data-testid="payslip-print"><Printer className="h-4 w-4 mr-1.5" /> Print</Button>
          <Button className="flex-1 sm:flex-none" size="sm" onClick={handleDownload} data-testid="payslip-download"><Download className="h-4 w-4 mr-1.5" /> Download PDF</Button>
        </div>
      </div>

      <Card className="overflow-hidden rounded-2xl border-slate-200 bg-slate-50 shadow-[0_24px_70px_hsl(222_47%_11%/0.12)]">
        <div className="bg-slate-900 px-5 py-6 text-white sm:px-8 sm:py-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-300">{company.legalName || "Company"}</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight !text-white">Payslip</h2>
              <p className="mt-1 text-sm text-slate-300">{company.hq || "Headquarters not configured"}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-300">Pay period</p>
              <div className="mt-2 font-display text-2xl font-bold !text-white">{periodLabel}</div>
              <div className="mt-2 sm:flex sm:justify-end"><StatusBadge status={p.status} /></div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 border-b border-slate-200 bg-slate-200/70 px-5 py-3 text-xs font-semibold text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>Payroll item #{p.id}</span>
          <span>Generated for {p.employeeName}</span>
        </div>

        <CardContent className="space-y-7 p-5 pt-5 sm:p-8 sm:pt-8 lg:p-8 lg:pt-8">
          <section>
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.12em] text-slate-700">Employee details</p>
            <div className="grid overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-2">
              <Detail label="Name" value={p.employeeName} />
              <Detail label="Employee ID" value={p.employeeId} bordered />
              <Detail label="Designation" value={p.title || p.designation || "-"} top />
              <Detail label="Department" value={p.department || "-"} bordered top />
            </div>
          </section>

          <section>
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.12em] text-slate-700">Payable days</p>
            <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-5">
              <DayMetric label="Working" value={p.workingDays} />
              <DayMetric label="Paid leave" value={p.paidLeaveDays} />
              <DayMetric label="Unpaid leave" value={p.unpaidLeaveDays} />
              <DayMetric label="LOP" value={p.lopDays} />
              <DayMetric label="Payable" value={p.payableDays} />
            </div>
          </section>

          <section className="grid gap-5 md:grid-cols-2">
            <PayTable
              title="Earnings"
              tone="earnings"
              rows={[
                ["Basic salary", basicSalary],
                ["Allowance", p.allowance || p.bonus || 0],
                ["Total earnings", p.gross],
              ]}
            />
            <PayTable
              title="Deductions"
              tone="deductions"
              rows={[
                ["Withholding deduction", -(p.tax || 0)],
                ["Fixed deduction", -(p.fixedDeduction || p.retirement || 0)],
                [`LOP deduction (${p.lopDays || 0} days)`, -(p.lopDeduction || 0)],
                ["Total deductions", -totalDeductions],
              ]}
            />
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-200/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-slate-600">Net pay</p>
              <p className="mt-1 text-xs text-slate-500">Calculated from the payroll run stored in HRMS.</p>
            </div>
            <div className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{formatCurrency(p.net)}</div>
          </section>

          <p className="border-t border-slate-200 pt-5 text-xs text-slate-500">
            This payslip is generated automatically. For any discrepancies, contact people@{company.domain || "company"}.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function DayMetric({ label, value }) {
  return (
    <div className="border-b border-r border-slate-200 px-3 py-3 last:border-r-0 sm:border-b-0">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 font-mono text-sm font-bold text-slate-900">{Number(value || 0)}d</div>
    </div>
  );
}

function Detail({ label, value, bordered, top }) {
  return (
    <div className={`px-4 py-3.5 ${bordered ? "sm:border-l sm:border-slate-200" : ""} ${top ? "border-t border-slate-200" : ""}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 break-words text-sm font-bold text-slate-900">{value}</div>
    </div>
  );
}

function PayTable({ title, tone, rows }) {
  const earnings = tone === "earnings";
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className={`flex items-center justify-between px-4 py-3 text-xs font-extrabold uppercase tracking-[0.1em] text-white ${earnings ? "bg-emerald-700" : "bg-rose-700"}`}>
        <span>{title}</span>
        <span>Amount</span>
      </div>
      <div>
        {rows.map(([label, value], index) => {
          const total = index === rows.length - 1;
          return (
            <div key={label} className={`flex items-center justify-between gap-4 border-t border-slate-200 px-4 py-3 text-sm first:border-t-0 ${total ? "bg-slate-50 font-bold" : ""}`}>
              <span className={total ? "text-slate-900" : "text-slate-600"}>{label}</span>
              <span className={`shrink-0 font-mono font-semibold ${value < 0 ? "text-rose-600" : "text-slate-900"}`}>
                {value < 0 ? "-" : ""}{formatCurrency(Math.abs(value || 0))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const plainCurrency = (value) => `INR ${Math.round(Number(value || 0)).toLocaleString("en-IN")}`;

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const escapePdf = (value = "") =>
  String(value)
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

function getPayslipRows({ p, basicSalary, totalDeductions }) {
  return [
    ["Basic salary", basicSalary],
    ["Allowance", p.allowance || p.bonus || 0],
    ["Total earnings", p.gross],
    ["Withholding deduction", -(p.tax || 0)],
    ["Fixed deduction", -(p.fixedDeduction || p.retirement || 0)],
    [`LOP deduction (${p.lopDays || 0} days)`, -(p.lopDeduction || 0)],
    ["Total deductions", -totalDeductions],
    ["Net pay", p.net],
  ];
}

function buildPayslipHtml({ p, periodLabel, rows, company }) {
  const rowHtml = rows
    .map(([label, value]) => `
      <tr>
        <td>${escapeHtml(label)}</td>
        <td class="amount">${escapeHtml(plainCurrency(value))}</td>
      </tr>
    `)
    .join("");

  return `
    <!doctype html>
    <html>
      <head>
        <title>Payslip ${escapeHtml(periodLabel)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #111827; margin: 32px; }
          .header { background: #111827; color: white; padding: 28px; border-radius: 12px 12px 0 0; display: flex; justify-content: space-between; }
          .content { border: 1px solid #e5e7eb; border-top: 0; padding: 28px; border-radius: 0 0 12px 12px; }
          .muted { color: #6b7280; font-size: 12px; }
          h1, h2, p { margin: 0; }
          h1 { font-size: 28px; margin-top: 6px; }
          h2 { font-size: 20px; margin-top: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 24px; }
          td { padding: 12px 0; border-bottom: 1px solid #e5e7eb; }
          .amount { text-align: right; font-family: Consolas, monospace; font-weight: 600; }
          .net { margin-top: 24px; padding: 20px; background: #f3f4f6; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
          .net strong { font-size: 28px; }
          @media print { body { margin: 16mm; } }
        </style>
      </head>
      <body>
        <section class="header">
          <div>
            <p class="muted">${escapeHtml(company.legalName || "Company")}</p>
            <h1>Payslip</h1>
            <p class="muted">${escapeHtml(company.hq || "Headquarters not configured")}</p>
          </div>
          <div style="text-align:right">
            <p class="muted">Pay period</p>
            <h2>${escapeHtml(periodLabel)}</h2>
            <p>${escapeHtml(p.status || "Generated")}</p>
          </div>
        </section>
        <section class="content">
          <h2>${escapeHtml(p.employeeName)}</h2>
          <p class="muted">${escapeHtml(p.title || p.designation || "")} - ${escapeHtml(p.department || "")}</p>
          <p class="muted">Employee ID: ${escapeHtml(p.employeeId)}</p>
          <p class="muted" style="margin-top:12px">
            Working days: ${escapeHtml(p.workingDays || 0)} |
            Paid leave: ${escapeHtml(p.paidLeaveDays || 0)} |
            Unpaid leave: ${escapeHtml(p.unpaidLeaveDays || 0)} |
            LOP days: ${escapeHtml(p.lopDays || 0)} |
            Payable days: ${escapeHtml(p.payableDays || 0)}
          </p>
          <table>${rowHtml}</table>
          <div class="net"><span>Net pay</span><strong>${escapeHtml(plainCurrency(p.net))}</strong></div>
          <p class="muted" style="margin-top:24px">This payslip is generated automatically. For any discrepancies, contact people@${escapeHtml(company.domain || "company")}.</p>
        </section>
      </body>
    </html>
  `;
}

function buildPayslipPdf({ p, periodLabel, rows, company }) {
  const earnings = rows.slice(0, 3);
  const deductions = rows.slice(3, 7);
  const stream = [
    pdfRect(0, 0, 612, 792, "0.98 0.98 0.96"),
    pdfRect(42, 626, 528, 116, "0.07 0.12 0.22"),
    pdfRect(42, 596, 528, 30, "0.90 0.94 0.96"),
    pdfText(company.legalName || "Company", 66, 708, 10, "F1", "0.88 0.92 0.96"),
    pdfText("PAYSLIP", 66, 680, 28, "F2", "1 1 1"),
    pdfText(company.hq || "Headquarters not configured", 66, 658, 10, "F1", "0.78 0.84 0.90"),
    pdfText("Pay period", 438, 704, 9, "F1", "0.78 0.84 0.90"),
    pdfText(periodLabel, 438, 681, 20, "F2", "1 1 1"),
    pdfText(p.status || "Generated", 438, 658, 11, "F2", "0.74 0.90 0.78"),
    pdfText(`Payroll item #${p.id}`, 66, 606, 10, "F1", "0.22 0.28 0.36"),
    pdfText(`Generated for ${p.employeeName}`, 390, 606, 10, "F1", "0.22 0.28 0.36"),

    pdfText("Employee details", 58, 556, 12, "F2", "0.07 0.12 0.22"),
    pdfRect(42, 456, 528, 82, "1 1 1"),
    pdfLine(42, 538, 570, 538, "0.88 0.90 0.94"),
    pdfLine(306, 456, 306, 538, "0.88 0.90 0.94"),
    pdfText("Name", 60, 514, 9, "F1", "0.43 0.47 0.54"),
    pdfText(p.employeeName, 60, 494, 13, "F2", "0.07 0.12 0.22"),
    pdfText("Employee ID", 330, 514, 9, "F1", "0.43 0.47 0.54"),
    pdfText(String(p.employeeId), 330, 494, 13, "F2", "0.07 0.12 0.22"),
    pdfText("Designation", 60, 474, 9, "F1", "0.43 0.47 0.54"),
    pdfText(p.title || p.designation || "-", 60, 458, 11, "F1", "0.07 0.12 0.22"),
    pdfText("Department", 330, 474, 9, "F1", "0.43 0.47 0.54"),
    pdfText(p.department || "-", 330, 458, 11, "F1", "0.07 0.12 0.22"),

    pdfText(`Days: ${p.payableDays || 0} payable / ${p.workingDays || 0} working / ${p.lopDays || 0} LOP`, 58, 432, 10, "F1", "0.43 0.47 0.54"),
    pdfText("Earnings", 58, 408, 12, "F2", "0.07 0.12 0.22"),
    pdfText("Deductions", 330, 408, 12, "F2", "0.07 0.12 0.22"),
    ...pdfTable(42, 252, 244, earnings, "0.12 0.47 0.34", 26),
    ...pdfTable(314, 252, 256, deductions, "0.73 0.27 0.19", 26),

    pdfRect(42, 216, 528, 56, "0.94 0.96 0.97"),
    pdfText("Net pay", 64, 246, 11, "F1", "0.43 0.47 0.54"),
    pdfText(plainCurrency(p.net), 374, 238, 24, "F2", "0.07 0.12 0.22"),
    pdfText("This amount is calculated from the payroll run stored in HRMS.", 64, 226, 9, "F1", "0.43 0.47 0.54"),

    pdfLine(42, 174, 570, 174, "0.86 0.88 0.92"),
    pdfText(`This payslip is generated automatically. For discrepancies, contact people@${company.domain || "company"}.`, 42, 154, 9, "F1", "0.43 0.47 0.54"),
  ].join("\n");

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj",
    `6 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object) => {
    offsets.push(pdf.length);
    pdf += `${object}\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return pdf;
}

function pdfText(value, x, y, size = 10, font = "F1", color = "0 0 0") {
  return `BT ${color} rg /${font} ${size} Tf ${x} ${y} Td (${escapePdf(value)}) Tj ET`;
}

function pdfRect(x, y, width, height, color) {
  return `q ${color} rg ${x} ${y} ${width} ${height} re f Q`;
}

function pdfLine(x1, y1, x2, y2, color = "0 0 0") {
  return `q ${color} RG 0.8 w ${x1} ${y1} m ${x2} ${y2} l S Q`;
}

function pdfTable(x, y, width, rows, accentColor, rowHeight = 34) {
  const totalHeight = rowHeight * rows.length + 32;
  const rightX = x + width - 16;
  const commands = [
    pdfRect(x, y, width, totalHeight, "1 1 1"),
    pdfRect(x, y + totalHeight - 32, width, 32, accentColor),
    pdfText("Component", x + 16, y + totalHeight - 21, 9, "F2", "1 1 1"),
    pdfText("Amount", rightX - 44, y + totalHeight - 21, 9, "F2", "1 1 1"),
  ];

  rows.forEach(([label, value], index) => {
    const rowY = y + totalHeight - 32 - rowHeight * (index + 1);
    commands.push(pdfLine(x, rowY, x + width, rowY, "0.88 0.90 0.94"));
    commands.push(pdfText(label, x + 16, rowY + 13, 10, index === rows.length - 1 ? "F2" : "F1", "0.07 0.12 0.22"));
    commands.push(pdfText(plainCurrency(value), rightX - 72, rowY + 13, 10, "F2", value < 0 ? "0.73 0.27 0.19" : "0.07 0.12 0.22"));
  });

  return commands;
}
