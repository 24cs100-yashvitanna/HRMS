const prisma = require("../database/prisma");

const PEOPLE_ROLES = new Set(["admin", "hr"]);
const REVIEW_STATUSES = new Set(["Not Started", "Self Submitted", "Manager Submitted", "Completed"]);

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());

const assertRating = (value, label) => {
  if (value === undefined || value === null || value === "") return null;
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    const error = new Error(`${label} must be an integer between 1 and 5`);
    error.statusCode = 400;
    throw error;
  }
  return rating;
};

const trimOptional = (value) => {
  if (value === undefined || value === null) return null;
  return String(value).trim();
};

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const getVisibleEmployeeIds = async (actor) => {
  if (isPeopleRole(actor.role)) {
    const employees = await prisma.employee.findMany({ select: { id: true } });
    return employees.map((employee) => employee.id);
  }

  const employees = await prisma.employee.findMany({
    select: { id: true, reportingManagerId: true },
  });
  return [actor.id, ...getTeamIds(employees, actor.id)];
};

const getDefaultPeriod = () => {
  const now = new Date();
  const quarter = Math.floor(now.getMonth() / 3);
  const start = new Date(Date.UTC(now.getFullYear(), quarter * 3, 1));
  const end = new Date(Date.UTC(now.getFullYear(), quarter * 3 + 3, 0, 23, 59, 59, 999));
  return {
    name: `Q${quarter + 1} ${now.getFullYear()} Review`,
    periodStart: start,
    periodEnd: end,
  };
};

const mapEmployee = (employee) => ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
  department: employee.department,
  designation: employee.designation,
  reportingManagerId: employee.reportingManagerId,
});

const mapCycle = (cycle) => ({
  id: cycle.id,
  name: cycle.name,
  periodStart: cycle.periodStart.toISOString(),
  periodEnd: cycle.periodEnd.toISOString(),
  status: cycle.status,
  createdByName: cycle.createdBy?.name || null,
  createdAt: cycle.createdAt.toISOString(),
  updatedAt: cycle.updatedAt.toISOString(),
});

const mapReview = (review) => ({
  id: review.id,
  cycleId: review.cycleId,
  cycleName: review.cycle?.name || null,
  employeeId: review.employeeId,
  employee: review.employee ? mapEmployee(review.employee) : null,
  managerId: review.managerId,
  managerName: review.manager?.name || null,
  status: review.status,
  selfRating: review.selfRating,
  selfAssessment: review.selfAssessment || "",
  selfSubmittedAt: review.selfSubmittedAt?.toISOString?.() || null,
  managerRating: review.managerRating,
  managerAssessment: review.managerAssessment || "",
  managerFeedback: review.managerFeedback || "",
  managerSubmittedAt: review.managerSubmittedAt?.toISOString?.() || null,
  completedAt: review.completedAt?.toISOString?.() || null,
  updatedAt: review.updatedAt.toISOString(),
});

const reviewInclude = {
  cycle: true,
  employee: {
    select: {
      id: true,
      name: true,
      email: true,
      department: true,
      designation: true,
      reportingManagerId: true,
    },
  },
  manager: {
    select: {
      id: true,
      name: true,
    },
  },
};

const ensureActiveCycle = async (actor) => {
  const active = await prisma.performanceReviewCycle.findFirst({
    where: { status: "Active" },
    include: { createdBy: { select: { name: true } } },
    orderBy: [{ periodStart: "desc" }, { id: "desc" }],
  });

  if (active) return active;

  const period = getDefaultPeriod();
  return prisma.performanceReviewCycle.create({
    data: {
      ...period,
      createdById: actor.id,
    },
    include: { createdBy: { select: { name: true } } },
  });
};

const ensureReviewsForCycle = async (cycleId, employeeIds) => {
  if (!employeeIds.length) return;

  const employees = await prisma.employee.findMany({
    where: { id: { in: employeeIds } },
    select: { id: true, reportingManagerId: true },
  });

  for (const employee of employees) {
    await prisma.performanceReview.upsert({
      where: {
        cycleId_employeeId: {
          cycleId,
          employeeId: employee.id,
        },
      },
      update: {
        managerId: employee.reportingManagerId || null,
      },
      create: {
        cycleId,
        employeeId: employee.id,
        managerId: employee.reportingManagerId || null,
      },
    });
  }
};

const buildSummary = (reviews, actor) => {
  const teamReviews = reviews.filter((review) => review.employeeId !== actor.id);
  const source = isPeopleRole(actor.role) ? reviews : teamReviews;
  const submitted = source.filter((review) => review.status !== "Not Started").length;
  const managerSubmitted = source.filter((review) => ["Manager Submitted", "Completed"].includes(review.status)).length;
  const completed = source.filter((review) => review.status === "Completed").length;
  const ratings = source.map((review) => review.managerRating || review.selfRating).filter(Boolean);

  return {
    total: source.length,
    submitted,
    pending: Math.max(0, source.length - submitted),
    managerSubmitted,
    completed,
    averageRating: ratings.length ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)) : 0,
  };
};

