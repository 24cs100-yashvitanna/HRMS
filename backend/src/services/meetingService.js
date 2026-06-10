const prisma = require("../database/prisma");

const TERMINAL_STATUSES = new Set(["Completed", "Cancelled"]);
const PEOPLE_ROLES = new Set(["admin", "hr"]);
const STARTING_SOON_MINUTES = 15;

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());

const employeeSummary = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  department: true,
  designation: true,
  departmentId: true,
  reportingManagerId: true,
};

const meetingInclude = {
  organizer: { select: employeeSummary },
  participants: {
    include: {
      employee: {
        select: {
          ...employeeSummary,
          reportingManager: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { employee: { name: "asc" } },
  },
  auditLogs: {
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  },
};

const meetingSnapshot = (meeting) => ({
  title: meeting.title,
  description: meeting.description,
  meetingType: meeting.meetingType,
  startAt: meeting.startAt.toISOString(),
  endAt: meeting.endAt.toISOString(),
  meetingLink: meeting.meetingLink,
  status: meeting.status,
  participantIds: meeting.participants?.map((participant) => participant.employeeId).sort((a, b) => a - b) || [],
});

const mapMeeting = (meeting, actor) => ({
  id: meeting.id,
  title: meeting.title,
  description: meeting.description,
  meetingType: meeting.meetingType,
  startAt: meeting.startAt.toISOString(),
  endAt: meeting.endAt.toISOString(),
  meetingLink: meeting.meetingLink,
  organizerId: meeting.organizerId,
  organizer: meeting.organizer,
  participants: (meeting.participants || []).map((participant) => ({
    id: participant.employee.id,
    name: participant.employee.name,
    email: participant.employee.email,
    avatar: participant.employee.avatar,
    department: participant.employee.department,
    designation: participant.employee.designation,
    reportingManagerId: participant.employee.reportingManagerId,
    source: participant.source,
  })),
  participantCount: meeting.participants?.length || 0,
  status: meeting.status,
  selectionSummary: meeting.selectionSummary || [],
  cancelledAt: meeting.cancelledAt?.toISOString?.() || null,
  completedAt: meeting.completedAt?.toISOString?.() || null,
  createdAt: meeting.createdAt.toISOString(),
  updatedAt: meeting.updatedAt.toISOString(),
  canEdit: Number(meeting.organizerId) === Number(actor.id) && !TERMINAL_STATUSES.has(meeting.status),
  canCancel: Number(meeting.organizerId) === Number(actor.id) && !TERMINAL_STATUSES.has(meeting.status),
  auditLogs: (meeting.auditLogs || []).map((entry) => ({
    id: entry.id,
    action: entry.action,
    changes: entry.changes,
    actorId: entry.actorId,
    actorName: entry.actor?.name || "System",
    createdAt: entry.createdAt.toISOString(),
  })),
});

const visibleMeetingWhere = (actor) => {
  if (isPeopleRole(actor.role)) return {};

  return {
    OR: [
      { organizerId: actor.id },
      { participants: { some: { employeeId: actor.id } } },
      { organizer: { reportingManagerId: actor.id } },
      { participants: { some: { employee: { reportingManagerId: actor.id } } } },
    ],
  };
};

const getTeamMemberIds = (employees, managerId, visited = new Set()) => {
  if (visited.has(managerId)) return [];
  visited.add(managerId);
  const direct = employees.filter((employee) => employee.reportingManagerId === managerId);
  return [
    ...direct.map((employee) => employee.id),
    ...direct.flatMap((employee) => getTeamMemberIds(employees, employee.id, visited)),
  ];
};

const resolveParticipants = async (client, selectors, organizerId) => {
  const employees = await client.employee.findMany({
    where: {
      OR: [{ status: null }, { status: { not: "Inactive" } }],
    },
    select: {
      ...employeeSummary,
      reportingManager: { select: { id: true, name: true } },
    },
    orderBy: { name: "asc" },
  });
  const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
  const participantSources = new Map();
  const summary = [];

  const addParticipant = (employeeId, source) => {
    if (employeeId === organizerId || !employeeById.has(employeeId)) return;
    const existing = participantSources.get(employeeId);
    participantSources.set(employeeId, existing && existing !== source ? "multiple" : existing || source);
  };

  const participantIds = selectors.participantIds || [];
  const selectedDepartmentIds = selectors.departmentIds || [];
  const teamIds = selectors.teamIds || [];

  participantIds.forEach((id) => addParticipant(id, "employee"));
  selectedDepartmentIds.forEach((departmentId) => {
    const selected = employees.filter((employee) => employee.departmentId === departmentId);
    selected.forEach((employee) => addParticipant(employee.id, "department"));
    if (selected.length) {
      summary.push({
        type: "department",
        id: departmentId,
        label: selected[0].department || "Department",
        count: selected.filter((employee) => employee.id !== organizerId).length,
      });
    }
  });
  teamIds.forEach((managerId) => {
    const selectedIds = getTeamMemberIds(employees, managerId);
    selectedIds.forEach((employeeId) => addParticipant(employeeId, "team"));
    const manager = employeeById.get(managerId);
    if (manager && selectedIds.length) {
      summary.push({
        type: "team",
        id: managerId,
        label: `${manager.name}'s team`,
        count: selectedIds.filter((employeeId) => employeeId !== organizerId).length,
      });
    }
  });
  participantIds.forEach((employeeId) => {
    const employee = employeeById.get(employeeId);
    if (employee && employeeId !== organizerId) {
      summary.push({ type: "employee", id: employeeId, label: employee.name, count: 1 });
    }
  });

  const invalidEmployeeIds = participantIds.filter((id) => !employeeById.has(id));
  const availableDepartmentIds = new Set(employees.map((employee) => employee.departmentId).filter(Boolean));
  const invalidDepartmentIds = selectedDepartmentIds.filter((id) => !availableDepartmentIds.has(id));
  const invalidTeamIds = teamIds.filter((id) => !employeeById.has(id) || getTeamMemberIds(employees, id).length === 0);
  if (invalidEmployeeIds.length || invalidDepartmentIds.length || invalidTeamIds.length) {
    const error = new Error("One or more selected employees, departments, or teams are invalid");
    error.statusCode = 400;
    throw error;
  }

  const participants = Array.from(participantSources.entries()).map(([employeeId, source]) => ({
    employeeId,
    source,
    employee: employeeById.get(employeeId),
  }));
  if (!participants.length) {
    const error = new Error("At least one participant other than the organizer is required");
    error.statusCode = 400;
    throw error;
  }

  return { participants, summary };
};

const notificationText = (type, meeting) => {
  const titles = {
    "Meeting Created": "New meeting scheduled",
    "Meeting Updated": "Meeting updated",
    "Meeting Cancelled": "Meeting cancelled",
    "Meeting Starting Soon": "Meeting starting soon",
    "Meeting Completed": "Meeting completed",
  };
  return {
    title: titles[type] || type,
    message: `${meeting.organizer.name}: ${meeting.title}`,
  };
};

const notifyMeetingEvent = async (
  client,
  meeting,
  type,
  eventKey,
  { additionalRecipients = [] } = {}
) => {
  const participantRecipients = new Map();
  const managerRecipients = new Map();

  (meeting.participants || []).forEach((participant) => {
    participantRecipients.set(participant.employeeId, participant.employee);
    const manager = participant.employee.reportingManager;
    if (manager && manager.id !== meeting.organizerId) managerRecipients.set(manager.id, manager);
  });
  additionalRecipients.forEach((recipient) => {
    if (recipient.informational) managerRecipients.set(recipient.id, recipient);
    else participantRecipients.set(recipient.id, recipient);
  });
  participantRecipients.forEach((employee, id) => managerRecipients.delete(id));
  participantRecipients.delete(meeting.organizerId);
  managerRecipients.delete(meeting.organizerId);

  const { title, message } = notificationText(type, meeting);
  const payload = {
    organizerName: meeting.organizer.name,
    meetingTitle: meeting.title,
    description: meeting.description,
    startAt: meeting.startAt.toISOString(),
    endAt: meeting.endAt.toISOString(),
    meetingLink: meeting.meetingLink,
    participants: (meeting.participants || []).map((participant) => participant.employee.name),
  };
  const rows = [
    ...Array.from(participantRecipients.keys()).map((recipientId) => ({
      meetingId: meeting.id,
      recipientId,
      type,
      eventKey,
      informational: false,
      title,
      message,
      payload,
    })),
    ...Array.from(managerRecipients.keys()).map((recipientId) => ({
      meetingId: meeting.id,
      recipientId,
      type,
      eventKey,
      informational: true,
      title: `${title} (team information)`,
      message,
      payload,
    })),
  ];

  if (rows.length) {
    await client.meetingNotification.createMany({ data: rows, skipDuplicates: true });
  }
};

const fetchMeeting = (client, id) => client.meeting.findUnique({
  where: { id },
  include: meetingInclude,
});

const processMeetingLifecycle = async (now = new Date()) => {
  const soonLimit = new Date(now.getTime() + STARTING_SOON_MINUTES * 60 * 1000);
  const candidates = await prisma.meeting.findMany({
    where: {
      status: { in: ["Scheduled", "Ongoing"] },
      OR: [
        { endAt: { lte: now } },
        { startAt: { lte: now } },
        { startAt: { gt: now, lte: soonLimit } },
      ],
    },
    select: { id: true, status: true, startAt: true, endAt: true },
  });

  for (const candidate of candidates) {
    await prisma.$transaction(async (transaction) => {
      if (candidate.endAt <= now) {
        const transition = await transaction.meeting.updateMany({
          where: { id: candidate.id, status: { in: ["Scheduled", "Ongoing"] } },
          data: { status: "Completed", completedAt: now },
        });
        if (!transition.count) return;
        const updated = await fetchMeeting(transaction, candidate.id);
        await transaction.meetingAuditLog.create({
          data: { meetingId: candidate.id, action: "AUTO_COMPLETED", changes: { status: "Completed" } },
        });
        await notifyMeetingEvent(transaction, updated, "Meeting Completed", "completed");
        return;
      }

      if (candidate.startAt <= now && candidate.status === "Scheduled") {
        const transition = await transaction.meeting.updateMany({
          where: { id: candidate.id, status: "Scheduled" },
          data: { status: "Ongoing" },
        });
        if (!transition.count) return;
        await transaction.meetingAuditLog.create({
          data: { meetingId: candidate.id, action: "AUTO_ONGOING", changes: { status: "Ongoing" } },
        });
        return;
      }

      if (candidate.startAt > now && candidate.startAt <= soonLimit) {
        const meeting = await fetchMeeting(transaction, candidate.id);
        await notifyMeetingEvent(transaction, meeting, "Meeting Starting Soon", "starting-soon");
      }
    });
  }
};

const getMeetingOptions = async ({ actor }) => {
  const employees = await prisma.employee.findMany({
    where: { OR: [{ status: null }, { status: { not: "Inactive" } }] },
    select: employeeSummary,
    orderBy: { name: "asc" },
  });
  const departments = await prisma.department.findMany({
    select: { id: true, name: true, _count: { select: { employees: true } } },
    orderBy: { name: "asc" },
  });
  const teams = employees
    .map((manager) => {
      const memberIds = getTeamMemberIds(employees, manager.id)
        .filter((employeeId) => employeeId !== actor.id);
      return memberIds.length
        ? { id: manager.id, name: `${manager.name}'s team`, managerName: manager.name, memberIds, count: memberIds.length }
        : null;
    })
    .filter(Boolean);

  return {
    employees: employees.filter((employee) => employee.id !== actor.id).map((employee) => ({
      id: employee.id,
      name: employee.name,
      email: employee.email,
      department: employee.department,
      departmentId: employee.departmentId,
      designation: employee.designation,
    })),
    departments: departments.map((department) => ({
      id: department.id,
      name: department.name,
      count: employees.filter(
        (employee) => employee.departmentId === department.id && employee.id !== actor.id,
      ).length,
    })),
    teams,
  };
};

const getMeetings = async ({ actor, query = {} }) => {
  await processMeetingLifecycle();
  const where = {
    AND: [
      visibleMeetingWhere(actor),
      query.scope === "my"
        ? { OR: [{ organizerId: actor.id }, { participants: { some: { employeeId: actor.id } } }] }
        : {},
      query.status && query.status !== "All" ? { status: query.status } : {},
      query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
              { meetingType: { contains: query.search, mode: "insensitive" } },
              { organizer: { name: { contains: query.search, mode: "insensitive" } } },
            ],
          }
        : {},
    ],
  };
  const meetings = await prisma.meeting.findMany({
    where,
    include: meetingInclude,
    orderBy: [{ startAt: "asc" }, { id: "asc" }],
  });
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  return {
    meetings: meetings.map((meeting) => mapMeeting(meeting, actor)),
    summary: {
      visible: meetings.length,
      upcoming: meetings.filter((meeting) => ["Scheduled", "Ongoing"].includes(meeting.status) && meeting.endAt >= now).length,
      today: meetings.filter((meeting) => meeting.startAt <= todayEnd && meeting.endAt >= todayStart && meeting.status !== "Cancelled").length,
      completed: meetings.filter((meeting) => meeting.status === "Completed").length,
      cancelled: meetings.filter((meeting) => meeting.status === "Cancelled").length,
    },
  };
};

const getMeetingById = async ({ actor, meetingId }) => {
  await processMeetingLifecycle();
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, ...visibleMeetingWhere(actor) },
    include: meetingInclude,
  });
  if (!meeting) {
    const error = new Error("Meeting not found or access denied");
    error.statusCode = 404;
    throw error;
  }
  return mapMeeting(meeting, actor);
};

