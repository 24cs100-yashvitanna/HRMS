const { test, expect } = require("@playwright/test");

const baseURL = "http://127.0.0.1:5173";

async function login(page, email, password = "demo1234") {
  await page.goto(`${baseURL}/login`);
  await page.getByTestId("login-email-input").fill(email);
  await page.getByTestId("login-password-input").fill(password);
  await page.getByTestId("login-submit-btn").click();
  await expect(page).not.toHaveURL(/\/login$/);
}

test("password recovery form calls the backend", async ({ page }) => {
  await page.goto(`${baseURL}/forgot-password`);
  await page.getByTestId("forgot-email-input").fill("unknown-browser-test@example.com");
  await page.getByTestId("forgot-submit-btn").click();
  await expect(page.getByText("Check your inbox.")).toBeVisible();
});

test("admin can open settings", async ({ page }) => {
  await login(page, "admin@futurrizon.co");
  await page.goto(`${baseURL}/settings`);
  await expect(page.getByTestId("settings-page")).toBeVisible();
});

test("employee cannot open settings", async ({ page }) => {
  await login(page, "employee@futurrizon.co");
  await page.goto(`${baseURL}/settings`);
  await expect(page).not.toHaveURL(/\/settings$/);
  await expect(page.getByTestId("settings-page")).toHaveCount(0);
});
