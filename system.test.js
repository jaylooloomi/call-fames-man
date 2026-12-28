import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import twilio from "twilio";
import { people } from "./public/people.js";
import { setTimeout as sleep } from "node:timers/promises";
const base = "http://127.0.0.1:3139";
test("catalog, phone webhook and browser", async (t) => {
  const server = spawn(process.execPath, ["server.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: "3139",
      OPENAI_API_KEY: "",
      TWILIO_AUTH_TOKEN: "test",
      TWILIO_ACCOUNT_SID: "test",
      CALL_PIN: "test",
      FROM_NUMBER: "test",
      TO_NUMBER: "test",
      PUBLIC_URL: base,
    },
  });
  t.after(() => server.kill());
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await sleep(100);
    }
  }
  const post = (path, obj) =>
    fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(obj),
    });
  assert.equal(new Set(people.map((p) => p.name)).size, 101);
  assert.equal((await post("/dial", { id: 1, pin: "wrong" })).status, 403);
  assert.equal(
    (await post("/chat", { id: 101, history: ["a", "b"] })).status,
    400,
  );
  for (const [id, p] of people.entries()) {
    const url = base + "/voice/" + id;
    const data = { CallSid: "call" + id };
    const call = async () =>
      fetch(url, {
        method: "POST",
        body: new URLSearchParams(data),
        headers: {
          "X-Twilio-Signature": twilio.getExpectedTwilioSignature(
            "test",
            url,
            data,
          ),
        },
      });
    assert.equal(
      (await fetch(url, { method: "POST", body: new URLSearchParams(data) }))
        .status,
      403,
    );
    assert.ok((await (await call()).text()).includes(p.question));
    data.SpeechResult = "你是誰";
    assert.ok((await (await call()).text()).includes(p.topic));
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 780 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.addInitScript(() => {
    window.spoken = [];
    speechSynthesis.speak = (u) => window.spoken.push(u.text);
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: "你是誰" }]] });
        this.onend();
      }
    };
  });
  await page.goto(base);
  const click = (s) => page.getByText(s, { exact: true }).click();
  await page.waitForSelector("#grid button");
  assert.equal(await page.locator("#grid button").count(), 100);
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.click("#start");
  await click("10 秒後");
  await click("掛斷");
  await page.click("#close");
  await click("科學");
  assert.equal(await page.locator("#grid button").count(), 10);
  await page.fill("#search", "牛頓");
  await page.click("#grid button");
  await click("立即來電");
  await page.click("#controls button");
  await page.fill("form input", "你是誰");
  await page.press("form input", "Enter");
  await page.waitForSelector("#log p:nth-child(3)");
  assert.match(await page.innerText("#log"), /萬有引力/);
  await click("掛斷");
  await page.click("#close");
  await page.setViewportSize({ width: 1350, height: 900 });
  await page.click("#start");
  await click("立即來電");
  await page.click("#controls button");
  assert.match(await page.innerText("#log"), /聖誕老人/);
  await page.click("#controls button:last-child");
  await page.waitForSelector("#log p:nth-child(3)");
  assert.match(await page.evaluate(() => window.spoken.at(-1)), /北極工坊/);
  const responses = [];
  for (let i = 0; i < 10; i++) {
    await page.fill("form input", "平安");
    await page.press("form input", "Enter");
    responses.push(await page.locator("#log p").last().innerText());
  }
  assert.equal(new Set(responses.slice(-3)).size, 3);
  const calls = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" || r.url().endsWith("/config"))
      calls.push(r.url());
  });
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto(base + "/?sandbox=1");
  for (const value of ["busy", "missed", "fail", "ok"]) {
    await page.selectOption("#scenario", value);
    await page
      .locator(value === "ok" ? "#grid button" : "#start")
      .first()
      .click();
    await click("模擬外撥");
    if (value === "busy" || value === "missed") {
      await page
        .locator("#status")
        .filter({ hasText: value === "busy" ? "對方忙線" : "未接來電" })
        .waitFor({ timeout: 8500 });
    } else {
      await click("☎ 接聽");
      assert.equal(await page.getByText("🎙 麥克風").isVisible(), false);
      await click("模擬說話");
      if (value === "fail") {
        await page.waitForSelector("#note:text('模擬連線失敗')");
        assert.equal(await page.inputValue("form input"), "聖誕快樂");
        await click("送出");
      }
      await page.waitForSelector("#log p:nth-child(3)");
      assert.match(
        await page.innerText("#log"),
        value === "ok" ? /相對論/ : /雪橇/,
      );
      await click("掛斷");
    }
    await page.click("#close");
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(errors, []);
});
test("AI request and provider response via mock", async (t) => {
  const mock = `
 globalThis.fetch=async(url,opts)=>{
 const data=JSON.parse(opts.body)
 if(!data.messages[0].content.includes("愛因斯坦")||data.messages.at(-1).content!=="時間")throw Error()
 return Response.json({choices:[{message:{content:"模擬答案"}}]})
 }
 await import('./server.js')`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", mock], {
    env: { ...process.env, PORT: "3140", OPENAI_API_KEY: "mock" },
  });
  t.after(() => child.kill());
  for (let i = 0; i < 50; i++) {
    try {
      await fetch("http://127.0.0.1:3140");
      break;
    } catch {
      await sleep(100);
    }
  }
  const r = await fetch("http://127.0.0.1:3140/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, history: ["你好", "時間"] }),
  });
  assert.deepEqual(await r.json(), { answer: "模擬答案" });
});

import { cast, preferred } from "./public/cast.js";
test("all characters have distinct directions and Mandarin voice fallback", () => {
  assert.equal(cast.size, people.length);
  const male = { name: "Microsoft YunJhe", lang: "zh-TW" },
    female = { name: "Mei-Jia", lang: "zh-TW" },
    english = { name: "Aaron", lang: "en-US" };
  for (const p of people) {
    const role = cast.get(p.name);
    assert.ok(
      role.title &&
        role.rate >= 0.8 &&
        role.rate <= 1.15 &&
        role.pitch >= 0.8 &&
        role.pitch <= 1.15,
    );
    assert.equal(
      preferred([english, female, male], role),
      role.register === "F" ? female : male,
    );
    assert.equal(preferred([english], role), undefined);
    assert.equal(preferred([female], role), female);
  }
  assert.equal(
    new Set([...cast.values()].map((r) => [r.rate, r.pitch].join())).size,
    101,
  );
});

import { spokenReply } from "./public/spoken-reply.js";
test("public calls reject repeated text and conflicting introductions", () => {
  for (const bad of [
    "我的名字叫冰川，是一個無聲的角色。",
    "大家好，我是來來來來來來來。",
    "我叫張三。",
  ]) {
    assert.match(spokenReply(bad, "聖誕老人"), /再說一次/);
  }
  assert.equal(
    spokenReply("我是聖誕老人。想去哪裡？", "聖誕老人"),
    "我是聖誕老人。想去哪裡？",
  );
});
