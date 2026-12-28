import { cast } from "./cast.js";
import { styleSpeech, duck } from "./scenes.js";
const $ = (s) => document.querySelector(s);
function pcm(frames, rate) {
  const input = new Float32Array(frames.length * frames[0].length);
  frames.forEach((v, i) => input.set(v, i * v.length));
  const ratio = rate / 16000;
  const out = new Int16Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio),
      b = Math.floor((i + 1) * ratio);
    let sum = 0;
    for (let j = a; j < b; j++) sum += input[j];
    out[i] = 32767 * Math.max(-1, Math.min(1, sum / (b - a)));
  }
  return out;
}
export function startLive(id, p, stop, device) {
  const form = $("form"),
    controls = $("#controls"),
    log = $("#log"),
    note = $("#note"),
    status = $("#status");
  const synth = window.speechSynthesis;
  const controller = new AbortController();
  const signal = controller.signal;
  const ctx = new AudioContext();
  ctx.resume();
  let stream,
    worklet,
    source,
    playing,
    paused = false,
    busy = false,
    listening = false;
  let frames = [],
    speech = 0,
    quiet = 0,
    elapsed = 0,
    skip;
  const history = [];
  const pause = document.createElement("button"),
    next = document.createElement("button");
  pause.textContent = "暫停收音";
  next.textContent = "略過朗讀";
  next.hidden = true;
  controls.append(pause, next);
  form.hidden = false;
  form.elements[0].value = "";
  $("#sound").hidden = true;
  status.textContent = "等待麥克風授權…";
  note.textContent = "建議戴耳機。說完停頓約一秒就會送出。";
  function reset() {
    frames = [];
    speech = quiet = elapsed = 0;
  }
  function listen() {
    if (signal.aborted || busy) return;
    reset();
    listening = !!stream && !paused;
    status.textContent = listening
      ? "● 正在聽，請說話"
      : paused
        ? "收音已暫停"
        : "文字對話";
    duck(listening);
  }
  function release() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    worklet?.disconnect();
    source?.disconnect();
  }
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? "繼續收音" : "暫停收音";
    stream?.getTracks().forEach((track) => (track.enabled = !paused));
    listen();
  };
  next.onclick = () => skip?.();
  function line(text, me = false) {
    const el = document.createElement("p");
    el.textContent = text;
    if (me) el.className = "me";
    log.append(el);
    log.scrollTop = log.scrollHeight;
  }
  async function request(path, data, raw = false) {
    const res = await fetch("/api/" + path, {
      method: "POST",
      headers: {
        "X-Sandbox": "voice",
        "Content-Type": raw ? "application/octet-stream" : "application/json",
      },
      body: raw ? data : JSON.stringify(data),
      signal: AbortSignal.any([signal, AbortSignal.timeout(35000)]),
    });
    if (!res.ok) throw Error("service");
    return res;
  }
  async function talk(text) {
    line(text);
    status.textContent = p.name + " 正在說話";
    next.hidden = false;
    duck(true);
    try {
      const u = synth && new SpeechSynthesisUtterance(text);
      if (u) styleSpeech(u);
      if (u?.voice) {
        try {
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
              synth.cancel();
              reject();
            }, 30000);
            u.onend = () => {
              clearTimeout(timer);
              resolve();
            };
            u.onerror = () => {
              clearTimeout(timer);
              reject();
            };
            skip = () => {
              clearTimeout(timer);
              resolve();
              synth.cancel();
            };
            synth.speak(u);
          });
          return;
        } catch {
          if (signal.aborted) return;
        }
      }

      let skipped = false;
      skip = () => {
        skipped = true;
      };
      let samples, rate;
      if (device) {
        status.textContent = "準備中文朗讀…";
        const { speak } = await import("./offline-speech.js");
        if (skipped || signal.aborted) return;
        samples = await speak(text, cast.get(p.name));
        rate = 8000;
      } else {
        const r = await request("speak", { id, text: text.slice(0, 240) });
        samples = new Float32Array(await r.arrayBuffer());
        rate = Number(r.headers.get("X-Rate"));
      }
      if (skipped || signal.aborted) return;
      status.textContent = p.name + " 正在說話";
      const buffer = ctx.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      playing = ctx.createBufferSource();
      playing.buffer = buffer;
      playing.connect(ctx.destination);
      await new Promise((resolve) => {
        playing.onended = resolve;
        skip = () => {
          playing?.stop();
          resolve();
        };
        playing.start();
      });
    } catch {
      if (!signal.aborted) note.textContent = "朗讀無法播放，請看字幕。";
    } finally {
      skip = null;
      next.hidden = true;
      playing = null;
    }
  }
  async function turn(text, audio) {
    if (busy || signal.aborted) return;
    busy = true;
    listening = false;
    reset();
    try {
      if (audio) {
        status.textContent = "辨識中…";
        text = device
          ? await device.hear(audio)
          : (await (await request("hear", audio, true)).json()).text;
        if (!text) {
          note.textContent = "沒聽清楚，請再說一次。";
          return;
        }
      }
      if (signal.aborted) return;
      line(text, true);
      status.textContent = "思考中…";
      const answer = device
        ? await device.answer(id, [...history, text], signal)
        : (
            await (
              await request("answer", {
                id,
                history: [...history.slice(-6), text],
              })
            ).json()
          ).answer;
      if (signal.aborted) return;
      if (!answer) throw Error("empty answer");
      history.push(text, answer);
      if (history.length > 6) history.splice(0, 2);
      await talk(answer);
    } catch {
      if (!signal.aborted) {
        note.textContent = "連線中斷或服務忙碌，請重試。";
        if (text) form.elements[0].value = text;
      }
    } finally {
      busy = false;
      listen();
    }
  }
  function frame({ data }) {
    if (!listening || signal.aborted || paused) return;
    const dt = data.length / ctx.sampleRate;
    const rms = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length);
    frames.push(data);
    if (rms > 0.012) {
      speech += dt;
      quiet = 0;
    } else quiet += dt;
    if (speech < 0.12) {
      if (quiet > 0.2) speech = 0;
      if (frames.length > 9) frames.shift();
      return;
    }
    elapsed += dt;
    status.textContent = "正在收音…";
    if (quiet > 0.82 || elapsed > 14) turn("", pcm(frames, ctx.sampleRate));
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = form.elements[0].value.trim();
    if (text && !busy) {
      form.elements[0].value = "";
      turn(text);
    }
  };
  async function init() {
    busy = true;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (signal.aborted) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = media;
      await ctx.audioWorklet.addModule("./capture.js");
      if (signal.aborted) return;
      await ctx.resume();
      if (signal.aborted) return;
      source = ctx.createMediaStreamSource(stream);
      worklet = new AudioWorkletNode(ctx, "capture");
      worklet.port.onmessage = frame;
      source.connect(worklet).connect(ctx.destination);
      stream.getAudioTracks()[0].onended = () => {
        if (!signal.aborted) stop();
      };
    } catch {
      release();
      if (signal.aborted) return;
      pause.hidden = true;
      note.textContent =
        "無法開啟麥克風。請用 Safari 或 Chrome 授權後重試，或直接打字。";
    }
    if (signal.aborted) return;
    await talk(
      (id === 0 ? "呵呵呵，聖誕快樂！" : "你好！") +
        "我是" +
        p.name +
        "的模擬角色。" +
        p.question,
    );
    busy = false;
    listen();
  }
  pause.hidden = true;
  init().then(() => {
    if (!signal.aborted) pause.hidden = !stream;
  });
  const hide = () => {
    if (document.hidden) stop();
  };
  document.addEventListener("visibilitychange", hide, { signal });
  window.addEventListener("pagehide", stop, { signal });
  return () => {
    controller.abort();
    skip?.();
    release();
    ctx.close();
    form.onsubmit = null;
  };
}