const createMeeting = async ({ actor, input }) => prisma.$transaction(async (transaction) => {
  const resolved = await resolveParticipants(transaction, input, actor.id);
  const meeting = await transaction.meeting.create({
    data: {
      title: input.title,
      description: input.description || null,
      meetingType: input.meetingType,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      meetingLink: input.meetingLink,
      organizerId: actor.id,
      selectionSummary: resolved.summary,
      participants: {
        create: resolved.participants.map((participant) => ({
          employeeId: participant.employeeId,
          source: participant.source,
        })),
      },
    },
    include: meetingInclude,
  });
  await transaction.meetingAuditLog.create({
    data: {
      meetingId: meeting.id,
      actorId: actor.id,
      action: "CREATED",
      changes: meetingSnapshot(meeting),
    },
  });
  await notifyMeetingEvent(transaction, meeting, "Meeting Created", "created");
  return mapMeeting(meeting, actor);
});

const updateMeeting = async ({ actor, meetingId, input }) => prisma.$transaction(async (transaction) => {
  const existing = await fetchMeeting(transaction, meetingId);
  if (!existing) {
    const error = new Error("Meeting not found");
    error.statusCode = 404;
    throw error;
  }
  if (existing.organizerId !== actor.id) {
    const error = new Error("Only the organizer can edit this meeting");
    error.statusCode = 403;
    throw error;
  }
  if (TERMINAL_STATUSES.has(existing.status)) {
    const error = new Error("Completed or cancelled meetings cannot be edited");
    error.statusCode = 409;
    throw error;
  }

  const selectorsChanged = ["participantIds", "departmentIds", "teamIds"]
    .some((key) => Object.prototype.hasOwnProperty.call(input, key));
  const resolved = selectorsChanged ? await resolveParticipants(transaction, input, actor.id) : null;
  const additionalRecipients = existing.participants.flatMap((participant) => {
    const rows = [{ ...participant.employee, informational: false }];
    if (participant.employee.reportingManager) {
      rows.push({ ...participant.employee.reportingManager, informational: true });
    }
    return rows;
  });
  const data = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description || null } : {}),
    ...(input.meetingType !== undefined ? { meetingType: input.meetingType } : {}),
    ...(input.startAt !== undefined ? { startAt: new Date(input.startAt) } : {}),
    ...(input.endAt !== undefined ? { endAt: new Date(input.endAt) } : {}),
    ...(input.meetingLink !== undefined ? { meetingLink: input.meetingLink } : {}),
    ...(resolved ? { selectionSummary: resolved.summary } : {}),
  };

  if (resolved) {
    await transaction.meetingParticipant.deleteMany({ where: { meetingId } });
    await transaction.meetingParticipant.createMany({
      data: resolved.participants.map((participant) => ({
        meetingId,
        employeeId: participant.employeeId,
        source: participant.source,
      })),
    });
  }
  await transaction.meeting.update({ where: { id: meetingId }, data });
  const updated = await fetchMeeting(transaction, meetingId);
  await transaction.meetingAuditLog.create({
    data: {
      meetingId,
      actorId: actor.id,
      action: "UPDATED",
      changes: { before: meetingSnapshot(existing), after: meetingSnapshot(updated) },
    },
  });
  await notifyMeetingEvent(transaction, updated, "Meeting Updated", `updated:${Date.now()}`, {
    additionalRecipients,
  });
  return mapMeeting(updated, actor);
});

