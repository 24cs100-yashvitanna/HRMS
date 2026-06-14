const prisma = require("../database/prisma");
const notificationService = require("./performanceNotificationService");

const PEOPLE_ROLES = new Set(["admin", "hr"]);
const EDITABLE_STATUSES = new Set(["Pending", "Draft", "Overdue"]);
const FINAL_STATUSES = new Set(["Submitted", "Shared", "Acknowledged"]);

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const trimOptional = (value) => {
  if (value === undefined || value === null) return null;
  return String(value).trim() || null;
};

const assertRating = (value, label = "Rating") => {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    fail(`${label} must be a number between 0 and 5`);
  }
  return Number(rating.toFixed(2));
};

const calculateWeightedScore = (ratings) => {
  const applicable = ratings
    .map((item) => ({ rating: Number(item.rating), weight: Number(item.weight || 1) }))
    .filter((item) => Number.isFinite(item.rating) && item.rating > 0 && Number.isFinite(item.weight) && item.weight > 0);
  if (!applicable.length) return 0;
  const weight = applicable.reduce((sum, item) => sum + item.weight, 0);
  return Number((applicable.reduce((sum, item) => sum + item.rating * item.weight, 0) / weight).toFixed(2));
};

const getMonthPeriod = (monthValue, now = new Date()) => {
  const fallback = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const reviewMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(monthValue || "")) ? String(monthValue) : fallback;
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

const monthsBetween = (fromDate, toDate) => {
  if (!fromDate) return 0;
  const start = new Date(fromDate);
  const end = new Date(toDate);
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  if (end.getUTCDate() < start.getUTCDate()) months -= 1;
  return Math.max(0, months);
};

const averageWindow = (joiningDate, selectedPeriodEnd) => {
  const experienceMonths = monthsBetween(joiningDate, selectedPeriodEnd);
  return {
    experienceMonths,
    label: experienceMonths > 24 ? "Quarterly average" : "Half-yearly average",
    months: experienceMonths > 24 ? 3 : 6,
  };
};

const employeeSnapshot = (employee) => ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
  department: employee.department || employee.orgDepartment?.name || null,
  departmentId: employee.departmentId,
  designation: employee.designation || employee.jobDesignation?.name || null,
  designationId: employee.designationId,
  joiningDate: employee.joiningDate?.toISOString?.() || null,
});

const managerSnapshot = (manager) => manager ? ({
  id: manager.id,
  name: manager.name,
  email: manager.email,
}) : null;

const mapParameter = (parameter) => ({
  id: parameter.id,
  name: parameter.name,
  description: parameter.description || "",
  department: parameter.department || parameter.departmentRef?.name || "All departments",
  departmentId: parameter.departmentId,
  weight: Number(parameter.weight || 1),
  isActive: parameter.isActive,
});

const reviewInclude = {
  employee: {
    include: {
      orgDepartment: { select: { name: true } },
      jobDesignation: { select: { name: true } },
      reportingManager: { select: { id: true, name: true, email: true } },
    },
  },
  manager: { select: { id: true, name: true, email: true } },
  parameterRatings: {
    include: { parameter: { include: { departmentRef: { select: { name: true } } } } },
    orderBy: { id: "asc" },
  },
};

const effectiveEmployee = (review) => review.employeeSnapshot || (review.employee ? employeeSnapshot(review.employee) : null);
const effectiveManager = (review) => review.managerSnapshot || managerSnapshot(review.manager);

