import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths =
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const base =
  "https://huggingface.co/csukuangfj/icefall-tts-aishell3-vits-low-2024-04-06/resolve/main/";
async function load(file) {
  const url = base + file;
  const cache = await window.caches?.open("voice-tts-v1").catch(() => null);
  const cached = await cache?.match(url);
  if (cached) return cached;
  const r = await fetch(url);
  if (!r.ok) throw Error("speech download");
  await cache?.put(url, r.clone()).catch(() => {});
  return r;
}
async function setup() {
  const [tokens, lexicon, model] = await Promise.all(
    ["data/tokens.txt", "data/lexicon.txt", "exp/vits-epoch-960.onnx"].map(
      load,
    ),
  );
  const ids = new Map(
    (await tokens.text())
      .trim()
      .split("\n")
      .map((row) => row.split(" ")),
  );
  const dict = new Map();
  for (const row of (await lexicon.text()).trim().split("\n")) {
    const [word, ...parts] = row.trim().split(/\s+/);
    if (word.length === 1)
      dict.set(
        word,
        parts.map((v) => Number(ids.get(v))),
      );
  }
  const engine = await ort.InferenceSession.create(await model.arrayBuffer(), {
    executionProviders: ["wasm"],
  });
  return { engine, dict };
}
let ready;
export async function speak(text, role) {
  ready ??= setup().catch((e) => {
    ready = null;
    throw e;
  });
  const { engine, dict } = await ready;
  const tokens = [0];
  for (const ch of text.slice(0, 110)) tokens.push(...(dict.get(ch) || [2]));
  tokens.push(1);
  const number = (x) => new ort.Tensor("float32", Float32Array.of(x), [1]);
  const integer = (x) =>
    new ort.Tensor("int64", BigInt64Array.of(BigInt(x)), [1]);
  const { audio } = await engine.run({
    tokens: new ort.Tensor("int64", BigInt64Array.from(tokens, BigInt), [
      1,
      tokens.length,
    ]),
    tokens_lens: integer(tokens.length),
    noise_scale: number(0.6),
    noise_scale_dur: number(0.8),
    alpha: number(1 / role.rate),
    speaker: integer(role.register === "M" ? 10 : 6),
  });
  return audio.data;
}