const cancelMeeting = async ({ actor, meetingId }) => prisma.$transaction(async (transaction) => {
  const existing = await fetchMeeting(transaction, meetingId);
  if (!existing) {
    const error = new Error("Meeting not found");
    error.statusCode = 404;
    throw error;
  }
  if (existing.organizerId !== actor.id) {
    const error = new Error("Only the organizer can cancel this meeting");
    error.statusCode = 403;
    throw error;
  }
  if (existing.status === "Cancelled") return mapMeeting(existing, actor);
  if (existing.status === "Completed") {
    const error = new Error("Completed meetings cannot be cancelled");
    error.statusCode = 409;
    throw error;
  }

  const cancelled = await transaction.meeting.update({
    where: { id: meetingId },
    data: { status: "Cancelled", cancelledAt: new Date() },
    include: meetingInclude,
  });
  await transaction.meetingAuditLog.create({
    data: {
      meetingId,
      actorId: actor.id,
      action: "CANCELLED",
      changes: { beforeStatus: existing.status, status: "Cancelled" },
    },
  });
  await notifyMeetingEvent(transaction, cancelled, "Meeting Cancelled", "cancelled");
  return mapMeeting(cancelled, actor);
});

const getNotifications = async ({ actor, unreadOnly = false, take = 20 }) => {
  await processMeetingLifecycle();
  const notifications = await prisma.meetingNotification.findMany({
    where: {
      recipientId: actor.id,
      ...(unreadOnly ? { readAt: null } : {}),
    },
    include: {
      meeting: { select: { id: true, status: true, startAt: true, endAt: true, meetingLink: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.max(1, Math.min(Number(take) || 20, 100)),
  });
  const unreadCount = await prisma.meetingNotification.count({
    where: { recipientId: actor.id, readAt: null },
  });
  return {
    unreadCount,
    notifications: notifications.map((notification) => ({
      id: notification.id,
      meetingId: notification.meetingId,
      type: notification.type,
      informational: notification.informational,
      title: notification.title,
      message: notification.message,
      payload: notification.payload,
      readAt: notification.readAt?.toISOString?.() || null,
      createdAt: notification.createdAt.toISOString(),
      meeting: {
        ...notification.meeting,
        startAt: notification.meeting.startAt.toISOString(),
        endAt: notification.meeting.endAt.toISOString(),
      },
    })),
  };
};

const markNotificationRead = async ({ actor, notificationId }) => {
  const notification = await prisma.meetingNotification.findFirst({
    where: { id: notificationId, recipientId: actor.id },
  });
  if (!notification) {
    const error = new Error("Notification not found");
    error.statusCode = 404;
    throw error;
  }
  return prisma.meetingNotification.update({
    where: { id: notificationId },
    data: { readAt: notification.readAt || new Date() },
  });
};

const markAllNotificationsRead = ({ actor }) => prisma.meetingNotification.updateMany({
  where: { recipientId: actor.id, readAt: null },
  data: { readAt: new Date() },
});

module.exports = {
  cancelMeeting,
  createMeeting,
  getMeetingById,
  getMeetingOptions,
  getMeetings,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  processMeetingLifecycle,
  updateMeeting,
};
