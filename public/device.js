import { Wllama } from "https://cdn.jsdelivr.net/npm/@wllama/wllama@2.4.0/esm/index.min.js";
import {
  pipeline,
  env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js";
import { people } from "./people.js";
import { cast } from "./cast.js";
const url =
  "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_0.gguf";
const wasm =
  "https://cdn.jsdelivr.net/npm/@wllama/wllama@2.4.0/esm/single-thread/wllama.wasm";
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/";
let llm, asr;
async function download(progress) {
  const cache = await window.caches?.open("qwen-voice-v1").catch(() => null);

  const size = 428730208;
  const chunks = [];
  let current = 0,
    loaded = 0;
  async function worker() {
    while (current < size) {
      const start = current,
        end = Math.min(start + 16000000, size);
      current = end;
      const key = url + "?part=" + start;
      let blob = await (await cache?.match(key))?.blob();
      if (!blob) {
        const r = await fetch(url, {
          headers: { Range: "bytes=" + start + "-" + (end - 1) },
          signal: AbortSignal.timeout(150000),
        });
        if (r.status !== 206) throw Error("range " + r.status);
        blob = await r.blob();
        if (blob.size !== end - start) throw Error("size");
        await cache?.put(key, new Response(blob)).catch(() => {});
      }
      chunks[start / 16000000] = blob;
      loaded += blob.size;
      progress("對話模型 " + Math.floor((100 * loaded) / size) + "%");
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  const file = new Blob(chunks);

  return file;
}
export async function init(progress) {
  if (!llm) {
    const model = await download(progress);
    progress("啟動對話模型");
    const engine = new Wllama({ "single-thread/wllama.wasm": wasm });
    await engine.loadModel([model], { n_threads: 1, n_ctx: 768, n_batch: 64 });
    llm = engine;
  }
  progress("準備中文辨識");
  asr ??= await pipeline(
    "automatic-speech-recognition",
    "Xenova/whisper-tiny",
    { dtype: "q8", device: "wasm" },
  );
}
export async function hear(audio) {
  const input = Float32Array.from(audio, (x) => x / 32768);
  return (
    await asr(input, {
      language: "chinese",
      task: "transcribe",
      max_new_tokens: 80,
    })
  ).text.trim();
}
export async function answer(id, history, signal) {
  const p = people[id];
  const chat = (role, text) =>
    "<|im_start|>" + role + "\n" + text.replaceAll("<|", "") + "<|im_end|>\n";
  let prompt = chat(
    "system",
    "你正在扮演" +
      p.name +
      "，語氣" +
      cast.get(p.name).title +
      "，熟悉" +
      p.topic +
      "。這是虛構的角色電話。請直接回答對方的問題，用一句簡短的繁體中文。不要自我介紹，不要索取個資。" +
      (id === 0 ? "從北極馴鹿或雪橇的角度談聖誕心願。" : "用生活比喻解釋。"),
  );
  prompt +=
    chat("user", "你好，你是誰？") +
    chat("assistant", "我是" + p.name + "的模擬角色。" + p.question);
  history
    .slice(-5)
    .forEach(
      (s, i) => (prompt += chat(i % 2 ? "assistant" : "user", s.slice(0, 90))),
    );
  const response = await llm.createCompletion(
    prompt + "<|im_start|>assistant\n",
    {
      nPredict: 48,
      stopTokens: [151645, 151643],
      abortSignal: signal,
      useCache: true,
      sampling: { temp: 0.32, penalty_repeat: 1.15, penalty_last_n: 48 },
    },
  );
  const text = response.trim();
  if (
    !text ||
    /(.{1,8})\1{3,}/u.test(text) ||
    (/我叫|我的名字是/.test(text) && !text.includes(p.name))
  ) {
    return "抱歉，我沒聽清楚。可以換個說法再說一次嗎？";
  }
  return text.match(/^[\s\S]*?[。！？](?:[^。！？]*[。！？])?/)?.[0] || text;
}
