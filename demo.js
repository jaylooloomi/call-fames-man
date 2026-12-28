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
