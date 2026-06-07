const prisma = require("../database/prisma");

const PEOPLE_ROLES = new Set(["admin", "hr"]);
const REVIEW_STATUSES = new Set(["Not Started", "Draft", "Submitted", "Shared"]);

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());

const trimOptional = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
};

const assertRating = (value, label = "Rating") => {
  if (value === undefined || value === null || value === "") return null;
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    const error = new Error(`${label} must be a number between 0 and 5`);
    error.statusCode = 400;
    throw error;
  }
  return Number(rating.toFixed(2));
};

const calculateScore = (ratings) => {
  const applicable = ratings.map(Number).filter((rating) => Number.isFinite(rating) && rating > 0);
  return applicable.length
    ? Number((applicable.reduce((sum, rating) => sum + rating, 0) / applicable.length).toFixed(2))
    : 0;
};

const getMonthPeriod = (monthValue) => {
  const now = new Date();
  const fallback = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const reviewMonth = /^\d{4}-\d{2}$/.test(String(monthValue || "")) ? String(monthValue) : fallback;
  const [year, month] = reviewMonth.split("-").map(Number);
  const periodStart = new Date(Date.UTC(year, month - 1, 1));
  const periodEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return {
    name: `${periodStart.toLocaleString("en-US", { month: "long", timeZone: "UTC" })} ${year} Evaluation`,
    periodStart,
    periodEnd,
    reviewMonth,
  };
};

const mapEmployee = (employee) => ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
  department: employee.department,
  departmentId: employee.departmentId,
  designation: employee.designation,
  joiningDate: employee.joiningDate?.toISOString?.() || null,
  reportingManagerId: employee.reportingManagerId,
});

const monthsBetween = (fromDate, toDate = new Date()) => {
  if (!fromDate) return 0;
  const start = new Date(fromDate);
  return Math.max(0, (toDate.getFullYear() - start.getFullYear()) * 12 + (toDate.getMonth() - start.getMonth()));
};

const averageWindowForEmployee = (employee) => {
  const experienceMonths = monthsBetween(employee.joiningDate);
  return {
    experienceMonths,
    label: experienceMonths >= 24 ? "Quarterly average" : "Half-yearly average",
    months: experienceMonths >= 24 ? 3 : 6,
  };
};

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

const mapParameter = (parameter) => ({
  id: parameter.id,
  name: parameter.name,
  description: parameter.description || "",
  department: parameter.department || parameter.departmentRef?.name || "All departments",
  departmentId: parameter.departmentId,
  weight: Number(parameter.weight || 1),
  isActive: parameter.isActive,
});

const mapReview = (review, history = []) => {
  const averageWindow = review.employee ? averageWindowForEmployee(review.employee) : null;
  const ratings = history
    .map((item) => Number(item.managerRating || 0))
    .filter((rating) => rating > 0);

  return {
    id: review.id,
    cycleId: review.cycleId,
    cycleName: review.cycle?.name || null,
    reviewMonth: review.reviewMonth,
    employeeId: review.employeeId,
    employee: review.employee ? mapEmployee(review.employee) : null,
    managerId: review.managerId,
    managerName: review.manager?.name || null,
    status: review.status,
    selfRating: review.selfRating,
    selfAssessment: review.selfAssessment || "",
    selfSubmittedAt: review.selfSubmittedAt?.toISOString?.() || null,
    managerRating: review.managerRating === null || review.managerRating === undefined ? null : Number(review.managerRating),
    monthlyScore: review.managerRating === null || review.managerRating === undefined ? null : Number(review.managerRating),
    managerAssessment: review.managerAssessment || "",
    managerFeedback: review.managerFeedback || "",
    strengths: review.strengths || "",
    improvementAreas: review.improvementAreas || "",
    actionItems: review.actionItems || "",
    sharedWithEmployee: review.sharedWithEmployee,
    reminderSentAt: review.reminderSentAt?.toISOString?.() || null,
    managerSubmittedAt: review.managerSubmittedAt?.toISOString?.() || null,
    completedAt: review.completedAt?.toISOString?.() || null,
    updatedAt: review.updatedAt.toISOString(),
    parameterRatings: (review.parameterRatings || []).map((item) => ({
      id: item.id,
      parameterId: item.parameterId,
      parameterName: item.parameter?.name || "",
      description: item.parameter?.description || "",
      department: item.parameter?.department || item.parameter?.departmentRef?.name || "All departments",
      weight: Number(item.parameter?.weight || 1),
      rating: Number(item.rating),
    })),
    averageWindow,
    rollingAverage: ratings.length ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(2)) : 0,
    history: history.map((item) => ({
      id: item.id,
      reviewMonth: item.reviewMonth,
      rating: item.managerRating === null || item.managerRating === undefined ? null : Number(item.managerRating),
      status: item.status,
      strengths: item.strengths || "",
      improvementAreas: item.improvementAreas || "",
      feedback: item.managerFeedback || "",
      actionItems: item.actionItems || "",
      sharedWithEmployee: item.sharedWithEmployee,
      submittedAt: item.managerSubmittedAt?.toISOString?.() || null,
    })),
  };
};