const mapReview = (review, history = [], actor = null, selectedPeriodEnd = new Date()) => {
  const employee = effectiveEmployee(review);
  const manager = effectiveManager(review);
  const window = averageWindow(employee?.joiningDate, selectedPeriodEnd);
  const ratings = history.map((item) => Number(item.managerRating)).filter((rating) => rating > 0);
  return {
    id: review.id,
    reviewMonth: review.reviewMonth,
    employeeId: review.employeeId || employee?.id || null,
    employee,
    managerId: review.managerId || manager?.id || null,
    managerName: manager?.name || null,
    canEvaluate: Boolean(actor && review.employee?.reportingManagerId === actor.id && EDITABLE_STATUSES.has(review.status)),
    status: review.status,
    managerRating: review.managerRating == null ? null : Number(review.managerRating),
    monthlyScore: review.managerRating == null ? null : Number(review.managerRating),
    managerFeedback: review.managerFeedback || "",
    strengths: review.strengths || "",
    improvementAreas: review.improvementAreas || "",
    actionItems: review.actionItems || "",
    sharedWithEmployee: review.sharedWithEmployee,
    dueAt: review.dueAt?.toISOString?.() || null,
    reminderSentAt: review.reminderSentAt?.toISOString?.() || null,
    managerSubmittedAt: review.managerSubmittedAt?.toISOString?.() || null,
    completedAt: review.completedAt?.toISOString?.() || null,
    acknowledgedAt: review.acknowledgedAt?.toISOString?.() || null,
    reopenedAt: review.reopenedAt?.toISOString?.() || null,
    updatedAt: review.updatedAt.toISOString(),
    parameterRatings: (review.parameterRatings || []).map((item) => ({
      id: item.id,
      parameterId: item.parameterId,
      parameterName: item.parameterNameSnapshot || item.parameter?.name || "",
      description: item.parameter?.description || "",
      department: item.parameter?.department || item.parameter?.departmentRef?.name || "All departments",
      weight: Number(item.parameterWeightSnapshot || item.parameter?.weight || 1),
      rating: Number(item.rating),
    })),
    averageWindow: window,
    rollingAverage: ratings.length
      ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(2))
      : 0,
    history: history.map((item) => ({
      id: item.id,
      reviewMonth: item.reviewMonth,
      rating: item.managerRating == null ? null : Number(item.managerRating),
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

const getApplicableParameters = (client, employee) => client.performanceParameter.findMany({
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

const normalizeParameterRatings = (input) => Array.isArray(input)
  ? input
  : Object.entries(input || {}).map(([parameterId, rating]) => ({ parameterId, rating }));

const saveRatings = async (client, review, input, requireAll) => {
  const parameters = await getApplicableParameters(client, review.employee);
  const byId = new Map(parameters.map((item) => [item.id, item]));
  const supplied = new Map();
  normalizeParameterRatings(input).forEach((item) => {
    const parameterId = Number(item.parameterId);
    if (byId.has(parameterId)) supplied.set(parameterId, assertRating(item.rating, "Parameter rating"));
  });
  if (requireAll && parameters.some((item) => !supplied.has(item.id))) {
    fail(`Ratings are required for all active parameters: ${parameters.filter((item) => !supplied.has(item.id)).map((item) => item.name).join(", ")}`);
  }
  for (const [parameterId, rating] of supplied) {
    const parameter = byId.get(parameterId);
    await client.performanceParameterRating.upsert({
      where: { reviewId_parameterId: { reviewId: review.id, parameterId } },
      update: {
        rating,
        parameterNameSnapshot: parameter.name,
        parameterWeightSnapshot: parameter.weight,
      },
      create: {
        reviewId: review.id,
        parameterId,
        rating,
        parameterNameSnapshot: parameter.name,
        parameterWeightSnapshot: parameter.weight,
      },
    });
  }
  const saved = await client.performanceParameterRating.findMany({ where: { reviewId: review.id } });
  if (requireAll && parameters.some((parameter) => !saved.some((item) => item.parameterId === parameter.id))) {
    fail("All active parameters must be rated before submitting");
  }
  return {
    score: calculateWeightedScore(saved.map((item) => ({
      rating: item.rating,
      weight: item.parameterWeightSnapshot || byId.get(item.parameterId)?.weight || 1,
    }))),
    snapshots: parameters.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      department: item.department || item.departmentRef?.name || null,
      departmentId: item.departmentId,
      weight: Number(item.weight || 1),
    })),
  };
};

const getReview = (reviewId) => prisma.performanceReview.findUnique({ where: { id: reviewId }, include: reviewInclude });

const assertReview = async (reviewId) => {
  const review = await getReview(reviewId);
  if (!review) fail("Performance review not found", 404);
  return review;
};

const assertManagerCanEdit = (actor, review) => {
  if (review.employee?.reportingManagerId !== actor.id) fail("Only the employee's current reporting manager can edit this review", 403);
  if (!EDITABLE_STATUSES.has(review.status)) fail(`A ${review.status} review cannot be edited. HR or Admin must reopen it first`, 409);
};

const getHistory = async (review, periodEnd) => {
  const employee = effectiveEmployee(review);
  const months = averageWindow(employee?.joiningDate, periodEnd).months;
  return prisma.performanceReview.findMany({
    where: {
      employeeId: review.employeeId,
      reviewMonth: { lte: review.reviewMonth },
      status: { in: [...FINAL_STATUSES] },
      managerRating: { not: null },
    },
    orderBy: [{ reviewMonth: "desc" }, { id: "desc" }],
    take: months,
  });
};

const getVisibleWhere = (actor, reviewMonth) => {
  if (isPeopleRole(actor.role)) return { reviewMonth };
  return {
    reviewMonth,
    OR: [
      { managerId: actor.id },
      { employee: { reportingManagerId: actor.id } },
      { employeeId: actor.id, status: { in: ["Shared", "Acknowledged"] } },
      { employeeSnapshot: { path: ["id"], equals: actor.id } },
    ],
  };
};

const getPerformance = async ({ actor, month }) => {
  const period = getMonthPeriod(month);
  const cycle = await prisma.performanceReviewCycle.findFirst({
    where: { periodStart: period.periodStart, periodEnd: period.periodEnd },
    include: { createdBy: { select: { name: true } } },
  });
  if (!cycle) {
    return {
      activeMonth: { ...period, periodStart: period.periodStart.toISOString(), periodEnd: period.periodEnd.toISOString(), status: "Not provisioned" },
      summary: { total: 0, submitted: 0, pending: 0, managerSubmitted: 0, completed: 0, averageRating: 0 },
      reviews: [],
      me: null,
      parameters: [],
    };
  }
  const reviews = await prisma.performanceReview.findMany({
    where: getVisibleWhere(actor, period.reviewMonth),
    include: reviewInclude,
    orderBy: [{ employee: { name: "asc" } }, { id: "asc" }],
  });
  const mapped = [];
  for (const review of reviews) {
    const employeeId = review.employeeId || effectiveEmployee(review)?.id;
    if (!isPeopleRole(actor.role) && employeeId === actor.id && !["Shared", "Acknowledged"].includes(review.status)) continue;
    mapped.push(mapReview(review, await getHistory(review, period.periodEnd), actor, period.periodEnd));
  }
  const teamReviews = isPeopleRole(actor.role) ? mapped : mapped.filter((item) => item.employeeId !== actor.id);
  const final = teamReviews.filter((item) => FINAL_STATUSES.has(item.status));
  const scores = final.map((item) => item.managerRating).filter((item) => item > 0);
  const parameters = await prisma.performanceParameter.findMany({
    where: { isActive: true },
    include: { departmentRef: { select: { name: true } } },
    orderBy: [{ department: "asc" }, { name: "asc" }],
  });
  return {
    activeMonth: {
      reviewMonth: period.reviewMonth,
      name: cycle.name,
      periodStart: cycle.periodStart.toISOString(),
      periodEnd: cycle.periodEnd.toISOString(),
      status: cycle.status,
    },
    summary: {
      total: teamReviews.length,
      submitted: final.length,
      pending: teamReviews.filter((item) => EDITABLE_STATUSES.has(item.status)).length,
      managerSubmitted: final.length,
      completed: teamReviews.filter((item) => ["Shared", "Acknowledged"].includes(item.status)).length,
      averageRating: scores.length ? Number((scores.reduce((sum, item) => sum + item, 0) / scores.length).toFixed(2)) : 0,
    },
    reviews: teamReviews,
    me: mapped.find((item) => item.employeeId === actor.id) || null,
    parameters: parameters.map(mapParameter),
  };
};

const saveManagerDraft = async ({ actor, reviewId, input }) => {
  const review = await assertReview(reviewId);
  assertManagerCanEdit(actor, review);
  await prisma.$transaction(async (tx) => {
    const ratings = await saveRatings(tx, review, input.parameterRatings, false);
    await tx.performanceReview.update({
      where: { id: reviewId },
      data: {
        managerId: actor.id,
        managerRating: ratings.score,
        managerFeedback: trimOptional(input.managerFeedback),
        strengths: trimOptional(input.strengths),
        improvementAreas: trimOptional(input.improvementAreas),
        actionItems: trimOptional(input.actionItems),
        status: "Draft",
      },
    });
  });
  return mapReview(await getReview(reviewId), [], actor);
};

const submitManagerAssessment = async ({ actor, reviewId, input }) => {
  const review = await assertReview(reviewId);
  assertManagerCanEdit(actor, review);
  const strengths = trimOptional(input.strengths);
  const improvementAreas = trimOptional(input.improvementAreas);
  const managerFeedback = trimOptional(input.managerFeedback);
  const actionItems = trimOptional(input.actionItems);
  if (!strengths || !improvementAreas || !managerFeedback) {
    fail("Strengths, improvement areas, and remarks are required");
  }
  const submittedAt = new Date();
  await prisma.$transaction(async (tx) => {
    const ratings = await saveRatings(tx, review, input.parameterRatings, true);
    await tx.performanceReview.update({
      where: { id: reviewId },
      data: {
        managerId: actor.id,
        managerRating: ratings.score,
        managerFeedback,
        strengths,
        improvementAreas,
        actionItems,
        managerSubmittedAt: submittedAt,
        completedAt: submittedAt,
        status: "Submitted",
        employeeSnapshot: employeeSnapshot(review.employee),
        managerSnapshot: managerSnapshot(actor),
        parameterSnapshots: ratings.snapshots,
        sharedWithEmployee: false,
        acknowledgedAt: null,
      },
    });
  });
  const updated = await getReview(reviewId);
  await notificationService.notifyPeopleTeam({
    reviewId,
    cycleId: updated.cycleId,
    type: "PERFORMANCE_SUBMITTED",
    eventKey: `performance:${reviewId}:submitted:${submittedAt.toISOString()}`,
    title: "Performance review submitted",
    message: `${actor.name} submitted ${effectiveEmployee(updated)?.name || "an employee"}'s ${updated.reviewMonth} performance review.`,
    payload: { reviewId, reviewMonth: updated.reviewMonth },
  });
  return mapReview(updated, [], actor);
};

const shareReview = async ({ actor, reviewId }) => {
  if (!isPeopleRole(actor.role)) fail("Only Admin and HR can share performance feedback", 403);
  const review = await assertReview(reviewId);
  if (review.status !== "Submitted") fail("Only submitted reviews can be shared", 409);
  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: { sharedWithEmployee: true, status: "Shared", completedAt: new Date() },
    include: reviewInclude,
  });
  if (updated.employee) {
    await notificationService.createNotification({
      recipient: updated.employee,
      reviewId,
      cycleId: updated.cycleId,
      type: "PERFORMANCE_SHARED",
      eventKey: `performance:${reviewId}:shared`,
      title: "Performance feedback available",
      message: `Your ${updated.reviewMonth} performance feedback is now available.`,
      payload: { reviewId, reviewMonth: updated.reviewMonth },
    });
  }
  return mapReview(updated, [], actor);
};

const acknowledgeReview = async ({ actor, reviewId }) => {
  const review = await assertReview(reviewId);
  const snapshotId = Number(effectiveEmployee(review)?.id);
  if (review.employeeId !== actor.id && snapshotId !== actor.id) fail("Only the reviewed employee can acknowledge this review", 403);
  if (review.status !== "Shared") fail("Only shared reviews can be acknowledged", 409);
  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: { status: "Acknowledged", acknowledgedAt: new Date() },
    include: reviewInclude,
  });
  return mapReview(updated, [], actor);
};

