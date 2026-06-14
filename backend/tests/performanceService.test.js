const test = require("node:test");
const assert = require("node:assert/strict");

const {
  averageWindow,
  calculateWeightedScore,
  getMonthPeriod,
} = require("../src/services/performanceService");

test("zero ratings are treated as Not Applicable and excluded from weighted averages", () => {
  assert.equal(calculateWeightedScore([
    { rating: 5, weight: 2 },
    { rating: 0, weight: 100 },
    { rating: 3, weight: 1 },
  ]), 4.33);
  assert.equal(calculateWeightedScore([{ rating: 0, weight: 1 }]), 0);
});

test("experience over 24 completed months uses a quarterly window", () => {
  const cutoff = new Date("2026-06-30T23:59:59.999Z");
  assert.deepEqual(averageWindow("2024-06-30T00:00:00.000Z", cutoff), {
    experienceMonths: 24,
    label: "Half-yearly average",
    months: 6,
  });
  assert.deepEqual(averageWindow("2024-05-30T00:00:00.000Z", cutoff), {
    experienceMonths: 25,
    label: "Quarterly average",
    months: 3,
  });
});

test("selected month produces stable UTC period boundaries", () => {
  const period = getMonthPeriod("2024-02");
  assert.equal(period.reviewMonth, "2024-02");
  assert.equal(period.periodStart.toISOString(), "2024-02-01T00:00:00.000Z");
  assert.equal(period.periodEnd.toISOString(), "2024-02-29T23:59:59.999Z");
});
