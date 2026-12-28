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
const device = process.env.DEVICE === "1";
const browser = await chromium.launchPersistentContext(
  process.env.PROFILE || "",
  {
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--use-file-for-fake-audio-capture=" + sample,
    ],
  },
);
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 180));
  });
  const errors = [],
    paths = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith(base + "/api/")) console.log(r.status(), r.url());
  });
  const posts = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.origin === new URL(base).origin) paths.push(url.pathname);
    if (r.method() === "POST") posts.push(url.origin);
  });
  await page.addInitScript(() => {
    window.played = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.getChannelData(0).some((x) => Math.abs(x) > 0.001))
        window.played++;
      return start.apply(this, args);
    };
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (options) =>
      (window.testStream = await get(options));
  });
  if (device) await page.route(base + "/**", (route) => route.continue());
  await page.goto(base + "/?sandbox=voice");
  for (const selector of ["#start", "#grid button"]) {
    const before = await page.evaluate(() => window.played);
    await page.locator(selector).first().tap();
    if (device && selector === "#start") {
      await page.getByText("載入 AI", { exact: true }).tap();
      await page.waitForFunction(
        () =>
          /開啟麥克風對話|重新載入/.test(
            document.querySelector("#controls").innerText,
          ),
        null,
        { timeout: 600000 },
      );
    }
    await page.getByText("開啟麥克風對話", { exact: true }).tap();
    await page.waitForSelector("#log p");
    if (!device) await page.tap("#controls button:last-child");
    await page.waitForSelector("#log p:nth-child(3)", { timeout: 200000 });
    console.log(await page.innerText("#log"));
    await page.waitForFunction(
      () => document.querySelector("#status").textContent.includes("正在聽"),
      null,
      { timeout: 35000 },
    );
    if (
      device &&
      !(await page.evaluate(() => speechSynthesis.getVoices().length))
    ) {
      const count = await page.evaluate(() => window.played);
      console.log("Audio buffers played", count - before);
      assert.equal(count - before, 2);
    }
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
  if (device) {
    assert(!paths.some((p) => p.startsWith("/api/")));
    assert.deepEqual(posts, []);
  } else assert(paths.includes("/api/hear") && paths.includes("/api/answer"));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  rmSync(dir, { recursive: true });
}
