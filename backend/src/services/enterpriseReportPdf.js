const PDFDocument = require("pdfkit");

const COLORS = {
  navy: "#14213D",
  blue: "#2563EB",
  blueSoft: "#EAF1FF",
  cyan: "#0891B2",
  green: "#059669",
  orange: "#EA580C",
  purple: "#7C3AED",
  red: "#DC2626",
  ink: "#172033",
  muted: "#667085",
  border: "#D9E2F1",
  panel: "#F6F8FC",
  white: "#FFFFFF",
};

const CHART_COLORS = [COLORS.blue, COLORS.purple, COLORS.green, COLORS.orange, COLORS.cyan, COLORS.red];
const PAGE = { margin: 38, headerHeight: 78, footerHeight: 28 };

const humanize = (value) => String(value || "")
  .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
  .replace(/[_-]+/g, " ")
  .replace(/\b\w/g, (character) => character.toUpperCase());

const displayValue = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return String(value);
};

const truncate = (doc, value, width, fontSize = 7) => {
  const text = displayValue(value).replace(/\s+/g, " ").trim();
  if (doc.widthOfString(text, { size: fontSize }) <= width) return text;
  let result = text;
  while (result.length > 1 && doc.widthOfString(`${result}…`, { size: fontSize }) > width) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
};

const reportLabel = (report) => {
  const labels = {
    employees: "Workforce Intelligence",
    attendance: "Attendance & Time",
    leave: "Leave Management",
    payroll: "Payroll Executive",
    lifecycle: "Employee Lifecycle",
    performance: "Performance Management",
    departments: "Organization Structure",
  };
  return labels[report.type] || "HR Analytics";
};

const reportSubtitle = (report) => {
  const subtitles = {
    employees: "Executive workforce composition and organizational overview",
    attendance: "Attendance behavior, time records, and workforce presence",
    leave: "Leave demand, approval outcomes, and absence patterns",
    payroll: "Compensation totals, payroll outcomes, and payment records",
    lifecycle: "Onboarding and offboarding execution across the organization",
    performance: "Review completion, ratings, and employee performance outcomes",
    departments: "Department headcount, leadership, and structural coverage",
  };
  return subtitles[report.type] || "Executive HRMS operational report";
};

const metricAccent = (index) => [COLORS.blue, COLORS.purple, COLORS.green, COLORS.orange][index % 4];

const drawPageChrome = (doc, report) => {
  const width = doc.page.width;
  const contentWidth = width - PAGE.margin * 2;

  doc.rect(0, 0, width, PAGE.headerHeight).fill(COLORS.navy);
  doc.roundedRect(PAGE.margin, 20, 34, 34, 8).fill(COLORS.blue);
  doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(17).text("F", PAGE.margin, 27, {
    width: 34,
    align: "center",
  });
  doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(13)
    .text("FUTURRIZON HRMS", PAGE.margin + 46, 23);
  doc.fillColor("#B9C6DD").font("Helvetica").fontSize(7.5)
    .text("PEOPLE OPERATIONS & WORKFORCE INTELLIGENCE", PAGE.margin + 46, 42);

  doc.fillColor("#B9C6DD").font("Helvetica-Bold").fontSize(7)
    .text(reportLabel(report).toUpperCase(), width - PAGE.margin - 220, 25, { width: 220, align: "right" });
  doc.fillColor(COLORS.white).font("Helvetica").fontSize(8)
    .text(report.scope === "company" ? "Company-wide scope" : "Self and team scope", width - PAGE.margin - 220, 40, {
      width: 220,
      align: "right",
    });

  doc.moveTo(PAGE.margin, PAGE.headerHeight + 1)
    .lineTo(PAGE.margin + contentWidth, PAGE.headerHeight + 1)
    .strokeColor(COLORS.border)
    .lineWidth(0.7)
    .stroke();
};

const addPage = (doc, report) => {
  doc.addPage();
  drawPageChrome(doc, report);
  doc.y = PAGE.headerHeight + 22;
};

const ensureSpace = (doc, report, height) => {
  const bottom = doc.page.height - PAGE.footerHeight - PAGE.margin;
  if (doc.y + height > bottom) addPage(doc, report);
};

const drawSectionTitle = (doc, report, title, description, eyebrow = "REPORT OVERVIEW") => {
  ensureSpace(doc, report, description ? 46 : 34);
  doc.fillColor(COLORS.blue).font("Helvetica-Bold").fontSize(7.5)
    .text(eyebrow, PAGE.margin, doc.y);
  doc.moveDown(0.4);
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(14).text(title);
  if (description) {
    doc.moveDown(0.2);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(description, {
      width: doc.page.width - PAGE.margin * 2,
    });
  }
  doc.moveDown(0.8);
};

