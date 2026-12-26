import {
  prepare,
  finish,
  background,
  duck,
  styleSpeech,
  demo,
} from "./scenes.js";
import { people } from "./people.js";
const $ = (s) => document.querySelector(s);
const dialog = $("dialog"),
  form = $("form"),
  log = $("#log"),
  controls = $("#controls"),
  status = $("#status"),
  note = $("#note");
const standalone =
  location.hostname.endsWith(".github.io") ||
  location.pathname.startsWith("/call-fames-man/");
const config = standalone ? {} : await fetch("/config").then((r) => r.json());
const mode = config.ai ? "AI 模擬" : "腳本體驗";
$("#mode").textContent = "● " + mode;
function button(parent, label, fn) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = fn;
  parent.append(b);
  return b;
}
let filter = "全部";
function render() {
  const grid = $("#grid");
  grid.replaceChildren();
  for (const [id, p] of people.entries()) {
    if (
      !id ||
      (filter !== "全部" && filter !== p.group) ||
      !(p.name + p.topic)
        .toLowerCase()
        .includes($("#search").value.trim().toLowerCase())
    )
      continue;
    const b = button(grid, "", () => choose(id));
    b.innerHTML =
      "<span>" +
      p.icon +
      "</span><div>" +
      p.name +
      "<small>" +
      p.topic +
      "</small></div><b>☎</b>";
  }
  $("#count").textContent = grid.children.length + " 位";
  if (!grid.children.length)
    grid.textContent = "找不到人物，試試其他關鍵字或分類。";
}
for (const group of new Set(["全部", ...people.slice(1).map((p) => p.group)])) {
  const b = button($("nav"), group, () => {
    filter = group;
    $(".active").classList.remove("active");
    b.classList.add("active");
    render();
  });
  if (group === filter) b.className = "active";
}
$("#search").oninput = render;
render();
$("#start").onclick = () => choose(0);
async function post(path, data) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw Error();
  return r;
}
const synth = window.speechSynthesis,
  Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let timer,
  audio,
  rec,
  session = 0;
function stop() {
  session++;
  finish();
  clearInterval(timer);
  audio?.close();
  audio = null;
  rec?.abort();
  rec = null;
  synth?.cancel();
  form.hidden = $("#end").hidden = true;
  controls.replaceChildren();
}
$("#close").onclick = () => dialog.close();
dialog.onclose = stop;
$("#end").onclick = () => {
  stop();
  status.textContent = "通話結束";
  note.textContent = "關閉後清除畫面上的對話";
};
function choose(id) {
  const token = ++session,
    p = people[id];
  log.replaceChildren();
  $("#face").textContent = p.icon;
  $("#title").textContent = p.name;
  prepare(p);
  status.textContent = p.question;
  note.textContent =
    mode +
    "・請保持頁面開啟。語音辨識可能由瀏覽器傳至雲端。" +
    (config.ai ? "對話將傳送至 OpenAI。" : "僅有預設回覆。");
  dialog.showModal();
  for (const delay of [0, 10, 30])
    button(controls, delay ? delay + " 秒後" : "立即來電", () => {
      controls.replaceChildren();
      synth?.cancel();
      $("#end").hidden = false;
      if (window.AudioContext) audio = new AudioContext();
      let left = delay;
      function tick() {
        if (left > 0) {
          status.textContent = left-- + " 秒後來電";
          return;
        }
        clearInterval(timer);
        status.textContent = "模擬來電中…";
        function ring() {
          if (!audio) return;
          const tone = audio.createOscillator(),
            volume = audio.createGain();
          volume.gain.value = 0.055;
          tone.frequency.value = 440;
          tone.connect(volume).connect(audio.destination);
          tone.start();
          tone.stop(audio.currentTime + 0.45);
        }
        ring();
        timer = setInterval(ring, 1800);
        button(controls, "☎ 接聽", () => {
          clearInterval(timer);
          audio?.close();
          audio = null;
          controls.replaceChildren();
          connect(id, p, token);
        });
      }
      timer = setInterval(tick, 1000);
      tick();
    });
  if (config.phone)
    button(controls, "撥至預設手機（計費）", async () => {
      const pin = prompt("請確認收話者已同意並輸入外撥 PIN");
      if (!pin) return;
      controls.replaceChildren();
      try {
        await post("/dial", { id, pin });
        if (session === token) status.textContent = "已提交外撥請求";
      } catch {
        if (session === token)
          status.textContent = "外撥失敗，請確認設定、PIN 或稍後再試";
      }
    });
}
function connect(id, p, token) {
  background();
  const history = [];
  let busy = false;
  form.hidden = false;
  status.textContent = "通話中 · " + mode;
  note.textContent = Recognition
    ? "按麥克風說話，或直接打字"
    : "瀏覽器不支援語音辨識，請打字";
  const mute = button(controls, "關閉朗讀", () => {
    muted = !muted;
    if (muted) synth?.cancel();
    mute.textContent = muted ? "開啟朗讀" : "關閉朗讀";
  });
  let muted = false;
  mute.hidden = !synth;
  const mic = button(controls, "🎙 麥克風", () => {
    if (busy || rec) return;
    synth?.cancel();
    const r = (rec = new Recognition());
    r.lang = "zh-TW";
    mic.textContent = "聆聽中…";
    r.onresult = (e) => {
      if (session === token) send(e.results[0][0].transcript);
    };
    r.onerror = () => {
      if (session === token)
        note.textContent = "無法辨識，請檢查麥克風權限或打字";
    };
    r.onend = () => {
      if (rec === r) {
        rec = null;
        duck(false);
        mic.textContent = "🎙 麥克風";
      }
    };
    duck(true);
    r.start();
  });
  mic.hidden = !Recognition;
  function add(text, me = false) {
    history.push(text);
    if (history.length > 14) history.splice(0, 2);
    const line = document.createElement("p");
    line.textContent = text;
    if (me) line.className = "me";
    log.append(line);
    log.scrollTop = log.scrollHeight;
    if (!me && synth && !muted) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "zh-TW";
      styleSpeech(u);
      u.onstart = () => {
        if (token === session) duck(true);
      };
      u.onend = () => {
        if (token === session) duck(false);
      };
      u.onerror = () => {
        if (token === session) duck(false);
        if (token === session && !muted)
          note.textContent = "朗讀中斷或語音不可用，請閱讀字幕";
      };
      synth.speak(u);
    }
  }
  async function send(text) {
    if (busy || !text.trim()) return;
    busy = true;
    synth?.cancel();
    form.elements[0].value = "";
    add(text, true);
    status.textContent = "思考中…";
    try {
      if (standalone) {
        add(demo(p, text, history.length / 2 - 1));
        return;
      }
      const r = await post("/chat", { id, history: history.slice(-12) });
      const data = await r.json();
      if (session === token) add(data.answer);
    } catch {
      if (session === token) {
        history.pop();
        log.lastChild.remove();
        form.elements[0].value = text;
        note.textContent = "連線失敗，請稍後重試";
      }
    } finally {
      busy = false;
      if (session === token) status.textContent = "通話中 · " + mode;
    }
  }
  form.elements[0].value = "";
  form.onsubmit = (e) => {
    e.preventDefault();
    send(form.elements[0].value);
  };
  add(
    (id === 0 ? "呵呵呵，聖誕快樂！我是" : "你好！我是") +
      p.name +
      "的模擬角色。" +
      p.question,
  );
}
