import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve, join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
const base = process.env.BASE_URL || "http://localhost:3000";
const dir = mkdtempSync(join(tmpdir(), "voice-test-"));
const sample = join(dir, "sample.wav");
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-i",
  resolve(process.env.SAMPLE || "models/asr/test_wavs/0.wav"),
  "-af",
  "apad=pad_dur=2",
  "-ar",
  "48000",
  "-ac",
  "1",
  sample,
]);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture=" + sample,
  ],
});
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const errors = [],
    paths = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/api/")) console.log(r.status(), r.url());
  });
  page.on("request", (r) => paths.push(new URL(r.url()).pathname));
  await page.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (options) =>
      (window.testStream = await get(options));
  });
  await page.goto(base + "/?sandbox=voice");
  for (const selector of ["#start", "#grid button"]) {
    await page.locator(selector).first().tap();
    await page.getByText("開啟麥克風對話", { exact: true }).tap();
    await page.waitForSelector("#log p");
    await page.tap("#controls button:last-child");
    await page.waitForSelector("#log p:nth-child(3)", { timeout: 40000 });
    console.log(await page.innerText("#log"));
    await page.waitForFunction(
      () => document.querySelector("#status").textContent.includes("正在聽"),
      null,
      { timeout: 35000 },
    );
    await page.getByText("暫停收音", { exact: true }).tap();
    assert.equal(
      await page.evaluate(() => testStream.getAudioTracks()[0].enabled),
      false,
    );
    await page.getByText("繼續收音", { exact: true }).tap();
    await page.tap("#end");
    assert.equal(await page.evaluate(() => testStream.active), false);
    await page.tap("#close");
  }
  assert(!paths.includes("/dial"));
  assert(paths.includes("/api/hear") && paths.includes("/api/answer"));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  rmSync(dir, { recursive: true });
}
