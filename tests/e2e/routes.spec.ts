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
  for (const path of ["/admin/users","/admin/content","/admin/content?version=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa&preview=1","/platform/content","/sales/leads","/manage/employees","/learn/library","/onboarding/company"]) {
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

test("confirmation screens are clear and omit the submitted form",async ({page})=>{
  await page.setViewportSize({width:320,height:800});
  for(const route of ["/forgot-password?sent=1","/register?sent=1"]){
    await page.goto(route);
    await expect(page.getByRole("heading",{name:"Check your email"})).toBeVisible();
    await expect(page.getByRole("link",{name:"Back to sign in"})).toBeVisible();
    await expect(page.getByLabel("Work email")).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});


test("approved logo renders on dark and light backgrounds", async ({page}) => {
  await page.setViewportSize({width: 320, height: 800});
  await page.goto("/");
  const dark = page.locator(".landing-header .brand-logo-dark");
  await expect(dark).toBeVisible();
  await expect(dark).toHaveJSProperty("naturalWidth", 200);
  await expect(page.locator(".landing-header .brand-logo-light")).toBeHidden();
  await expect(page.getByRole("heading", {name: "From onboarding to ongoing."})).toBeVisible();
  await page.goto("/login");
  const light = page.locator(".auth-card .brand-logo-light");
  await expect(light).toBeVisible();
  await expect(light).toHaveJSProperty("naturalWidth", 200);
  await expect(page.locator(".auth-card .brand-logo-dark")).toBeHidden();
});

test("fictional lesson preview is mobile-safe and follows optional knowledge-check placement",async({page})=>{
  await page.setViewportSize({width:320,height:800});
  await page.goto("/demo/lesson");
  await expect(page.getByRole("heading",{name:"Leasing essentials",exact:true}).first()).toBeVisible();
  await expect(page.getByText("Sample course · fictional content")).toBeVisible();
  await expect(page.getByRole("button",{name:"Play simulated video"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button",{name:"Play simulated video"}).click();
  await expect(page.getByRole("button",{name:"Pause simulated video"})).toBeVisible();
  await page.getByRole("button",{name:"Pause simulated video"}).click();
  await page.getByRole("button",{name:"Preview next checkpoint"}).click();
  await expect(page.getByText("Video paused at 0:30")).toBeVisible();
  await expect(page.getByRole("button",{name:"Check answer"})).toBeDisabled();
  await page.getByRole("radio",{name:"Welcome them warmly and offer assistance"}).check();
  await page.getByRole("button",{name:"Check answer"}).click();
  await expect(page.getByRole("status")).toContainText("Correct!");
  await page.getByRole("button",{name:"Continue"}).click();
  await expect(page.getByRole("button",{name:"Pause simulated video"})).toBeVisible();
  await page.getByRole("button",{name:"Preview next checkpoint"}).click();
  await expect(page.getByText("End of lesson",{exact:true})).toBeVisible();
  await page.getByRole("radio",{name:"Interrupt with the next topic"}).check();
  await page.getByRole("button",{name:"Check answer"}).click();
  await expect(page.getByRole("status")).toContainText("Not quite.");
  await page.getByRole("button",{name:"Continue"}).click();
  await expect(page.getByRole("heading",{name:"Practice active listening"})).toBeVisible();
  // Lesson without any quiz moves directly to the next lesson.
  await page.getByRole("button",{name:"Preview next checkpoint"}).click();
  await expect(page.getByRole("heading",{name:"Closing the conversation"})).toBeVisible();
  await page.getByRole("button",{name:"Preview next checkpoint"}).click();
  await page.getByRole("radio",{name:"Summarize the next step together"}).check();
  await page.getByRole("button",{name:"Check answer"}).click();
  await page.getByRole("button",{name:"Continue"}).click();
  await expect(page.getByRole("heading",{name:"Preview complete"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button",{name:"Preview again"}).click();
  await expect(page.getByRole("button",{name:"Play simulated video"})).toBeVisible();
  await page.setViewportSize({width:1280,height:800});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
});
