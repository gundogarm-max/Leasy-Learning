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

test("local media studio records synthetic screen video, reviews, downloads and discards without upload",async({page})=>{
  // Synthetic canvas frames, not a real camera, microphone, screen or customer data.
  await page.addInitScript(()=>{
    const state={calls:0,deny:true,tracks:[] as MediaStreamTrack[]};
    Object.defineProperty(window,"__localCaptureTest",{value:state});
    const capture=async()=>{
      state.calls++;
      if(state.deny)throw new DOMException("Test permission denial","NotAllowedError");
      const canvas=document.createElement("canvas");canvas.width=320;canvas.height=180;
      const ctx=canvas.getContext("2d")!;
      ctx.fillStyle="#061139";ctx.fillRect(0,0,320,180);
      const stream=canvas.captureStream(15);state.tracks.push(...stream.getTracks());
      let i=0;
      const timer=setInterval(()=>{
        if(stream.getTracks().every(t=>t.readyState==="ended")){clearInterval(timer);return;}
        ctx.fillStyle=i++%2?"#7945f5":"#061139";ctx.fillRect(0,0,320,180);
      },50);
      return stream;
    };
    Object.defineProperty(navigator.mediaDevices,"getDisplayMedia",{configurable:true,value:capture});
    Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:capture});
  });
  const writes:string[]=[];
  page.on("request",req=>{if(["POST","PUT","PATCH"].includes(req.method())&&!req.url().includes("127.0.0.1"))writes.push(req.url());});
  await page.setViewportSize({width:320,height:800});await page.goto("/demo/record");
  await expect(page.getByRole("heading",{name:"Create training video"})).toBeVisible();
  await expect(page.getByRole("button",{name:/Record screen/})).toBeDisabled();
  expect(await page.evaluate(()=>(window as unknown as {__localCaptureTest:{calls:number}}).__localCaptureTest.calls)).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByLabel(/I have permission to record/).check();
  await page.getByRole("button",{name:/Record screen/}).click();
  await expect(page.getByRole("alert")).toContainText("Permission was not granted");
  await page.evaluate(()=>{(window as unknown as {__localCaptureTest:{deny:boolean}}).__localCaptureTest.deny=false;});
  await page.getByRole("button",{name:/Record screen/}).click();
  await expect(page.getByText(/Recording active/)).toBeVisible();
  await expect(page.getByLabel("Live recording preview")).toBeVisible();
  await page.waitForTimeout(1300);
  await page.getByRole("button",{name:"Stop recording"}).click();
  await expect(page.getByRole("heading",{name:"Review local video"})).toBeVisible();
  expect(await page.evaluate(()=>(window as unknown as {__localCaptureTest:{tracks:MediaStreamTrack[]}}).__localCaptureTest.tracks.every(t=>t.readyState==="ended"))).toBe(true);
  expect(await page.getByLabel("Local video preview").getAttribute("src")).toMatch(/^blob:/);
  const downloadPromise=page.waitForEvent("download");
  await page.getByRole("link",{name:"Download video"}).click();
  const download=await downloadPromise;
  const path=await download.path();expect(path).toBeTruthy();
  await page.getByRole("button",{name:"Discard preview"}).click();
  await expect(page.getByRole("heading",{name:"Review local video"})).toHaveCount(0);
  // Playwright selects a real synthetic video downloaded above; no fixture or remote asset.
  const buffer=await import("node:fs/promises").then(fs=>fs.readFile(path!));
  await page.locator('input[type="file"]').setInputFiles({name:download.suggestedFilename(),mimeType:download.suggestedFilename().endsWith(".mp4")?"video/mp4":"video/webm",buffer});
  await expect(page.getByRole("heading",{name:"Review local video"})).toBeVisible();
  await page.getByRole("button",{name:"Discard preview"}).click();
  await page.locator('input[type="file"]').setInputFiles({name:"bad.txt",mimeType:"text/plain",buffer:Buffer.from("not a video")});
  await expect(page.getByRole("alert")).toContainText("Choose an MP4");
  await page.getByRole("button",{name:/Record camera/}).click();
  await expect(page.getByText(/Recording active/)).toBeVisible();
  await page.getByRole("button",{name:"Discard recording"}).click();
  await expect(page.getByText("Recording discarded.",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as unknown as {__localCaptureTest:{tracks:MediaStreamTrack[]}}).__localCaptureTest.tracks.every(t=>t.readyState==="ended"))).toBe(true);
  expect(writes).toEqual([]);
  await page.setViewportSize({width:1280,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
});