const reopenReview = async ({ actor, reviewId }) => {
  if (!isPeopleRole(actor.role)) fail("Only Admin and HR can reopen performance reviews", 403);
  const review = await assertReview(reviewId);
  if (!["Submitted", "Shared"].includes(review.status)) fail("Only submitted or shared reviews can be reopened", 409);
  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      status: "Draft",
      reopenedAt: new Date(),
      reopenedById: actor.id,
      sharedWithEmployee: false,
      acknowledgedAt: null,
      completedAt: null,
    },
    include: reviewInclude,
  });
  return mapReview(updated, [], actor);
};

const sendReminder = async ({ actor, reviewId }) => {
  if (!isPeopleRole(actor.role)) fail("Only Admin and HR can send performance reminders", 403);
  const review = await assertReview(reviewId);
  if (!EDITABLE_STATUSES.has(review.status)) fail("Reminders can only be sent for pending reviews", 409);
  const recipient = review.employee?.reportingManager || review.manager;
  if (!recipient) fail("This employee does not have a reporting manager", 409);
  const sentAt = new Date();
  await notificationService.createNotification({
    recipient,
    reviewId,
    cycleId: review.cycleId,
    type: "PERFORMANCE_MANUAL_REMINDER",
    eventKey: `performance:${reviewId}:manual:${sentAt.toISOString()}`,
    title: "Performance review reminder",
    message: `Please complete ${effectiveEmployee(review)?.name || "your employee"}'s ${review.reviewMonth} performance review.`,
    payload: { reviewId, reviewMonth: review.reviewMonth },
  });
  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: { reminderSentAt: sentAt },
    include: reviewInclude,
  });
  return mapReview(updated, [], actor);
};

