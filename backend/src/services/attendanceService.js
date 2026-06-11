const prisma = require("../database/prisma");
const env = require("../config/env");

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

const toRadians = (degrees) => (degrees * Math.PI) / 180;

const calculateDistanceMeters = (latitude, longitude, officeLatitude, officeLongitude) => {
  const earthRadiusMeters = 6371000;
  const latitudeDelta = toRadians(officeLatitude - latitude);
  const longitudeDelta = toRadians(officeLongitude - longitude);
  const startLatitude = toRadians(latitude);
  const endLatitude = toRadians(officeLatitude);

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  const normalizedHaversine = Math.min(1, Math.max(0, haversine));

  return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(normalizedHaversine), Math.sqrt(1 - normalizedHaversine));
};

const validateLocation = (location = {}) => {
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const accuracy = Number(location.accuracy);

  if (
    location.latitude === undefined ||
    location.longitude === undefined ||
    location.accuracy === undefined ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(accuracy)
  ) {
    throw createHttpError("Latitude, longitude, and location accuracy are required", 400);
  }

  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 || accuracy < 0) {
    throw createHttpError("Invalid location coordinates or accuracy", 400);
  }

  if (
    env.officeLatitude === null ||
    env.officeLongitude === null ||
    env.officeLatitude < -90 ||
    env.officeLatitude > 90 ||
    env.officeLongitude < -180 ||
    env.officeLongitude > 180 ||
    env.officeRadiusMeters <= 0 ||
    env.gpsMaxAccuracyMeters <= 0
  ) {
    throw createHttpError("Attendance location is not configured. Please contact HR.", 503);
  }

  if (accuracy > env.gpsMaxAccuracyMeters) {
    throw createHttpError("Location Accuracy Too Low. Please move near an open area and try again.", 422);
  }

  const distanceFromOffice = calculateDistanceMeters(
    latitude,
    longitude,
    env.officeLatitude,
    env.officeLongitude
  );

  if (distanceFromOffice > env.officeRadiusMeters) {
    throw createHttpError(
      "Check-In Failed. You are not within the authorized office location. Please check in only from the office.",
      403
    );
  }

  return {
    latitude,
    longitude,
    accuracy,
    distanceFromOffice,
  };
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

const checkIn = async ({ employeeId, location, requestAudit = {}, now = new Date() }) => {
  const validatedLocation = validateLocation(location);
  const date = getTodayKey(now);
  const existing = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });

  if (existing?.checkIn) {
    throw createHttpError("You have already checked in today", 409);
  }

  const checkInData = {
    checkIn: now,
    status: now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30) ? "Late" : "Present",
    checkInLatitude: validatedLocation.latitude,
    checkInLongitude: validatedLocation.longitude,
    checkInAccuracy: validatedLocation.accuracy,
    checkInDistanceFromOffice: validatedLocation.distanceFromOffice,
    checkInIp: requestAudit.ip || null,
    checkInUserAgent: requestAudit.userAgent || null,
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

const checkOut = async ({ employeeId, location, requestAudit = {}, now = new Date() }) => {
  const validatedLocation = validateLocation(location);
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
      checkOutLatitude: validatedLocation.latitude,
      checkOutLongitude: validatedLocation.longitude,
      checkOutAccuracy: validatedLocation.accuracy,
      checkOutDistanceFromOffice: validatedLocation.distanceFromOffice,
      checkOutIp: requestAudit.ip || null,
      checkOutUserAgent: requestAudit.userAgent || null,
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
  calculateDistanceMeters,
  validateLocation,
};
