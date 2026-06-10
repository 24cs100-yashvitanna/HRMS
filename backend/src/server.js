require("dotenv").config();

const app = require("./app");
const env = require("./config/env");
const prisma = require("./database/prisma");
const { startMeetingScheduler } = require("./services/meetingScheduler");

let server;
let meetingScheduler;

const shutdown = async (signal) => {
  console.log(`${signal} received, shutting down HRMS backend`);
  if (meetingScheduler) clearInterval(meetingScheduler);

  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    return;
  }

  await prisma.$disconnect();
  process.exit(0);
};

const start = async () => {
  try {
    await prisma.$connect();

    server = app.listen(env.port, () => {
      console.log(`HRMS backend running on port ${env.port}`);
    });
    meetingScheduler = startMeetingScheduler();

    server.on("error", async (error) => {
      console.error("HRMS backend failed to start", error);
      await prisma.$disconnect();
      process.exit(1);
    });
  } catch (error) {
    console.error("HRMS backend startup failed", error);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection", reason);
});

start();
