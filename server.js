import { cast } from "./public/cast.js";
import express from "express";
import twilio from "twilio";
import { people } from "./public/people.js";
const env = process.env;
const app = express();
app.use(
  express.json({ limit: "24kb" }),
  express.urlencoded({ extended: false }),
);
app.use(express.static("public"));
const phone = [
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "FROM_NUMBER",
  "TO_NUMBER",
  "PUBLIC_URL",
  "CALL_PIN",
].every((k) => env[k]);
app.get("/config", (req, res) => res.json({ ai: !!env.OPENAI_API_KEY, phone }));
function opening(p) {
  return "你好！我是" + p.name + "的模擬角色。" + p.question;
}
async function reply(p, history) {
  const input = history.at(-1).content;
  if (!env.OPENAI_API_KEY) {
    if (/再說|重複/.test(input)) return p.question;
    if (/你是誰|主題/.test(input))
      return (
        "我是" +
        p.name +
        "的模擬角色。今天的主題是" +
        p.topic +
        "。" +
        p.question
      );
    return [
      "你提到「" + input.slice(0, 30) + "」。能說說為什麼嗎？",
      "如果換個角度思考，你會改變答案嗎？",
      "回到今天的主題，" + p.question,
    ][Math.floor((history.length - 1) / 2) % 3];
  }
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "Bearer " + env.OPENAI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.MODEL || "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content: `你是明確標示的虛構電話角色，靈感來自${p.name}，以${p.topic}與公開生平為背景，語調為「${cast.get(p.name).title}」，運用人物特有的比喻和語氣。用自然繁體中文回答對方，六十字內。不要冒充本人、杜撰引言或索取個資。聖誕老人要溫暖童趣。`,
        },
        ...history,
      ],
    }),
  });
  if (!r.ok) throw Error();
  return (await r.json()).choices[0].message.content.trim();
}
let budget = 0;
setInterval(() => (budget = 0), 60000).unref();
app.post("/chat", async (req, res) => {
  const { id, history } = req.body || {};
  if (
    !Number.isInteger(id) ||
    !people[id] ||
    !Array.isArray(history) ||
    history.length < 2 ||
    history.length > 12 ||
    history.length % 2 ||
    history.some((s) => typeof s !== "string" || !s.trim() || s.length > 800)
  )
    return res.sendStatus(400);
  if (++budget > 40) return res.sendStatus(429);
  try {
    res.json({
      answer: await reply(
        people[id],
        history.map((content, i) => ({
          role: i % 2 ? "user" : "assistant",
          content,
        })),
      ),
    });
  } catch {
    res.sendStatus(502);
  }
});
let next = 0;
app.post("/dial", async (req, res) => {
  if (
    !phone ||
    !Number.isInteger(req.body?.id) ||
    !people[req.body.id] ||
    req.body.pin !== env.CALL_PIN
  )
    return res.sendStatus(403);
  if (Date.now() < next) return res.sendStatus(429);
  next = Date.now() + 60000;
  try {
    await twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN).calls.create({
      to: env.TO_NUMBER,
      from: env.FROM_NUMBER,
      url: env.PUBLIC_URL + "/voice/" + req.body.id,
      timeLimit: 180,
    });
    res.sendStatus(202);
  } catch {
    res.sendStatus(502);
  }
});
const sessions = new Map();
app.post("/voice/:id", async (req, res) => {
  const p = people[Number(req.params.id)];
  if (
    !phone ||
    !p ||
    !twilio.validateRequest(
      env.TWILIO_AUTH_TOKEN,
      req.get("X-Twilio-Signature") || "",
      env.PUBLIC_URL + req.originalUrl,
      req.body,
    )
  )
    return res.sendStatus(403);
  const key = req.body.CallSid;
  const v = new twilio.twiml.VoiceResponse();
  let h = sessions.get(key);
  if (!h) {
    h = [{ role: "assistant", content: opening(p) }];
    sessions.set(key, h);
    setTimeout(() => sessions.delete(key), 240000).unref();
  } else if (req.body.SpeechResult) {
    h.push({ role: "user", content: req.body.SpeechResult });
    try {
      h.push({ role: "assistant", content: await reply(p, h.slice(-12)) });
    } catch {
      v.say({ language: "zh-TW" }, "連線異常，請稍後再試。");
      v.hangup();
      return res.type("xml").send(v.toString());
    }
  }
  const role = cast.get(p.name);
  v.gather({
    input: "speech",
    action: req.originalUrl,
    language: "zh-TW",
    speechTimeout: "auto",
  })
    .say({
      voice: "Google.cmn-TW-Standard-" + (role.register === "F" ? "A" : "B"),
      language: "cmn-TW",
    })
    .prosody(
      {
        rate: Math.round(role.rate * 100) + "%",
        pitch:
          (role.pitch >= 1 ? "+" : "") +
          Math.round((role.pitch - 1) * 100) +
          "%",
      },
      h.at(-1).content,
    );
  v.hangup();
  res.type("xml").send(v.toString());
});
app.listen(env.PORT || 3000);
