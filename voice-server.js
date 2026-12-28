import express from "express";
import { getLlama, LlamaChatSession } from "node-llama-cpp";
import sherpa from "sherpa-onnx-node";
import * as OpenCC from "opencc-js";
import { people } from "./public/people.js";
import { cast } from "./public/cast.js";

const traditional = OpenCC.Converter({ from: "cn", to: "tw" });
const simplified = OpenCC.Converter({ from: "tw", to: "cn" });
const llama = await getLlama({ gpu: false, build: "never" });
const model = await llama.loadModel({ modelPath: "models/qwen.gguf" });
const context = await model.createContext({ contextSize: 2048, threads: 4 });
const asr = new sherpa.OfflineRecognizer({
  modelConfig: {
    paraformer: { model: "models/asr/model.int8.onnx" },
    tokens: "models/asr/tokens.txt",
    numThreads: 2,
  },
});
const tts = new sherpa.OfflineTts({
  model: {
    vits: {
      model: "models/tts/model.onnx",
      lexicon: "models/tts/lexicon.txt",
      tokens: "models/tts/tokens.txt",
    },
    numThreads: 2,
  },
});
const app = express();
app.use(express.static("public", { maxAge: 0 }));
app.get("/config", (_, res) =>
  res.json({ voice: true, phone: false, ai: false }),
);
// This sandbox registers no telephony or external API routes.
let busy = false;
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.get("X-Sandbox") !== "voice") return res.sendStatus(403);
  next();
});
app.post(
  "/api/hear",
  express.raw({ type: "application/octet-stream", limit: "512kb" }),
  async (req, res) => {
    const bytes = req.body;
    if (!Buffer.isBuffer(bytes) || bytes.length < 3200 || bytes.length % 2)
      return res.sendStatus(400);
    const samples = new Float32Array(bytes.length / 2);
    for (let i = 0; i < samples.length; i++)
      samples[i] = bytes.readInt16LE(i * 2) / 32768;
    const stream = asr.createStream();
    stream.acceptWaveform({ sampleRate: 16000, samples });
    const result = await asr.decodeAsync(stream);
    res.json({ text: traditional(result.text.trim()) });
  },
);
app.use(express.json({ limit: "16kb" }));
app.post("/api/answer", async (req, res) => {
  const { id, history } = req.body || {};
  if (
    !Number.isInteger(id) ||
    !people[id] ||
    !Array.isArray(history) ||
    !history.length ||
    history.length % 2 !== 1 ||
    history.length > 7 ||
    history.some((v) => typeof v !== "string" || !v.trim() || v.length > 500)
  )
    return res.sendStatus(400);
  if (busy) return res.sendStatus(429);
  busy = true;
  const cancel = new AbortController();
  res.once("close", () => cancel.abort());
  const timeout = setTimeout(() => cancel.abort(), 30000);
  let session;
  try {
    const p = people[id];
    const direction =
      id === 0
        ? "你住在北極，和精靈、馴鹿一起準備聖誕禮物。溫暖童趣，不承諾真的送禮。"
        : "用你熟悉的" + p.topic + "舉例，直接回答問題。";
    session = new LlamaChatSession({
      contextSequence: context.getSequence(),
      systemPrompt: `你在電話裡扮演${p.name}，這是虛構的角色遊戲。語氣${cast.get(p.name).title}。${direction}請用繁體中文口語簡短回答，最多兩句，四十字以內。不要自我介紹、不要索取個資、不要寫動作或旁白。`,
    });
    const turns = session.getChatHistory();
    for (let i = 0; i < history.length - 1; i += 2)
      turns.push(
        { type: "user", text: history[i].slice(0, 100) },
        { type: "model", response: [history[i + 1].slice(0, 100)] },
      );
    session.setChatHistory(turns);
    const result = await session.prompt(history.at(-1).slice(0, 300), {
      signal: cancel.signal,
      maxTokens: 72,
      temperature: 0.55,
      repeatPenalty: { penalty: 1.12 },
    });
    const answer =
      traditional(result.trim().replace(/[*#]/g, "")).match(
        /^[\s\S]*?[。！？](?:[^。！？]*[。！？])?/,
      )?.[0] || traditional(result.trim());
    if (!answer) throw Error();
    res.json({ answer });
  } finally {
    clearTimeout(timeout);
    session?.dispose({ disposeSequence: true });
    busy = false;
  }
});
app.post("/api/speak", async (req, res) => {
  const { id, text } = req.body || {};
  if (
    !Number.isInteger(id) ||
    !people[id] ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 240
  )
    return res.sendStatus(400);
  const role = cast.get(people[id].name);
  const sid = role.register === "M" ? 10 : 6;
  const wav = await tts.generateAsync({
    text: simplified(text),
    sid,
    speed: role.rate,
  });
  res
    .type("application/octet-stream")
    .set("X-Rate", String(wav.sampleRate))
    .send(
      Buffer.from(
        wav.samples.buffer,
        wav.samples.byteOffset,
        wav.samples.byteLength,
      ),
    );
});
app.use((err, req, res, next) => {
  if (!res.headersSent) res.sendStatus(err.status || 503);
});
app.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.log("Voice sandbox ready"),
);
