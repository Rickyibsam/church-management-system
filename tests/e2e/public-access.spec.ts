import { test, expect } from "@playwright/test";

test.describe("Church360 public access screens", () => {
  test("login screen renders the church credentials and entry points", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByPlaceholder("CH-000001")).toBeVisible();
    await expect(page.getByPlaceholder("Enter username or email")).toBeVisible();
    await expect(page.getByPlaceholder("Enter password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Supporting Portal" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Request a Demo" })).toBeVisible();
  });

  test("demo request opens, validates required fields and closes without submitting", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Request a Demo" }).click();
    const dialog = page.getByRole("dialog", { name: "Request a Church360 Demo" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByPlaceholder("Enter church name")).toBeVisible();
    await expect(dialog.getByPlaceholder("Full church address")).toBeVisible();
    await expect(dialog.getByPlaceholder("+92...")).toBeVisible();
    await expect(dialog.getByPlaceholder("Tell us what you would like to see in the demo.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Send Demo Request" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });

  test("support entry is login-only and returns to church login", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Supporting Portal" }).click();
    await expect(page.getByText("Support Login")).toBeVisible();
    await expect(page.getByPlaceholder("Support username")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in to Supporting Portal" })).toBeVisible();
    await expect(page.getByText("Register", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "← Back to Church Login" }).click();
    await expect(page.getByPlaceholder("CH-000001")).toBeVisible();
  });
});

test("mobile login and demo dialog fit the viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByPlaceholder("CH-000001")).toBeVisible();
  const loginOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(loginOverflow, "login page should not overflow horizontally on mobile").toBe(false);

  await page.getByRole("button", { name: "Request a Demo" }).click();
  await expect(page.getByRole("dialog", { name: "Request a Church360 Demo" })).toBeVisible();
  const dialogOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(dialogOverflow, "demo dialog should not overflow horizontally on mobile").toBe(false);
});
