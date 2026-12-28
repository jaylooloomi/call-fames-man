import { startLive } from "./live.js";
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
const sandbox = new URLSearchParams(location.search).get("sandbox") === "1";
const scenario = $("#scenario");
if (sandbox) {
  $("#lab").hidden = false;
  $("#toggle").textContent = "離開沙盒";
  $("#toggle").href = location.pathname;
}
function trace(message) {
  if (!sandbox) return;
  const item = document.createElement("li");
  item.textContent = message;
  $("#events").append(item);
}
const config =
  sandbox || standalone ? {} : await fetch("/config").then((r) => r.json());
const deviceMode =
  standalone && new URLSearchParams(location.search).get("sandbox") === "voice";
const live = !!config.voice || deviceMode;
let device, loading;
if (standalone && !live) {
  const link = document.createElement("a");
  link.href = "?sandbox=voice";
  link.className = "voice-link";
  link.textContent = "🎙 進入 AI 語音沙盒";
  $("main").prepend(link);
}
let endLive;
if (live) {
  $("#toggle").href = "?sandbox=1";
  $("#toggle").textContent = "模擬測試";
  const lab = $("#lab");
  lab.hidden = false;
  lab.innerHTML =
    "<strong>即時 AI 語音沙盒</strong><p>選擇人物，開啟麥克風後用中文交談。停頓時自動送出，聽完回覆再說下一句。音訊與文字由私人雲端處理，裝置朗讀可能使用系統語音服務。請勿透露個資。全程不撥電話。</p>";
  $("#start").textContent = "🎙 和聖誕老人說話";
  if (deviceMode) {
    lab.innerHTML =
      "<strong>AI 語音沙盒 · 免登入</strong><p>先選人物，再載入 AI。首次約 500–550 MB，建議用 Wi-Fi 和新版 Safari 或 Chrome。語音辨識與對話在本機運算，朗讀可能使用系統雲端服務。請勿透露個資。</p>";
    const share = button(lab, "分享測試連結", async () => {
      try {
        if (navigator.share)
          await navigator.share({ title: document.title, url: location.href });
        else {
          await navigator.clipboard.writeText(location.href);
          share.textContent = "已複製網址";
        }
      } catch (e) {
        if (e.name !== "AbortError") prompt("複製測試網址", location.href);
      }
    });
  }
}
const mode = live
  ? "AI 語音"
  : sandbox
    ? "測試沙盒"
    : config.ai
      ? "AI 模擬"
      : "腳本體驗";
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
let pending;
function stop(reason = "關閉") {
  if (!$("#end").hidden) trace(reason);
  clearTimeout(pending);
  session++;
  endLive?.();
  endLive = null;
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
dialog.onclose = () => stop();
$("#end").onclick = () => {
  stop("掛斷");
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
  if (sandbox) {
    $("#events").replaceChildren();
    trace(p.name);
    note.textContent =
      "沙盒 · " + scenario.selectedOptions[0].textContent + " · 不會撥出電話";
  }
  dialog.showModal();
  if (live) {
    function ready() {
      controls.replaceChildren();
      note.textContent = deviceMode
        ? "說完停頓一秒，等對方回答後再說。切換到背景會掛斷。"
        : "允許收音後，會將每段語音送至私人雲端辨識。切換到背景會掛斷。";
      button(controls, "開啟麥克風對話", () => {
        controls.replaceChildren();
        synth?.cancel();
        $("#end").hidden = false;
        background();
        endLive = startLive(id, p, () => $("#end").click(), device);
      });
    }
    if (!deviceMode || device) ready();
    else {
      note.textContent = "首次約 500–550 MB，載入完成後才會請求麥克風權限。";
      const load = button(controls, "載入 AI", async () => {
        load.disabled = true;
        load.textContent = "準備模型…";
        try {
          loading ??= import("./device.js").then(async (m) => {
            await m.init((msg) => {
              if (load.isConnected) load.textContent = msg;
            });
            return m;
          });
          device = await loading;
          if (session === token) ready();
        } catch (e) {
          console.warn(e);
          loading = null;
          if (session !== token) return;
          load.disabled = false;
          load.textContent = "重新載入";
          note.textContent =
            "載入失敗。請確認能連上 Hugging Face 和 jsDelivr，關閉其他分頁釋放記憶體後再試。";
        }
      });
    }
    return;
  }
  for (const delay of sandbox ? [1] : [0, 10, 30])
    button(
      controls,
      sandbox ? "模擬外撥" : delay ? delay + " 秒後" : "立即來電",
      () => {
        controls.replaceChildren();
        synth?.cancel();
        $("#end").hidden = false;
        if (window.AudioContext) audio = new AudioContext();
        trace("外撥中");
        let left = delay;
        function tick() {
          if (left > 0) {
            status.textContent = sandbox ? "模擬外撥中…" : left + " 秒後來電";
            left--;
            return;
          }
          clearInterval(timer);
          function terminate(message) {
            stop(message);
            status.textContent = message;
            note.textContent = "關閉後可查看紀錄並切換情境";
          }
          if (sandbox && scenario.value === "busy")
            return terminate("對方忙線");
          trace("響鈴");
          status.textContent = "模擬來電中…";
          if (sandbox && scenario.value === "missed") {
            status.textContent = "模擬響鈴中，5 秒後轉為未接";
            pending = setTimeout(() => terminate("未接來電"), 5000);
          }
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
          if (sandbox && scenario.value === "missed") return;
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
      },
    );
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
  trace("已接聽");
  background();
  const history = [];
  let turn = 0;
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
  mic.hidden = sandbox || !Recognition;
  let failOnce = sandbox && scenario.value === "fail";
  if (sandbox) {
    note.textContent =
      "用預設台詞模擬說話，或自行打字。掛斷並關閉後可查看紀錄。";
    button(controls, "模擬說話", () => send(id === 0 ? "聖誕快樂" : "你是誰"));
  }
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
      if (sandbox) {
        trace("送出訊息");
        await new Promise((resolve) => setTimeout(resolve, 550));
        if (session !== token) return;
        if (failOnce) {
          failOnce = false;
          trace("回覆失敗");
          throw Error();
        }
        trace("收到回覆");
        note.textContent = "模擬回覆成功 · 掛斷並關閉後可查看紀錄";
      }
      if (!config.ai) {
        add(demo(p, text, turn++));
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
        note.textContent = sandbox
          ? "模擬連線失敗，按「送出」重試"
          : "連線失敗，請稍後重試";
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
