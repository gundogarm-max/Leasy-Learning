import { expect, test } from "@playwright/test";

test("primary public routes and anonymous protected redirects", async ({ page }) => {
  for (const [path, heading] of [
    ["/about","About Leasy Learning"], ["/courses","Training library"], ["/pricing","Plans and pricing"],
    ["/contact","Contact"], ["/login","Sign in"], ["/register","Create your account"], ["/forgot-password","Reset your password"],
    ["/accept-invitation","Invitation unavailable"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading",{name:heading,exact:true})).toBeVisible();
  }
  for (const path of ["/admin/users","/sales/leads","/manage/employees","/learn/library","/onboarding/company"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  }
});

test("landing and authentication layouts fit a narrow viewport", async ({ page }) => {
  await page.setViewportSize({width:320,height:800});
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link",{name:"Skip to content"})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link",{name:"Start your 14-day trial"}).click();
  await expect(page.getByLabel("Company name")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
