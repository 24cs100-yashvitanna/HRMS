const fs = require("fs");
const path = require("path");

const storageRoot = path.resolve(__dirname, "../../storage");
const settingsPath = path.join(storageRoot, "settings.json");

const defaults = {
  company: {
    name: "Futurrizon HRMS",
    legalName: "Futurrizon Private Limited",
    domain: "futurrizon.co",
    industry: "Technology",
    hq: "Bangalore, IN",
    timezone: "Asia/Kolkata",
    currency: "INR",
    founded: "2024",
    tagline: "People operations for modern teams",
  },
  notifications: {},
};

const ensureStorage = async () => {
  await fs.promises.mkdir(storageRoot, { recursive: true });
};

const readSettings = async () => {
  await ensureStorage();
  try {
    const parsed = JSON.parse(await fs.promises.readFile(settingsPath, "utf8"));
    return {
      ...defaults,
      ...parsed,
      company: { ...defaults.company, ...(parsed.company || {}) },
      notifications: { ...defaults.notifications, ...(parsed.notifications || {}) },
    };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return defaults;
  }
};

const writeSettings = async (settings) => {
  await ensureStorage();
  await fs.promises.writeFile(settingsPath, JSON.stringify(settings, null, 2));
  return settings;
};

const getSettings = async () => readSettings();

const updateSettings = async (patch = {}) => {
  const current = await readSettings();
  const next = {
    ...current,
    company: { ...current.company, ...(patch.company || {}) },
    notifications: { ...current.notifications, ...(patch.notifications || {}) },
  };
  return writeSettings(next);
};

module.exports = {
  getSettings,
  updateSettings,
};