const reviewInclude = {
  cycle: true,
  employee: {
    select: {
      id: true,
      name: true,
      email: true,
      department: true,
      departmentId: true,
      designation: true,
      joiningDate: true,
      reportingManagerId: true,
    },
  },
  manager: {
    select: {
      id: true,
      name: true,
    },
  },
  parameterRatings: {
    include: {
      parameter: {
        include: { departmentRef: { select: { name: true } } },
      },
    },
    orderBy: { parameterId: "asc" },
  },
};

const getOrCreateMonthlyCycle = async (actor, monthValue) => {
  const period = getMonthPeriod(monthValue);
  const existing = await prisma.performanceReviewCycle.findFirst({
    where: {
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
    },
    include: { createdBy: { select: { name: true } } },
  });

  if (existing) return { cycle: existing, reviewMonth: period.reviewMonth };

  const cycle = await prisma.performanceReviewCycle.create({
    data: {
      name: period.name,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      status: "Active",
      createdById: actor.id,
    },
    include: { createdBy: { select: { name: true } } },
  });

  return { cycle, reviewMonth: period.reviewMonth };
};

const getVisibleEmployeeIds = async (actor) => {
  if (isPeopleRole(actor.role)) {
    const employees = await prisma.employee.findMany({ select: { id: true } });
    return employees.map((employee) => employee.id);
  }

  const directReports = await prisma.employee.findMany({
    where: { reportingManagerId: actor.id },
    select: { id: true },
  });
  return [actor.id, ...directReports.map((employee) => employee.id)];
};

const ensureReviewsForCycle = async ({ cycleId, reviewMonth, employeeIds }) => {
  if (!employeeIds.length) return;

  const employees = await prisma.employee.findMany({
    where: { id: { in: employeeIds } },
    select: { id: true, reportingManagerId: true },
  });

  for (const employee of employees) {
    await prisma.performanceReview.upsert({
      where: {
        employeeId_reviewMonth: {
          employeeId: employee.id,
          reviewMonth,
        },
      },
      update: {
        cycleId,
        managerId: employee.reportingManagerId || null,
      },
      create: {
        cycleId,
        employeeId: employee.id,
        managerId: employee.reportingManagerId || null,
        reviewMonth,
      },
    });
  }
};

const getReviewHistory = async (reviews) => {
  const result = new Map();
  for (const review of reviews) {
    const months = review.employee ? averageWindowForEmployee(review.employee).months : 3;
    const history = await prisma.performanceReview.findMany({
      where: {
        employeeId: review.employeeId,
        managerRating: { not: null },
      },
      orderBy: [{ reviewMonth: "desc" }, { id: "desc" }],
      take: months,
    });
    result.set(review.id, history);
  }
  return result;
};

const buildSummary = (reviews, actor) => {
  const source = isPeopleRole(actor.role) ? reviews : reviews.filter((review) => review.employeeId !== actor.id);
  const submitted = source.filter((review) => ["Submitted", "Shared", "Completed"].includes(review.status)).length;
  const completed = source.filter((review) => review.sharedWithEmployee || review.status === "Shared" || review.status === "Completed").length;
  const ratings = source.map((review) => Number(review.managerRating || 0)).filter((rating) => rating > 0);

  return {
    total: source.length,
    submitted,
    pending: Math.max(0, source.length - submitted),
    managerSubmitted: submitted,
    completed,
    averageRating: ratings.length ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(2)) : 0,
  };
};

const getParametersForReviews = async (reviews) => {
  const departments = [...new Set(reviews.map((review) => review.employee?.department).filter(Boolean))];
  const departmentIds = [...new Set(reviews.map((review) => review.employee?.departmentId).filter(Boolean))];
  const parameters = await prisma.performanceParameter.findMany({
    where: {
      isActive: true,
      OR: [
        { department: null, departmentId: null },
        { department: { in: departments.length ? departments : ["__none__"] } },
        { departmentId: { in: departmentIds.length ? departmentIds : [-1] } },
      ],
    },
    include: { departmentRef: { select: { name: true } } },
    orderBy: [{ department: "asc" }, { name: "asc" }],
  });
  return parameters.map(mapParameter);
};

