const prisma = require("../database/prisma");

const TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const getTodayKey = (date = new Date()) => date.toISOString().slice(0, 10);

const formatTime = (value) => {
  if (!value) return null;
  return TIME_FORMAT.format(new Date(value));
};

const toAttendanceDto = (record) => ({
  id: record.id,
  employeeId: record.employeeId,
  employeeName: record.employee?.name || null,
  avatar: record.employee?.avatar || null,
  department: record.employee?.department || null,
  date: record.date,
  checkIn: formatTime(record.checkIn),
  checkOut: formatTime(record.checkOut),
  hours: record.hours,
  status: record.status,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const getTeamIds = (employees, managerId, visited = new Set()) => {
  if (visited.has(managerId)) return [];
  visited.add(managerId);

  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  return [
    ...directReports.map((employee) => employee.id),
    ...directReports.flatMap((employee) => getTeamIds(employees, employee.id, visited)),
  ];
};

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getHistory = async ({ actor }) => {
  const peopleRole = actor.role === "admin" || actor.role === "hr";
  let employeeIds = [];

  if (!peopleRole) {
    const employees = await prisma.employee.findMany({
      select: {
        id: true,
        reportingManagerId: true,
      },
    });
    employeeIds = [actor.id, ...getTeamIds(employees, actor.id)];
  }

  const where = peopleRole ? {} : { employeeId: { in: employeeIds } };

  const records = await prisma.attendance.findMany({
    where,
    include: {
      employee: {
        select: {
          name: true,
          avatar: true,
          department: true,
        },
      },
    },
    orderBy: [{ date: "desc" }, { checkIn: "desc" }],
  });

  return records.map(toAttendanceDto);
};

const checkIn = async ({ employeeId, now = new Date() }) => {
  const date = getTodayKey(now);
  const existing = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });

  if (existing?.checkIn) {
    throw createHttpError("You have already checked in today", 409);
  }

  const checkInData = {
    checkIn: now,
    status: now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30) ? "Late" : "Present",
  };

  let record;
  if (existing) {
    const updateResult = await prisma.attendance.updateMany({
      where: { id: existing.id, checkIn: null },
      data: checkInData,
    });

    if (updateResult.count !== 1) {
      throw createHttpError("You have already checked in today", 409);
    }

    record = await prisma.attendance.findUnique({
      where: { id: existing.id },
      include: {
        employee: {
          select: {
            name: true,
            avatar: true,
            department: true,
          },
        },
      },
    });
  } else {
    try {
      record = await prisma.attendance.create({
        data: {
          employeeId,
          date,
          ...checkInData,
        },
        include: {
          employee: {
            select: {
              name: true,
              avatar: true,
              department: true,
            },
          },
        },
      });
    } catch (error) {
      if (error.code === "P2002") {
        throw createHttpError("You have already checked in today", 409);
      }
      throw error;
    }
  }

  return toAttendanceDto(record);
};

const checkOut = async ({ employeeId, now = new Date() }) => {
  const date = getTodayKey(now);
  const existing = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });

  if (!existing || !existing.checkIn) {
    throw createHttpError("Check-in record not found for today", 404);
  }

  if (existing.checkOut) {
    throw createHttpError("You have already checked out today", 409);
  }

  const hours = Math.max(0, (now.getTime() - new Date(existing.checkIn).getTime()) / (1000 * 60 * 60));

  const updateResult = await prisma.attendance.updateMany({
    where: { id: existing.id, checkOut: null },
    data: {
      checkOut: now,
      hours,
      status: "Checked Out",
    },
  });

  if (updateResult.count !== 1) {
    throw createHttpError("You have already checked out today", 409);
  }

  const record = await prisma.attendance.findUnique({
    where: { id: existing.id },
    include: {
      employee: {
        select: {
          name: true,
          avatar: true,
          department: true,
        },
      },
    },
  });

  return toAttendanceDto(record);
};

module.exports = {
  getHistory,
  checkIn,
  checkOut,
};