const listParameters = async (actor) => {
  if (!isPeopleRole(actor.role)) fail("Only Admin and HR can manage performance parameters", 403);
  return (await prisma.performanceParameter.findMany({
    include: { departmentRef: { select: { name: true } } },
    orderBy: [{ isActive: "desc" }, { department: "asc" }, { name: "asc" }],
  })).map(mapParameter);
};

const saveParameter = async ({ actor, input, parameterId }) => {
  if (!isPeopleRole(actor.role)) fail("Only Admin and HR can manage performance parameters", 403);
  if (!trimOptional(input?.name)) fail("Parameter name is required");
  const weight = input.weight === undefined || input.weight === "" ? 1 : Number(input.weight);
  if (!Number.isFinite(weight) || weight <= 0) fail("Parameter weight must be greater than zero");
  const departmentId = input.departmentId ? Number(input.departmentId) : null;
  const data = {
    name: String(input.name).trim(),
    description: trimOptional(input.description),
    department: trimOptional(input.department),
    departmentId: Number.isInteger(departmentId) ? departmentId : null,
    weight,
    isActive: input.isActive === undefined ? true : Boolean(input.isActive),
    createdById: actor.id,
  };
  const saved = parameterId
    ? await prisma.performanceParameter.update({ where: { id: parameterId }, data, include: { departmentRef: { select: { name: true } } } })
    : await prisma.performanceParameter.create({ data, include: { departmentRef: { select: { name: true } } } });
  return mapParameter(saved);
};

