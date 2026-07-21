import { test, expect } from "@playwright/test";

/**
 * Phase 0 exit-criterion smoke test: the app boots and serves a request
 * end-to-end. Real user journeys arrive with their modules from Phase 2 on.
 */
test("health endpoint responds ok", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual({ status: "ok" });
});

test("home page renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Global Comm ERP" })).toBeVisible();
});