const getApplicableParameters = async (employee) => prisma.performanceParameter.findMany({
  where: {
    isActive: true,
    OR: [
      { department: null, departmentId: null },
      { department: employee?.department || "__none__" },
      { departmentId: employee?.departmentId || -1 },
    ],
  },
  include: { departmentRef: { select: { name: true } } },
  orderBy: [{ department: "asc" }, { name: "asc" }],
});

const normalizeParameterRatings = (input) => {
  if (Array.isArray(input)) return input;
  if (input && typeof input === "object") {
    return Object.entries(input).map(([parameterId, rating]) => ({ parameterId, rating }));
  }
  return [];
};

const saveParameterRatings = async ({ review, parameterRatings, requireAll }) => {
  const applicableParameters = await getApplicableParameters(review.employee);
  const applicableIds = new Set(applicableParameters.map((parameter) => parameter.id));
  const inputRatings = normalizeParameterRatings(parameterRatings);
  const ratingByParameterId = new Map();

  inputRatings.forEach((item) => {
    const parameterId = Number(item.parameterId);
    if (!applicableIds.has(parameterId)) return;
    ratingByParameterId.set(parameterId, assertRating(item.rating, "Parameter rating"));
  });

  if (requireAll) {
    const missing = applicableParameters.filter((parameter) => !ratingByParameterId.has(parameter.id));
    if (missing.length) {
      const error = new Error(`Ratings are required for all active parameters: ${missing.map((item) => item.name).join(", ")}`);
      error.statusCode = 400;
      throw error;
    }
  }

  for (const [parameterId, rating] of ratingByParameterId.entries()) {
    if (rating === null) continue;
    await prisma.performanceParameterRating.upsert({
      where: {
        reviewId_parameterId: {
          reviewId: review.id,
          parameterId,
        },
      },
      update: { rating },
      create: {
        reviewId: review.id,
        parameterId,
        rating,
      },
    });
  }

  const savedRatings = await prisma.performanceParameterRating.findMany({
    where: {
      reviewId: review.id,
      parameterId: { in: applicableParameters.map((parameter) => parameter.id) },
    },
  });

  if (requireAll && savedRatings.length < applicableParameters.length) {
    const error = new Error("All active parameters must be rated before submitting");
    error.statusCode = 400;
    throw error;
  }

  return calculateScore(savedRatings.map((item) => item.rating));
};