const provisionMonthlyCycle = async (now = new Date()) => {
  const period = getMonthPeriod(null, now);
  const creator = await prisma.employee.findFirst({
    where: { role: { in: ["admin", "hr"] } },
    orderBy: { id: "asc" },
  });
  if (!creator) return null;
  let cycle = await prisma.performanceReviewCycle.findFirst({
    where: { periodStart: period.periodStart, periodEnd: period.periodEnd },
  });
  if (!cycle) {
    cycle = await prisma.performanceReviewCycle.create({
      data: {
        name: period.name,
        periodStart: period.periodStart,
        periodEnd: period.periodEnd,
        status: "Active",
        createdById: creator.id,
      },
    });
  }
  const employees = await prisma.employee.findMany({
    where: { OR: [{ status: null }, { status: { not: "Inactive" } }] },
    include: {
      orgDepartment: { select: { name: true } },
      jobDesignation: { select: { name: true } },
      reportingManager: { select: { id: true, name: true, email: true } },
    },
  });
  for (const employee of employees) {
    const existing = await prisma.performanceReview.findFirst({
      where: { employeeId: employee.id, reviewMonth: period.reviewMonth },
    });
    if (!existing) {
      await prisma.performanceReview.create({
        data: {
          cycleId: cycle.id,
          employeeId: employee.id,
          managerId: employee.reportingManagerId,
          reviewMonth: period.reviewMonth,
          dueAt: period.periodEnd,
          status: "Pending",
          employeeSnapshot: employeeSnapshot(employee),
          managerSnapshot: managerSnapshot(employee.reportingManager),
        },
      });
    } else if (EDITABLE_STATUSES.has(existing.status)) {
      await prisma.performanceReview.update({
        where: { id: existing.id },
        data: { managerId: employee.reportingManagerId, dueAt: existing.dueAt || period.periodEnd },
      });
    }
  }
  return cycle;
};