const drawReportIntroduction = (doc, report) => {
  const generated = new Date(report.generatedAt);
  drawSectionTitle(doc, report, report.title, reportSubtitle(report), "EXECUTIVE REPORT");

  const contentWidth = doc.page.width - PAGE.margin * 2;
  const y = doc.y;
  doc.roundedRect(PAGE.margin, y, contentWidth, 38, 6).fill(COLORS.panel);
  const entries = [
    ["Generated", generated.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })],
    ["Reporting scope", report.scope === "company" ? "Company-wide" : "Self and team"],
    ["Records included", String(report.rows?.length || 0)],
  ];
  const itemWidth = contentWidth / entries.length;
  entries.forEach(([label, value], index) => {
    const x = PAGE.margin + index * itemWidth;
    if (index) {
      doc.moveTo(x, y + 9).lineTo(x, y + 29).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    }
    doc.fillColor(COLORS.muted).font("Helvetica-Bold").fontSize(6.8)
      .text(label.toUpperCase(), x + 12, y + 8, { width: itemWidth - 24 });
    doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9)
      .text(value, x + 12, y + 20, { width: itemWidth - 24 });
  });
  doc.y = y + 54;
};

const drawSummary = (doc, report) => {
  const metrics = Object.entries(report.summary || {});
  if (!metrics.length) return;
  drawSectionTitle(doc, report, "Executive summary", "A concise view of the most important indicators in this report.", "KEY METRICS");

  const contentWidth = doc.page.width - PAGE.margin * 2;
  const gap = 10;
  const columns = Math.min(4, metrics.length);
  const cardWidth = (contentWidth - gap * (columns - 1)) / columns;
  const cardHeight = 62;
  const baseY = doc.y;

  metrics.forEach(([key, value], index) => {
    const rowIndex = Math.floor(index / columns);
    const columnIndex = index % columns;
    const y = baseY + rowIndex * (cardHeight + gap);
    const x = PAGE.margin + columnIndex * (cardWidth + gap);
    const accent = metricAccent(index);

    doc.roundedRect(x, y, cardWidth, cardHeight, 7).fillAndStroke(COLORS.white, COLORS.border);
    doc.roundedRect(x, y, 5, cardHeight, 3).fill(accent);
    doc.fillColor(COLORS.muted).font("Helvetica-Bold").fontSize(7)
      .text(humanize(key).toUpperCase(), x + 15, y + 12, { width: cardWidth - 26 });
    doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(18)
      .text(displayValue(value), x + 15, y + 30, { width: cardWidth - 26 });
  });

  doc.y = baseY + Math.ceil(metrics.length / columns) * (cardHeight + gap) + 6;
};

const drawChart = (doc, report) => {
  const chartEntry = Object.entries(report.charts || {}).find(([, values]) => Array.isArray(values) && values.length);
  if (!chartEntry) return;
  const [chartName, values] = chartEntry;
  const chartHeight = 138;
  ensureSpace(doc, report, chartHeight + 68);
  drawSectionTitle(doc, report, `${humanize(chartName)} overview`, "Distribution of the primary report measure.", "DATA VISUALIZATION");

  const contentWidth = doc.page.width - PAGE.margin * 2;
  const x = PAGE.margin;
  const y = doc.y;
  doc.roundedRect(x, y, contentWidth, chartHeight, 8).fillAndStroke(COLORS.panel, COLORS.border);

  const max = Math.max(...values.map((item) => Number(item.value) || 0), 1);
  const labelWidth = Math.min(145, contentWidth * 0.25);
  const barX = x + labelWidth + 24;
  const barWidth = contentWidth - labelWidth - 68;
  const rowHeight = Math.min(24, (chartHeight - 26) / Math.max(values.length, 1));
  values.slice(0, 8).forEach((item, index) => {
    const rowY = y + 14 + index * rowHeight;
    const value = Number(item.value) || 0;
    const width = Math.max(2, (value / max) * barWidth);
    doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(7.5)
      .text(truncate(doc, item.name, labelWidth - 12, 7.5), x + 14, rowY + 2, { width: labelWidth - 12 });
    doc.roundedRect(barX, rowY, barWidth, 10, 4).fill("#E3E9F3");
    doc.roundedRect(barX, rowY, width, 10, 4).fill(CHART_COLORS[index % CHART_COLORS.length]);
    doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(7.5)
      .text(displayValue(value), barX + barWidth + 8, rowY + 1, { width: 34, align: "right" });
  });
  doc.y = y + chartHeight + 18;
};

const tableColumnGroups = (rows) => {
  const columns = Object.keys(rows[0] || {});
  if (columns.length <= 7) return [columns];

  const identityCandidates = ["Employee", "Name", "Department", "Period", "Type", "ID"];
  const identity = identityCandidates.filter((column) => columns.includes(column)).slice(0, 2);
  const remaining = columns.filter((column) => !identity.includes(column));
  const size = Math.max(4, 7 - identity.length);
  const groups = [];
  for (let index = 0; index < remaining.length; index += size) {
    groups.push([...identity, ...remaining.slice(index, index + size)]);
  }
  return groups;
};

