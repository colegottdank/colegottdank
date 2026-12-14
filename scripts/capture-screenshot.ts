// Run against npm run dev, or set CAPTURE_URL to a running local build.
// --sample uses a fixed public clip for repeatable comparisons without local D1/R2.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const base = process.env.CAPTURE_URL ?? "http://localhost:3005";
const dir = process.env.CAPTURE_DIR ?? join("screenshots", new Date().toISOString().replace(/:/g, "-"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await mkdir(dir, { recursive: true });
  if (process.argv.includes("--sample")) {
    const origin = "https://colegottdank.com";
    const response = await page.request.get(origin + "/api/videos/246", { failOnStatusCode: true });
    const { video } = await response.json();
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/feed") return route.fulfill({ json: { videos: [video], nextCursor: null } });
      if (path === video.url || path === video.thumbUrl) {
        return route.fulfill({ response: await route.fetch({ url: origin + path }) });
      }
      return route.fulfill({ json: { user: null } });
    });
  }

  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (document.querySelector("video")?.readyState ?? 0) >= 2);
  await page.evaluate(async () => {
    const video = document.querySelector("video")!;
    video.pause();
    await new Promise<void>(resolve => {
      video.addEventListener("seeked", () => resolve(), { once: true });
      video.currentTime = Math.min(video.duration / 2, 1);
    });
    await document.fonts.ready;
  });

  for (const [name, width, height] of [
    ["desktop", 1440, 900], ["laptop", 1280, 720], ["small", 320, 568],
    ["landscape", 844, 390], ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.locator(width >= 840 && height >= 540 ? ".phone" : ".about-link").waitFor();
    await page.evaluate(async () => {
      const src = document.querySelector("video")?.poster;
      if (src) {
        const image = new Image();
        image.src = src;
        await image.decode().catch(() => {});
      }
    });
    await page.screenshot({ path: join(dir, name + ".png"), animations: "disabled" });
    if (name === "mobile") {
      await page.getByRole("button", { name: "About Cole" }).click();
      await page.getByRole("dialog").waitFor();
      await page.screenshot({ path: join(dir, "about.png") });
      await page.keyboard.press("Escape");
    }
  }
  console.log("Screenshots saved in", dir);
} finally {
  await browser.close();
}
