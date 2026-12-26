import { cast, mandarin, preferred } from "./cast.js";
const tracks = ["北極壁爐", "星空觀測站", "雨中書齋", "午後咖啡館", "海岸遠行"];
const voices = [
  ["溫暖長者", 0.88, 0.84],
  ["歡樂精靈", 1.08, 1.18],
  ["自然說書", 0.96, 1],
];
const scene = document.querySelector("#scene"),
  voice = document.querySelector("#voice");
tracks.forEach((title, i) => scene.add(new Option(title, i)));
scene.add(new Option("關閉配樂", "off"));
voices.forEach(([title], i) => voice.add(new Option(title, i)));
let ctx, player, gain;
const speaker = document.querySelector("#speaker"),
  listen = document.querySelector("#listen");
let person;
function refresh() {
  if (!person) return;
  const previous = speaker.value;
  const available = mandarin(window.speechSynthesis?.getVoices?.() || []);
  const best = preferred(available, cast.get(person.name));
  speaker.replaceChildren(
    new Option("自動 · " + (best?.name || "系統中文"), ""),
  );
  for (const v of available)
    speaker.add(new Option(v.name + " " + v.lang, v.voiceURI));
  if (available.some((v) => v.voiceURI === previous)) speaker.value = previous;
}
window.speechSynthesis?.addEventListener("voiceschanged", refresh);
listen.hidden = !window.speechSynthesis;
listen.onclick = () => {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(person.question);
  styleSpeech(u);
  u.onerror = (e) => {
    if (!["interrupted", "canceled"].includes(e.error))
      document.querySelector("#note").textContent =
        "試聽失敗，請確認已安裝中文語音。";
  };
  speechSynthesis.speak(u);
};
export function prepare(p) {
  person = p;
  const group = p.group;
  speaker.value = "";
  refresh();
  scene.value = {
    節日: 0,
    科技: 1,
    科學: 1,
    歷史: 2,
    文學: 2,
    哲學: 2,
    藝術: 3,
    音樂: 3,
    社會: 3,
    探索: 4,
    運動: 4,
  }[group];
  const role = cast.get(p.name);
  voices[3] = [role.title, role.rate, role.pitch];
  voice.options[3] = new Option(role.title, 3);
  voice.value = 3;
  document.querySelector("#sound").hidden = false;
}
export function finish() {
  player?.pause();
  player = null;
  ctx?.close();
  ctx = gain = null;
  document.querySelector("#sound").hidden = true;
}
export function background() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  ctx = new Context();
  ctx.resume();
  player = new Audio();
  player.loop = true;
  gain = ctx.createGain();
  gain.gain.value = 0.16;
  ctx.createMediaElementSource(player).connect(gain).connect(ctx.destination);
  scene.onchange = () => {
    if (!player) return;
    player.pause();
    if (scene.value === "off") return;
    player.src = new URL("./audio/" + scene.value + ".mp3", import.meta.url);
    player.play().catch((e) => {
      if (player && e.name !== "AbortError") scene.value = "off";
    });
  };
  scene.onchange();
}
export function duck(on) {
  if (gain) gain.gain.setTargetAtTime(on ? 0.045 : 0.16, ctx.currentTime, 0.12);
}
export function styleSpeech(u) {
  const [, rate, pitch] = voices[voice.value];
  const all = mandarin(window.speechSynthesis?.getVoices?.() || []);
  const selected =
    all.find((v) => v.voiceURI === speaker.value) ||
    preferred(all, cast.get(person.name));
  if (selected) u.voice = selected;
  u.lang = selected?.lang || "zh-TW";
  u.rate = rate;
  u.pitch = pitch;
}
export function demo(p, input, n) {
  if (/再說|重複/.test(input)) return p.question;
  if (/你是誰|主題/.test(input))
    return (
      "我是" + p.name + "的模擬角色。今天的主題是" + p.topic + "。" + p.question
    );
  const word = input.trim().slice(0, 24);
  if (p.group === "節日") {
    if (/聖誕快樂/.test(input))
      return "聖誕快樂！北極的雪橇準備好了，你想跟哪一隻馴鹿打招呼？";
    return [
      "我把「" + word + "」寫在北極的心願卡上了。你想把這張卡送給誰？",
      "聽，馴鹿的鈴鐺響了！你想讓我捎一句什麼祝福呢？",
      "謝謝你分享心願。換你當小精靈，想給大家什麼驚喜？",
    ][n % 3];
  }
  return [
    "聊到" + p.topic + "，你說的「" + word + "」讓我很好奇，為什麼這樣想？",
    "如果能親自試一次，你會從哪裡開始？",
    "我們再想想，" + p.question,
  ][n % 3];
}