const getPerformance = async ({ actor, cycleId, month }) => {
  const selectedCycle = cycleId
    ? await prisma.performanceReviewCycle.findUnique({
        where: { id: Number(cycleId) },
        include: { createdBy: { select: { name: true } } },
      })
    : null;

  const period = selectedCycle
    ? { cycle: selectedCycle, reviewMonth: getMonthPeriod(selectedCycle.periodStart.toISOString().slice(0, 7)).reviewMonth }
    : await getOrCreateMonthlyCycle(actor, month);

  if (!period.cycle) {
    const error = new Error("Performance review cycle not found");
    error.statusCode = 404;
    throw error;
  }

  const visibleEmployeeIds = await getVisibleEmployeeIds(actor);
  await ensureReviewsForCycle({ cycleId: period.cycle.id, reviewMonth: period.reviewMonth, employeeIds: visibleEmployeeIds });

  const [cycles, reviews] = await Promise.all([
    prisma.performanceReviewCycle.findMany({
      include: { createdBy: { select: { name: true } } },
      orderBy: [{ periodStart: "desc" }, { id: "desc" }],
    }),
    prisma.performanceReview.findMany({
      where: {
        reviewMonth: period.reviewMonth,
        employeeId: { in: visibleEmployeeIds.length ? visibleEmployeeIds : [-1] },
      },
      include: reviewInclude,
      orderBy: [{ employee: { name: "asc" } }, { id: "asc" }],
    }),
  ]);

  const history = await getReviewHistory(reviews);
  const mappedReviews = reviews.map((review) => mapReview(review, history.get(review.id) || []));
  const visibleReviews = mappedReviews.filter((review) => {
    if (isPeopleRole(actor.role)) return true;
    if (review.employeeId === actor.id) return review.sharedWithEmployee || ["Shared", "Completed"].includes(review.status);
    return review.employee?.reportingManagerId === actor.id;
  });

  return {
    activeCycle: mapCycle(period.cycle),
    cycles: cycles.map(mapCycle),
    summary: buildSummary(reviews, actor),
    reviews: visibleReviews.filter((review) => isPeopleRole(actor.role) || review.employeeId !== actor.id),
    me: mappedReviews.find((review) => review.employeeId === actor.id) || null,
    parameters: await getParametersForReviews(reviews),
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

const canManageReview = ({ actor, review }) => {
  if (isPeopleRole(actor.role)) return true;
  return review.employee?.reportingManagerId === actor.id;
};

const submitSelfAssessment = async ({ actor, reviewId, input }) => {
  const review = await getReviewForUpdate(reviewId);
  if (review.employeeId !== actor.id) {
    const error = new Error("You can only update your own performance note");
    error.statusCode = 403;
    throw error;
  }

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      selfAssessment: trimOptional(input.selfAssessment),
      selfSubmittedAt: new Date(),
    },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const submitManagerAssessment = async ({ actor, reviewId, input }) => {
  const review = await getReviewForUpdate(reviewId);
  if (!canManageReview({ actor, review })) {
    const error = new Error("You do not have permission to assess this employee");
    error.statusCode = 403;
    throw error;
  }

  const strengths = trimOptional(input.strengths);
  const improvementAreas = trimOptional(input.improvementAreas);
  const managerFeedback = trimOptional(input.managerFeedback);
  const actionItems = trimOptional(input.actionItems);
  const managerAssessment = trimOptional(input.managerAssessment) || strengths;
  if (!strengths || !improvementAreas || !managerFeedback || !actionItems) {
    const error = new Error("Strengths, areas for improvement, feedback, and action items are required");
    error.statusCode = 400;
    throw error;
  }

  const managerRating = await saveParameterRatings({
    review,
    parameterRatings: input.parameterRatings,
    requireAll: true,
  });

  const status = input.status && REVIEW_STATUSES.has(input.status) ? input.status : "Submitted";
  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      managerId: actor.id,
      managerRating,
      managerAssessment,
      managerFeedback,
      strengths,
      improvementAreas,
      actionItems,
      managerSubmittedAt: new Date(),
      status,
      completedAt: status === "Submitted" || status === "Shared" ? new Date() : null,
    },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const saveManagerDraft = async ({ actor, reviewId, input }) => {
  const review = await getReviewForUpdate(reviewId);
  if (!canManageReview({ actor, review })) {
    const error = new Error("You do not have permission to edit this draft");
    error.statusCode = 403;
    throw error;
  }

  const managerRating = await saveParameterRatings({
    review,
    parameterRatings: input.parameterRatings,
    requireAll: false,
  });

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      managerId: actor.id,
      managerRating,
      managerAssessment: trimOptional(input.managerAssessment),
      managerFeedback: trimOptional(input.managerFeedback),
      strengths: trimOptional(input.strengths),
      improvementAreas: trimOptional(input.improvementAreas),
      actionItems: trimOptional(input.actionItems),
      status: "Draft",
    },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const shareReview = async ({ actor, reviewId }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can share performance feedback");
    error.statusCode = 403;
    throw error;
  }

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      sharedWithEmployee: true,
      status: "Shared",
      completedAt: new Date(),
    },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const sendReminder = async ({ actor, reviewId }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can send performance reminders");
    error.statusCode = 403;
    throw error;
  }

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: { reminderSentAt: new Date() },
    include: reviewInclude,
  });

  return mapReview(updated);
};

const listParameters = async (actor) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage performance parameters");
    error.statusCode = 403;
    throw error;
  }

  const parameters = await prisma.performanceParameter.findMany({
    include: { departmentRef: { select: { name: true } } },
    orderBy: [{ isActive: "desc" }, { department: "asc" }, { name: "asc" }],
  });

  return parameters.map(mapParameter);
};

const saveParameter = async ({ actor, input, parameterId }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage performance parameters");
    error.statusCode = 403;
    throw error;
  }
  if (!input?.name) {
    const error = new Error("Parameter name is required");
    error.statusCode = 400;
    throw error;
  }

  const departmentId = input.departmentId ? Number(input.departmentId) : null;
  const data = {
    name: String(input.name).trim(),
    description: trimOptional(input.description),
    department: trimOptional(input.department),
    departmentId: Number.isInteger(departmentId) ? departmentId : null,
    weight: input.weight === undefined || input.weight === "" ? 1 : Number(input.weight),
    isActive: input.isActive === undefined ? true : Boolean(input.isActive),
    createdById: actor.id,
  };

  const parameter = parameterId
    ? await prisma.performanceParameter.update({
        where: { id: parameterId },
        data,
        include: { departmentRef: { select: { name: true } } },
      })
    : await prisma.performanceParameter.create({
        data,
        include: { departmentRef: { select: { name: true } } },
      });

  return mapParameter(parameter);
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
  listParameters,
  saveManagerDraft,
  saveParameter,
  sendReminder,
  shareReview,
  submitManagerAssessment,
  submitSelfAssessment,
  updateCycle,
};
