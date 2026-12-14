// Run against a local build. Only the example video and thumbnail are public reads.
// Every app request, including all account and engagement changes, uses fixtures.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const dir = process.env.CAPTURE_DIR;
if (dir) await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  const base = "https://colegottdank.com";
  const { video } = await (await page.request.get(base + "/api/videos/246")).json();
  const media = new Map();
  for (const path of [video.url, video.thumbUrl]) {
    assert(path.startsWith("/api/media/"));
    const response = await page.request.get(base + path, { failOnStatusCode: true });
    media.set(path, { body: await response.body(), contentType: response.headers()["content-type"] });
  }
  video.user.avatarUrl = "/icon-192.png";
  const videos = [video, { ...video, id: 247 }, { ...video, id: 248 }];
  const user = { ...video.user, id: 5000, username: "preview", name: "Preview", followers: 1, following: 1, videos: 0, likes: 0, bio: "", canUpload: false };
  let signedIn = false, reject = true, read = false;
  const writes = [];
  await page.route("**/api/**", route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (media.has(path)) return route.fulfill(media.get(path));
    if (req.method() !== "GET") writes.push(req.method() + " " + path);
    const ok = json => route.fulfill({ json });
    if (path === "/api/auth/me") return ok({ user: signedIn ? user : null });
    if (path === "/api/auth/logout") { signedIn = false; return ok({ok:true}); }
    if (path === "/api/auth/login" || path === "/api/auth/signup") {
      if (reject) { reject = false; return route.fulfill({status:401,json:{error:"Invalid"}}); }
      signedIn = true;
      return ok({ user });
    }
    if (path === "/api/notifications/read") { read = true; return ok({ok:true}); }
    if (path === "/api/notifications") return ok({ unread: read ? 0 : 1, notifications: [{id:1,type:"like",read,text:"Liked a video",createdAt:new Date().toISOString()}] });
    if (path.endsWith("/comments") && req.method() === "POST") return ok({ comment:{...req.postDataJSON(),id:1,user,likes:0,createdAt:new Date().toISOString()} });
    if (path.startsWith("/api/users/") && !path.endsWith("/videos")) return ok({user:path.endsWith("/preview") ? user : {...user,...video.user}, followers:2});
    return ok({ videos, video, nextCursor:null, users:[], sounds:[], hashtags:[], comments:[], likes:1, saves:1 });
  });
  const btn = name => page.getByRole("button", { name, exact:true });
  const sheet = page.getByRole("dialog");
  const active = page.locator(".feed>div:not([inert])");
  const shot = async name => {
    if (dir) await page.screenshot({ path: dir + "/" + name + ".png" });
  };
  const ready = async () => {
    await sheet.waitFor();
    await page.waitForFunction(() => {
      const el = document.querySelector(".auth-sheet");
      return el && el.getBoundingClientRect().bottom <= el.parentElement.getBoundingClientRect().bottom + .5;
    });
    const panel = await sheet.boundingBox(), phone = await page.locator(".app-screen").boundingBox();
    assert(panel.x >= phone.x - 1 && panel.x + panel.width <= phone.x + phone.width + 1);
    assert(panel.y >= phone.y - 1 && panel.y + panel.height <= phone.y + phone.height + 1);
  };
  await page.goto("http://127.0.0.1:" + (process.env.PORT || 3140));
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".clip-title")).opacity) > .95);
  await shot("highlight");
  await btn("Me").click();
  await ready();
  await shot("login");
  await btn("Sign up").click();
  await page.getByLabel("Display name").fill("Preview");
  await btn("Sign up").click();
  await sheet.getByRole("alert").waitFor();
  await page.keyboard.press("Escape");
  await sheet.waitFor({state:"detached"});
  for (const [width,height] of [[320,568],[844,390],[390,844]]) {
    await page.setViewportSize({width,height});
    await btn("About Cole").waitFor();
    await btn("Create").click();
    await ready();
    await btn("Sign up").click();
    await ready();
    await shot("signup-" + width);
    await btn("Close").click();
    await sheet.waitFor({state:"detached"});
  }
  console.log("Login containment, signup validation, Escape and mobile close passed");
  await active.getByRole("button",{name:/Comments,/}).click();
  await page.getByPlaceholder("Add a comment...").click();
  await ready();
  await btn("Close").click();
  await sheet.waitFor({state:"detached"});
  await btn("Close comments").click();
  await btn("Me").click();
  await ready();
  await page.getByLabel("Username").fill("@preview");
  await page.getByPlaceholder("Password").fill("local-fixture");
  await btn("Show password").click();
  await btn("Hide password").click();
  await btn("Log in").click();
  await page.getByText("Wrong username or password.").waitFor();
  await page.getByPlaceholder("Password").press("Enter");
  await btn("Edit profile").waitFor();
  await btn("Saved").click();
  await btn("Liked").click();
  await btn("Home").click();
  await active.getByRole("button",{name:/Like,/}).click();
  await active.getByRole("button",{name:/Save,/}).click();
  await active.getByRole("button",{name:/Comments,/}).click();
  await page.getByPlaceholder("Add a comment...").fill("Local test");
  await btn("Post comment").click();
  await page.getByText("Local test").waitFor();
  await btn("Close comments").click();
  await active.getByRole("button",{name:"Follow",exact:true}).click();
  await active.getByRole("button",{name:"Unfollow"}).waitFor();
  await active.getByRole("button",{name:"Share"}).click();
  await btn("Close share").click();
  await btn("Following").click();
  await active.locator("video").waitFor();
  await btn("For You").click();
  await page.getByText("Inbox",{exact:true}).click();
  await btn("Mark all read").click();
  await btn("Home").click();
  await btn("Create").click();
  await page.getByText("Unlock uploads").waitFor();
  await btn("Close").click();
  console.log("Login retry, Me, likes, saves, comments, following, inbox and upload gate passed");
  await active.locator("video").click({delay:650});
  await page.getByText("Playback speed",{exact:true}).click();
  await btn("1.5x").click();
  await page.waitForFunction(()=>document.querySelector("video")?.playbackRate===1.5);
  await btn("Discover").click();
  await page.getByPlaceholder("Search").fill("puppy");
  await page.locator("button.group").first().click();
  await btn("Close video").waitFor();
  const preview = page.locator(".animate-tab-overlay video").last();
  await preview.click();
  assert(await preview.evaluate(v=>v.paused));
  await btn("Close video").click();
  await btn("Home").click();
  await btn("Me").click();
  await btn("Profile options").click();
  await btn("Viewing settings").click();
  await page.getByRole("checkbox").uncheck();
  await btn("Close settings").click();
  await btn("Profile options").click();
  await btn("Watch history").click();
  await page.getByText("History is paused.").waitFor();
  await btn("Clear all").click();
  await page.getByText("No videos in your history.").waitFor();
  await btn("Close history").click();
  await btn("Profile options").click();
  await btn("Log out").click();
  await page.waitForFunction(()=>!document.querySelector(".auth-sheet") && document.querySelector(".feed>div:not([inert]) video"));
  await btn("Inbox").click();
  await ready();
  await btn("Sign up").click();
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Display name").fill("Local test");
  await page.getByPlaceholder("8 or more characters").fill("local-fixture");
  await btn("Sign up").click();
  await page.getByText("Notifications",{exact:true}).waitFor();
  assert(read);
  for (const action of ["like","save","comments","follow","logout","signup"]) assert(writes.some(s=>s.endsWith("/"+action)),action);
  assert.deepEqual(errors,[]);
  console.log("Search, video pause, logout, signup and inbox resume passed");
} finally {
  await browser.close();
}
