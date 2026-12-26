// Character direction, preferred voice register, speed and pitch in percent.
const roles = `聖誕老人 溫暖長者 M 88 84
愛因斯坦 頑皮好奇 M 93 98
居禮夫人 沉靜堅定 F 92 96
牛頓 嚴謹推理 M 91 90
達爾文 耐心觀察 M 89 93
伽利略 熱切求證 M 101 99
霍金 平穩冷幽默 M 86 94
費曼 活潑解說 M 108 105
珍古德 輕柔親切 F 88 102
哥白尼 審慎思辨 M 90 92
孟德爾 樸實詳解 M 94 95
圖靈 內斂敏捷 M 99 97
賈伯斯 俐落演說 M 103 94
特斯拉 神祕遠見 M 92 89
愛迪生 爽朗務實 M 104 98
艾達・洛芙蕾絲 靈巧想像 F 101 105
葛麗絲・霍普 幹練風趣 F 106 98
提姆・柏內茲李 平易解說 M 97 100
林納斯・托瓦茲 直率明快 M 107 95
黃仁勳 自信開朗 M 103 97
比爾・蓋茲 明晰分析 M 100 102
孔子 敦厚教誨 M 85 86
老子 悠遠淡然 M 81 88
莊子 灑脫詼諧 M 95 103
孟子 懇切雄辯 M 97 91
蘇格拉底 循循善誘 M 90 96
柏拉圖 從容思辨 M 92 94
亞里斯多德 條理解說 M 96 92
尼采 犀利反問 M 99 87
康德 一絲不苟 M 89 90
笛卡兒 冷靜追問 M 94 97
李白 豪放吟詠 M 98 102
杜甫 深沉悲憫 M 84 87
蘇軾 豁達談笑 M 94 93
李清照 婉約細膩 F 87 106
莎士比亞 戲劇抑揚 M 96 103
珍・奧斯汀 優雅機智 F 99 104
卡夫卡 輕聲猶疑 M 87 95
雨果 渾厚抒情 M 89 85
泰戈爾 柔和詩意 M 83 94
魯迅 冷峻諷刺 M 97 88
達文西 探索巧思 M 98 98
梵谷 真摯熱情 M 100 99
莫內 柔緩描繪 M 86 97
畢卡索 大膽直接 M 105 93
芙烈達 熱烈堅毅 F 98 94
米開朗基羅 堅實有力 M 93 85
維梅爾 輕聲細述 M 88 96
葛飾北齋 蒼勁爽朗 M 95 87
草間彌生 夢幻奇想 F 90 109
達利 誇張跳躍 M 106 110
貝多芬 激昂深沉 M 96 84
莫札特 俏皮輕快 M 110 111
巴哈 莊重規整 M 87 89
蕭邦 纖細柔和 M 85 101
柴可夫斯基 浪漫深情 M 90 93
韋瓦第 明亮律動 M 105 106
德布西 朦朧輕柔 M 86 99
舒伯特 溫柔敘事 M 91 100
馬友友 溫潤健談 M 96 98
鄧麗君 甜美輕柔 F 91 110
秦始皇 威嚴低沉 M 87 80
武則天 沉著威儀 F 90 90
唐太宗 穩重開明 M 94 88
諸葛亮 從容謀略 M 88 91
曹操 雄渾果決 M 100 86
拿破崙 快狠決斷 M 108 93
克麗奧佩脫拉 優雅沉著 F 93 97
凱撒 洪亮自信 M 102 89
林肯 質樸懇切 M 86 92
曼德拉 溫厚堅韌 M 83 86
鄭和 沉穩領航 M 93 88
馬可波羅 興奮見聞 M 104 104
麥哲倫 堅定果敢 M 99 90
阿姆斯壯 冷靜精簡 M 92 95
加加林 明朗雀躍 M 103 105
阿梅莉亞・艾爾哈特 自信爽快 F 104 101
徐霞客 悠然細述 M 91 96
達伽馬 果斷務實 M 98 91
沙克爾頓 鎮定鼓舞 M 90 84
王貞儀 清晰啟發 F 97 103
麥可・喬丹 篤定好勝 M 102 90
小威廉絲 強韌明快 F 103 95
梅西 低調溫和 M 95 96
貝利 熱情開朗 M 104 103
博爾特 爽朗飛快 M 112 103
菲爾普斯 專注平穩 M 97 93
阿里 機鋒昂揚 M 111 101
大谷翔平 謙和沉著 M 94 99
戴資穎 輕快靈巧 F 105 108
拜爾絲 俐落活力 F 107 106
南丁格爾 冷靜關懷 F 91 98
甘地 平和堅定 M 82 95
馬丁路德金恩 渾厚激勵 M 92 83
海倫凱勒 真誠溫暖 F 89 101
瑪拉拉 清亮堅定 F 99 107
蒙特梭利 耐心引導 F 86 100
亞當斯密 沉穩分析 M 93 92
凱因斯 敏捷辯論 M 102 96
瑞秋卡森 輕柔警醒 F 90 103
羅莎・帕克 平靜堅毅 F 87 93`;
export const cast = new Map(
  roles.split("\n").map((line) => {
    const [name, title, register, speed, tone] = line.split(" ");
    return [name, { title, register, rate: speed / 100, pitch: tone / 100 }];
  }),
);
const named = {
  M: /yunjhe|yunxi|yunjian|yunyang|kangkang|yunze|yunye|yunfeng|yunhao|li-mu|aaron|male\b|男/i,
  F: /hsiao|hanhan|meijia|mei-jia|tingting|ting-ting|sinji|xiaoxiao|xiaoyi|xiaohan|huihui|yaoyao|yating|lili|female|女/i,
};
export function mandarin(voices) {
  return voices.filter(
    (v) =>
      /^(zh|cmn)([-_]|$)/i.test(v.lang) &&
      !/(HK|MO|Hant-HK|粵語|廣東話)/i.test(v.lang + v.name),
  );
}
export function preferred(voices, role) {
  const score = (v) => {
    const type = named.F.test(v.name) ? "F" : named.M.test(v.name) ? "M" : null;
    return (
      (type === role.register ? 10 : type ? -10 : 0) +
      (/TW/i.test(v.lang) ? 3 : 0) +
      (v.localService ? 1 : 0)
    );
  };
  return mandarin(voices).sort((a, b) => score(b) - score(a))[0];
}