const drawTableHeader = (doc, columns, widths, y) => {
  let x = PAGE.margin;
  const height = 25;
  doc.rect(PAGE.margin, y, widths.reduce((sum, width) => sum + width, 0), height).fill(COLORS.navy);
  columns.forEach((column, index) => {
    doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(6.5)
      .text(humanize(column).toUpperCase(), x + 6, y + 8, {
        width: widths[index] - 12,
        height: 12,
        ellipsis: true,
      });
    x += widths[index];
  });
  return height;
};

const drawTableGroup = (doc, report, rows, columns, groupIndex, groupCount) => {
  const contentWidth = doc.page.width - PAGE.margin * 2;
  const weights = columns.map((column) => {
    if (/email|reason|remarks|strength|improvement|parameter/i.test(column)) return 1.55;
    if (/employee|name|designation|department|checklist/i.test(column)) return 1.25;
    if (/id|days|hours|rating|status/i.test(column)) return 0.75;
    return 1;
  });
  const weightTotal = weights.reduce((sum, value) => sum + value, 0);
  const widths = weights.map((weight) => contentWidth * weight / weightTotal);
  const rowHeight = 25;

  ensureSpace(doc, report, 90);
  drawSectionTitle(
    doc,
    report,
    groupCount > 1 ? `Detailed records · view ${groupIndex + 1} of ${groupCount}` : "Detailed records",
    groupCount > 1 ? "Wide records are separated into readable business views." : "Complete operational detail supporting the executive summary.",
    "REPORT DETAIL",
  );

  let headerY = doc.y;
  drawTableHeader(doc, columns, widths, headerY);
  doc.y = headerY + 25;

  rows.forEach((row, rowIndex) => {
    ensureSpace(doc, report, rowHeight + 4);
    if (doc.y < PAGE.headerHeight + 40) {
      drawTableHeader(doc, columns, widths, doc.y);
      doc.y += 25;
    }
    const y = doc.y;
    doc.rect(PAGE.margin, y, contentWidth, rowHeight)
      .fill(rowIndex % 2 === 0 ? COLORS.white : COLORS.panel);
    doc.moveTo(PAGE.margin, y + rowHeight).lineTo(PAGE.margin + contentWidth, y + rowHeight)
      .strokeColor(COLORS.border).lineWidth(0.4).stroke();

    let x = PAGE.margin;
    columns.forEach((column, columnIndex) => {
      const value = truncate(doc, row[column], widths[columnIndex] - 12, 6.8);
      doc.fillColor(COLORS.ink).font("Helvetica").fontSize(6.8)
        .text(value, x + 6, y + 8, { width: widths[columnIndex] - 12, height: 11 });
      x += widths[columnIndex];
    });
    doc.y = y + rowHeight;
  });
  doc.y += 18;
};

const drawEmptyState = (doc, report) => {
  drawSectionTitle(doc, report, "Detailed records", "No records matched the selected report scope.", "REPORT DETAIL");
  const contentWidth = doc.page.width - PAGE.margin * 2;
  doc.roundedRect(PAGE.margin, doc.y, contentWidth, 70, 8).fillAndStroke(COLORS.panel, COLORS.border);
  doc.fillColor(COLORS.muted).font("Helvetica-Bold").fontSize(10)
    .text("No report records available", PAGE.margin, doc.y + 27, { width: contentWidth, align: "center" });
  doc.y += 86;
};

const addPageNumbers = (doc) => {
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    doc.switchToPage(index);
    const width = doc.page.width;
    const y = doc.page.height - PAGE.margin - 22;
    doc.moveTo(PAGE.margin, y - 6).lineTo(width - PAGE.margin, y - 6)
      .strokeColor(COLORS.border).lineWidth(0.5).stroke();
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(6.8)
      .text("CONFIDENTIAL · FUTURRIZON HRMS", PAGE.margin, y, { width: 220, lineBreak: false });
    doc.text(`Page ${index + 1} of ${range.count}`, width - PAGE.margin - 120, y, {
      width: 120,
      align: "right",
      lineBreak: false,
    });
  }
};

const toEnterprisePdfBuffer = (report) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margins: { top: PAGE.headerHeight + 22, right: PAGE.margin, bottom: 44, left: PAGE.margin },
    bufferPages: true,
    info: {
      Title: report.title,
      Author: "Futurrizon HRMS",
      Subject: reportSubtitle(report),
      Keywords: `HRMS, ${report.type}, executive report`,
    },
  });
  const chunks = [];
  doc.on("data", (chunk) => chunks.push(chunk));
  doc.on("end", () => resolve(Buffer.concat(chunks)));
  doc.on("error", reject);

  drawPageChrome(doc, report);
  doc.y = PAGE.headerHeight + 22;
  drawReportIntroduction(doc, report);
  drawSummary(doc, report);
  drawChart(doc, report);

  const rows = report.rows || [];
  if (rows.length) {
    const groups = tableColumnGroups(rows);
    groups.forEach((columns, index) => {
      drawTableGroup(doc, report, rows, columns, index, groups.length);
    });
  } else {
    drawEmptyState(doc, report);
  }

  addPageNumbers(doc);
  doc.end();
});

module.exports = {
  toEnterprisePdfBuffer,
};
