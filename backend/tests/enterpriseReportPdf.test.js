const test = require("node:test");
const assert = require("node:assert/strict");

const { toEnterprisePdfBuffer } = require("../src/services/enterpriseReportPdf");

test("enterprise report renderer creates a branded multipage PDF", async () => {
  const rows = Array.from({ length: 24 }, (_, index) => ({
    Employee: `Employee ${index + 1}`,
    Department: index % 2 ? "Technology" : "Operations",
    Designation: "Specialist",
    Status: index % 3 ? "Active" : "Pending",
    Rating: index % 5,
    Remarks: "Executive report verification record",
    "Updated At": "2026-06-14T00:00:00.000Z",
  }));
  const buffer = await toEnterprisePdfBuffer({
    type: "performance",
    title: "Performance evaluation report",
    generatedAt: "2026-06-14T00:00:00.000Z",
    scope: "company",
    summary: {
      evaluations: rows.length,
      submitted: 16,
      shared: 8,
      pending: 8,
      averageRating: 4.2,
    },
    charts: {
      statuses: [
        { name: "Submitted", value: 16 },
        { name: "Pending", value: 8 },
      ],
    },
    rows,
  });

  assert.equal(buffer.subarray(0, 4).toString(), "%PDF");
  assert.ok(buffer.length > 5000);
  assert.ok((buffer.toString("latin1").match(/\/Type \/Page\b/g) || []).length >= 2);
});
