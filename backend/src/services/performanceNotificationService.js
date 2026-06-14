const prisma = require("../database/prisma");
const emailService = require("./emailService");

const createNotification = async ({
  recipient,
  reviewId = null,
  cycleId = null,
  type,
  eventKey,
  title,
  message,
  payload = {},
  sendEmail = true,
}) => {
  if (!recipient?.id) return null;

  const notification = await prisma.performanceNotification.upsert({
    where: {
      recipientId_eventKey: {
        recipientId: recipient.id,
        eventKey,
      },
    },
    update: { title, message, payload },
    create: {
      recipientId: recipient.id,
      reviewId,
      cycleId,
      type,
      eventKey,
      title,
      message,
      payload,
    },
  });

  if (sendEmail && recipient.email && !notification.emailedAt) {
    try {
      await emailService.send({
        to: recipient.email,
        subject: title,
        text: message,
        html: `<p>${message}</p>`,
      });
      return prisma.performanceNotification.update({
        where: { id: notification.id },
        data: { emailedAt: new Date() },
      });
    } catch (error) {
      console.warn("Performance notification email was not delivered", {
        recipientId: recipient.id,
        type,
        message: error.message,
      });
    }
  }

  return notification;
};

const notifyPeopleTeam = async ({ reviewId = null, cycleId = null, type, eventKey, title, message, payload = {} }) => {
  const recipients = await prisma.employee.findMany({
    where: {
      role: { in: ["admin", "hr"] },
      OR: [{ status: null }, { status: { not: "Inactive" } }],
    },
    select: { id: true, email: true, name: true },
  });
  return Promise.all(recipients.map((recipient) => createNotification({
    recipient,
    reviewId,
    cycleId,
    type,
    eventKey: `${eventKey}:${recipient.id}`,
    title,
    message,
    payload,
  })));
};

const getNotifications = async ({ actor, unreadOnly = false, take = 20 }) => {
  const where = {
    recipientId: actor.id,
    ...(unreadOnly ? { readAt: null } : {}),
  };
  const [notifications, unreadCount] = await Promise.all([
    prisma.performanceNotification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: Math.max(1, Math.min(Number(take) || 20, 100)),
    }),
    prisma.performanceNotification.count({ where: { recipientId: actor.id, readAt: null } }),
  ]);
  return {
    unreadCount,
    notifications: notifications.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
      readAt: item.readAt?.toISOString?.() || null,
      emailedAt: item.emailedAt?.toISOString?.() || null,
    })),
  };
};

const markNotificationRead = async ({ actor, notificationId }) => {
  const notification = await prisma.performanceNotification.findFirst({
    where: { id: notificationId, recipientId: actor.id },
  });
  if (!notification) {
    const error = new Error("Performance notification not found");
    error.statusCode = 404;
    throw error;
  }
  return prisma.performanceNotification.update({
    where: { id: notificationId },
    data: { readAt: notification.readAt || new Date() },
  });
};

const markAllNotificationsRead = ({ actor }) => prisma.performanceNotification.updateMany({
  where: { recipientId: actor.id, readAt: null },
  data: { readAt: new Date() },
});

module.exports = {
  createNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyPeopleTeam,
};
