import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const mailpit = process.env.E2E_MAILPIT_URL;
test.skip(!mailpit, "Requires development Supabase Auth and Mailpit");

async function mailLink(recipient: string, reason: "signup" | "recovery") {
  if (!mailpit) throw new Error("Set E2E_MAILPIT_URL to a development mail catcher");
  let link: string | undefined;
  await expect.poll(async () => {
    const listing = await fetch(new URL("/api/v1/messages",mailpit));
    const {messages} = await listing.json() as {messages:{ID:string;To:{Address:string}[]}[]};
    for (const item of messages.filter((msg)=>msg.To.some(({Address})=>Address===recipient))) {
      const message = await fetch(new URL("/api/v1/message/"+item.ID,mailpit));
      const {HTML,Text} = await message.json() as {HTML:string;Text:string};
      const candidates = (HTML ?? "").matchAll(/href="([^"]+)"/g);
      const urls = [...candidates].map((match)=>match[1].replaceAll("&amp;","&"));
      urls.push(...((Text ?? "").match(/https?:\/\/[^\s<]+/g) ?? []));
      link = urls.find((url)=>url.includes("/verify?") && url.includes("type="+reason));
      if (link) return true;
    }
    return false;
  },{timeout:20000}).toBe(true);
  if (!link) throw new Error("Expected development verification message");
  return link;
}

test("password registration, email verification, wizard, invalid login and recovery",async ({page})=>{
  test.setTimeout(75000);
  const suffix = randomUUID().split("-")[0];
  const recipient = "pilot-" + suffix + "@example.test";
  const original = "Example-Test-Password-6!";
  const replacement = "Example-Recovery-Password-4!";
  await page.goto("/register");
  await page.getByLabel("Your name").fill("Fictional Operator");
  await page.getByLabel("Company name").fill("Fictional Residential");
  await page.getByLabel("Company workspace URL name").fill("pilot-"+suffix);
  await page.getByLabel("Work email").fill(recipient);
  await page.getByLabel("Password",{exact:true}).fill(original);
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page.getByRole("status").filter({hasText:"Check your email"})).toBeVisible();
  await page.goto(await mailLink(recipient,"signup"));
  await page.getByRole("button",{name:"Activate company"}).click();
  await page.getByLabel("Company website (optional)").fill("www.example.test");
  await page.getByLabel("Business address").fill("100 Fictional Avenue");
  await page.getByLabel("Primary operating states").fill("California");
  await page.getByRole("button",{name:"Save and continue"}).click();
  await page.getByLabel("Property name").fill("Fictional Court");
  await page.getByLabel("Property code").fill("fictional-court");
  await page.getByLabel("Property address").fill("100 Fictional Avenue");
  await page.getByRole("button",{name:"Save and continue"}).click();
  await page.getByRole("button",{name:"Finish onboarding"}).click();
  await expect(page.getByRole("heading",{name:"Company management"})).toBeVisible();
  if (process.env.E2E_SCREENSHOT_DIR) await page.screenshot({path:process.env.E2E_SCREENSHOT_DIR+"/management.png",fullPage:true});
  await page.getByRole("button",{name:"Sign out"}).click();
  await page.goto("/login");
  await page.getByLabel("Work email").fill(recipient);
  await page.getByLabel("Password",{exact:true}).fill("Invalid-Test-Password-1!");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByRole("alert").filter({hasText:"Sign-in failed"})).toBeVisible();
  await page.getByRole("link",{name:"Forgot password?"}).click();
  await page.getByLabel("Work email").fill(recipient);
  await page.getByRole("button",{name:"Send reset link"}).click();
  await expect(page.getByRole("heading",{name:"Check your email"})).toBeVisible();
  await page.goto(await mailLink(recipient,"recovery"));
  await page.getByLabel("New password").fill(replacement);
  await page.getByRole("button",{name:"Update password"}).click();
  await expect(page.getByRole("status").filter({hasText:"Password updated"})).toBeVisible();
  await page.getByLabel("Work email").fill(recipient);
  await page.getByLabel("Password",{exact:true}).fill(replacement);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByRole("link",{name:"Fictional Residential"})).toBeVisible();
  await page.getByRole("link",{name:"Fictional Residential"}).click();
  await expect(page).toHaveURL(/\/manage\?company=pilot-/);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/access-denied/);
});

test("verified sales-assisted invitation activates the assigned tenant once",async ({page})=>{
  const id = process.env.E2E_INVITE_ID;
  const token = process.env.E2E_INVITE_TOKEN;
  const recipient = process.env.E2E_INVITE_EMAIL;
  test.skip(!id || !token || !recipient,"Requires an unused invitation for a fictional development recipient");
  if (!id || !token || !recipient) throw Error("Missing development invitation");
  test.setTimeout(60000);
  const link = "/accept-invitation?" + new URLSearchParams({id,token});
  await page.goto(link);
  await page.getByRole("link",{name:"Create an account"}).click();
  await page.getByLabel("Your name").fill("Fictional Administrator");
  await page.getByLabel("Work email").fill(recipient);
  await page.getByLabel("Password",{exact:true}).fill("Example-Invite-Password-4!");
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page.getByRole("status").filter({hasText:"Check your email"})).toBeVisible();
  await page.goto(await mailLink(recipient,"signup"));
  await expect(page.getByRole("heading",{name:"Accept your invitation"})).toBeVisible();
  await page.getByRole("button",{name:"Join company"}).click();
  await expect(page.getByRole("heading",{name:"Company onboarding"})).toBeVisible();
  await page.goto(link);
  await page.getByRole("button",{name:"Join company"}).click();
  await expect(page.getByRole("heading",{name:"Invitation unavailable"})).toBeVisible();
});
