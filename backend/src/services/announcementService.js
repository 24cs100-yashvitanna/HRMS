const prisma = require("../database/prisma");

const VISIBILITIES = new Set(["all", "admin", "hr", "employee"]);
const PRIORITIES = new Set(["Low", "Medium", "High"]);

const isPeopleRole = (role) => role === "admin" || role === "hr";

const canManageAnnouncement = (actor, announcement) => {
  if (actor.role === "admin") return true;
  if (actor.role === "hr") return announcement.authorId === actor.id || announcement.author?.role !== "admin";
  return false;
};

const visibleWhereFor = (employee) => {
  if (isPeopleRole(employee.role)) {
    return {
      isActive: true,
      visibility: { in: ["all", employee.role, "employee"] },
    };
  }

  return {
    isActive: true,
    visibility: { in: ["all", "employee"] },
  };
};

const includeAuthor = {
  select: {
    id: true,
    name: true,
    role: true,
  },
};

const mapAnnouncement = (announcement) => ({
  id: announcement.id,
  title: announcement.title,
  body: announcement.body,
  category: announcement.category,
  priority: announcement.priority,
  visibility: announcement.visibility,
  pinned: announcement.pinned,
  isActive: announcement.isActive,
  authorId: announcement.authorId,
  author: announcement.author?.name || "People Ops",
  authorRole: announcement.author?.role || null,
  postedAt: announcement.createdAt.toISOString(),
  updatedAt: announcement.updatedAt.toISOString(),
});

const validateAnnouncement = ({ title, body, category, priority, visibility }) => {
  const errors = [];

  if (typeof title !== "string" || !title.trim()) errors.push("Announcement title is required");
  if (typeof body !== "string" || !body.trim() || body.trim().length < 5) errors.push("Announcement body must be at least 5 characters");
  if (category !== undefined && (typeof category !== "string" || !category.trim())) errors.push("Category cannot be empty");
  if (priority !== undefined && !PRIORITIES.has(priority)) errors.push("Priority must be Low, Medium, or High");
  if (visibility !== undefined && !VISIBILITIES.has(visibility)) errors.push("Visibility must be all, admin, hr, or employee");

  return errors;
};

const validateAnnouncementUpdate = (data = {}) => {
  const errors = [];

  if (data.title !== undefined && (typeof data.title !== "string" || !data.title.trim())) errors.push("Announcement title cannot be empty");
  if (data.body !== undefined && (typeof data.body !== "string" || data.body.trim().length < 5)) errors.push("Announcement body must be at least 5 characters");
  if (data.category !== undefined && (typeof data.category !== "string" || !data.category.trim())) errors.push("Category cannot be empty");
  if (data.priority !== undefined && !PRIORITIES.has(data.priority)) errors.push("Priority must be Low, Medium, or High");
  if (data.visibility !== undefined && !VISIBILITIES.has(data.visibility)) errors.push("Visibility must be all, admin, hr, or employee");
  if (data.pinned !== undefined && typeof data.pinned !== "boolean") errors.push("Pinned flag must be a boolean");

  return errors;
};

const getAnnouncementForManagement = async (id) => {
  const announcement = await prisma.announcement.findUnique({
    where: { id },
    include: {
      author: includeAuthor,
    },
  });

  if (!announcement || !announcement.isActive) {
    const error = new Error("Announcement not found");
    error.statusCode = 404;
    throw error;
  }

  return announcement;
};

const ensureCanManage = (actor, announcement) => {
  if (!canManageAnnouncement(actor, announcement)) {
    const error = new Error("You do not have permission to manage this announcement");
    error.statusCode = 403;
    throw error;
  }
};

const getAnnouncements = async ({ employee, includeInactive = false } = {}) => {
  const announcements = await prisma.announcement.findMany({
    where: includeInactive && isPeopleRole(employee.role) ? {} : visibleWhereFor(employee),
    include: {
      author: includeAuthor,
    },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });

  return announcements.map(mapAnnouncement);
};

const getRecentAnnouncements = async ({ employee, take = 4 }) => {
  const announcements = await prisma.announcement.findMany({
    where: visibleWhereFor(employee),
    include: {
      author: includeAuthor,
    },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take,
  });

  return announcements.map(mapAnnouncement);
};

const createAnnouncement = async ({ actor, title, body, category = "Company", priority = "Medium", visibility = "all", pinned = false }) => {
  const announcement = await prisma.announcement.create({
    data: {
      title: title.trim(),
      body: body.trim(),
      category: category.trim(),
      priority,
      visibility,
      pinned: Boolean(pinned),
      authorId: actor.id,
    },
    include: {
      author: includeAuthor,
    },
  });

  return mapAnnouncement(announcement);
};

const updateAnnouncement = async ({ actor, id, data }) => {
  const announcementId = Number(id);
  if (!Number.isInteger(announcementId) || announcementId <= 0) {
    const error = new Error("Valid announcement id is required");
    error.statusCode = 400;
    throw error;
  }

  const existing = await getAnnouncementForManagement(announcementId);
  ensureCanManage(actor, existing);

  const updateData = {};
  if (data.title !== undefined) updateData.title = data.title.trim();
  if (data.body !== undefined) updateData.body = data.body.trim();
  if (data.category !== undefined) updateData.category = data.category.trim();
  if (data.priority !== undefined) updateData.priority = data.priority;
  if (data.visibility !== undefined) updateData.visibility = data.visibility;
  if (data.pinned !== undefined) updateData.pinned = data.pinned;

  const announcement = await prisma.announcement.update({
    where: { id: announcementId },
    data: updateData,
    include: {
      author: includeAuthor,
    },
  });

  return mapAnnouncement(announcement);
};

const deleteAnnouncement = async ({ actor, id }) => {
  const announcementId = Number(id);
  if (!Number.isInteger(announcementId) || announcementId <= 0) {
    const error = new Error("Valid announcement id is required");
    error.statusCode = 400;
    throw error;
  }

  const existing = await getAnnouncementForManagement(announcementId);
  ensureCanManage(actor, existing);

  await prisma.announcement.update({
    where: { id: announcementId },
    data: {
      isActive: false,
      pinned: false,
    },
  });
};

module.exports = {
  validateAnnouncement,
  validateAnnouncementUpdate,
  getAnnouncements,
  getRecentAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
};
