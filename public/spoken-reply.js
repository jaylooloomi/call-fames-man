export function spokenReply(response, name) {
  const text = response.trim();
  if (
    !text ||
    /自我介紹|索取個資|自我介绍|索取个人信息/.test(text) ||
    /(.{1,8})\1{3,}/u.test(text) ||
    (/我叫|我的名字[是叫]|我的姓名|我名叫|我叫做/.test(text) &&
      !text.includes(name))
  ) {
    return "抱歉，我沒聽清楚。可以換個說法再說一次嗎？";
  }
  return text.match(/^[\s\S]*?[。！？](?:[^。！？]*[。！？])?/)?.[0] || text;
}