const getPerformance = async ({ actor, cycleId }) => {
  const activeCycle = cycleId
    ? await prisma.performanceReviewCycle.findUnique({
        where: { id: Number(cycleId) },
        include: { createdBy: { select: { name: true } } },
      })
    : await ensureActiveCycle(actor);

  if (!activeCycle) {
    const error = new Error("Performance review cycle not found");
    error.statusCode = 404;
    throw error;
  }

  const visibleEmployeeIds = await getVisibleEmployeeIds(actor);
  await ensureReviewsForCycle(activeCycle.id, visibleEmployeeIds);

  const [cycles, reviews] = await Promise.all([
    prisma.performanceReviewCycle.findMany({
      include: { createdBy: { select: { name: true } } },
      orderBy: [{ periodStart: "desc" }, { id: "desc" }],
    }),
    prisma.performanceReview.findMany({
      where: {
        cycleId: activeCycle.id,
        employeeId: { in: visibleEmployeeIds.length ? visibleEmployeeIds : [-1] },
      },
      include: reviewInclude,
      orderBy: [{ employee: { name: "asc" } }, { id: "asc" }],
    }),
  ]);

  const mappedReviews = reviews.map(mapReview);

  return {
    activeCycle: mapCycle(activeCycle),
    cycles: cycles.map(mapCycle),
    summary: buildSummary(reviews, actor),
    reviews: mappedReviews.filter((review) => isPeopleRole(actor.role) || review.employeeId !== actor.id),
    me: mappedReviews.find((review) => review.employeeId === actor.id) || null,
  };
};

const createCycle = async ({ actor, input }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can create performance review cycles");
    error.statusCode = 403;
    throw error;
  }

  if (!input?.name || !input?.periodStart || !input?.periodEnd) {
    const error = new Error("Cycle name, period start, and period end are required");
    error.statusCode = 400;
    throw error;
  }

  const cycle = await prisma.performanceReviewCycle.create({
    data: {
      name: String(input.name).trim(),
      periodStart: new Date(input.periodStart),
      periodEnd: new Date(input.periodEnd),
      status: input.status || "Active",
      createdById: actor.id,
    },
    include: { createdBy: { select: { name: true } } },
  });

  return mapCycle(cycle);
};

const updateCycle = async ({ actor, cycleId, input }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can update performance review cycles");
    error.statusCode = 403;
    throw error;
  }

  const data = {};
  if (input.name !== undefined) data.name = String(input.name).trim();
  if (input.periodStart !== undefined) data.periodStart = new Date(input.periodStart);
  if (input.periodEnd !== undefined) data.periodEnd = new Date(input.periodEnd);
  if (input.status !== undefined) data.status = String(input.status);

  const cycle = await prisma.performanceReviewCycle.update({
    where: { id: cycleId },
    data,
    include: { createdBy: { select: { name: true } } },
  });

  return mapCycle(cycle);
};

const getReviewForUpdate = async (reviewId) => {
  const review = await prisma.performanceReview.findUnique({
    where: { id: reviewId },
    include: reviewInclude,
  });

  if (!review) {
    const error = new Error("Performance review not found");
    error.statusCode = 404;
    throw error;
  }

  return review;
};

const submitSelfAssessment = async ({ actor, reviewId, input }) => {
  const review = await getReviewForUpdate(reviewId);
  if (review.employeeId !== actor.id) {
    const error = new Error("You can only submit your own self-assessment");
    error.statusCode = 403;
    throw error;
  }

  const selfRating = assertRating(input.selfRating, "Self rating");
  const selfAssessment = trimOptional(input.selfAssessment);
  if (!selfRating || !selfAssessment) {
    const error = new Error("Self rating and self-assessment are required");
    error.statusCode = 400;
    throw error;
  }

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      selfRating,
      selfAssessment,
      selfSubmittedAt: new Date(),
      status: review.managerSubmittedAt ? "Completed" : "Self Submitted",
      completedAt: review.managerSubmittedAt ? new Date() : null,
    },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const canManageReview = async ({ actor, review }) => {
  if (isPeopleRole(actor.role)) return true;
  const employees = await prisma.employee.findMany({
    select: { id: true, reportingManagerId: true },
  });
  const teamIds = getTeamIds(employees, actor.id);
  return teamIds.includes(review.employeeId);
};

const submitManagerAssessment = async ({ actor, reviewId, input }) => {
  const review = await getReviewForUpdate(reviewId);
  if (!(await canManageReview({ actor, review }))) {
    const error = new Error("You do not have permission to assess this employee");
    error.statusCode = 403;
    throw error;
  }

  const managerRating = assertRating(input.managerRating, "Manager rating");
  const managerAssessment = trimOptional(input.managerAssessment);
  if (!managerRating || !managerAssessment) {
    const error = new Error("Manager rating and assessment are required");
    error.statusCode = 400;
    throw error;
  }

  const status = input.status && REVIEW_STATUSES.has(input.status) ? input.status : review.selfSubmittedAt ? "Completed" : "Manager Submitted";
  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      managerId: review.managerId || actor.id,
      managerRating,
      managerAssessment,
      managerFeedback: trimOptional(input.managerFeedback),
      managerSubmittedAt: new Date(),
      status,
      completedAt: status === "Completed" ? new Date() : null,
    },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const getPerformanceSummary = async (actor) => {
  const performance = await getPerformance({ actor });
  return {
    activeCycle: performance.activeCycle,
    summary: performance.summary,
    me: performance.me,
    reviews: performance.reviews.slice(0, 5),
  };
};

module.exports = {
  createCycle,
  getPerformance,
  getPerformanceSummary,
  submitManagerAssessment,
  submitSelfAssessment,
  updateCycle,
};