const processPerformanceLifecycle = async (now = new Date()) => {
  const cycle = await provisionMonthlyCycle(now);
  if (!cycle) return { provisioned: false, reminders: 0, overdue: 0 };
  const period = getMonthPeriod(null, now);
  const overdueResult = await prisma.performanceReview.updateMany({
    where: { cycleId: cycle.id, status: { in: ["Pending", "Draft"] }, dueAt: { lt: now } },
    data: { status: "Overdue" },
  });
  let reminders = 0;
  const reminderDay = now.getUTCDate() >= 28 ? 28 : now.getUTCDate() >= 25 ? 25 : null;
  if (reminderDay) {
    const pending = await prisma.performanceReview.findMany({
      where: { cycleId: cycle.id, status: { in: [...EDITABLE_STATUSES] } },
      include: reviewInclude,
    });
    for (const review of pending) {
      const recipient = review.employee?.reportingManager || review.manager;
      if (!recipient) continue;
      await notificationService.createNotification({
        recipient,
        reviewId: review.id,
        cycleId: cycle.id,
        type: `PERFORMANCE_DAY_${reminderDay}_REMINDER`,
        eventKey: `performance:${review.id}:day${reminderDay}:${period.reviewMonth}`,
        title: reminderDay === 28 ? "Final performance review reminder" : "Performance review reminder",
        message: `Please complete ${effectiveEmployee(review)?.name || "your employee"}'s ${period.reviewMonth} review before month end.`,
        payload: { reviewId: review.id, reviewMonth: period.reviewMonth },
      });
      reminders += 1;
    }
  }
  const total = await prisma.performanceReview.count({ where: { cycleId: cycle.id } });
  const unfinished = await prisma.performanceReview.count({
    where: { cycleId: cycle.id, status: { notIn: [...FINAL_STATUSES] } },
  });
  if (total > 0 && unfinished === 0 && cycle.status !== "Completed") {
    await prisma.performanceReviewCycle.update({ where: { id: cycle.id }, data: { status: "Completed" } });
    await notificationService.notifyPeopleTeam({
      cycleId: cycle.id,
      type: "PERFORMANCE_CYCLE_COMPLETED",
      eventKey: `performance:cycle:${cycle.id}:completed`,
      title: "Performance cycle completed",
      message: `${cycle.name} has been completed.`,
      payload: { cycleId: cycle.id, reviewMonth: period.reviewMonth },
    });
  }
  return { provisioned: true, reminders, overdue: overdueResult.count };
};

const getPerformanceSummary = async (actor) => {
  const performance = await getPerformance({ actor });
  return { activeMonth: performance.activeMonth, summary: performance.summary, me: performance.me, reviews: performance.reviews.slice(0, 5) };
};

module.exports = {
  acknowledgeReview,
  averageWindow,
  calculateWeightedScore,
  getMonthPeriod,
  getPerformance,
  getPerformanceSummary,
  listParameters,
  processPerformanceLifecycle,
  provisionMonthlyCycle,
  reopenReview,
  saveManagerDraft,
  saveParameter,
  sendReminder,
  shareReview,
  submitManagerAssessment,
};
