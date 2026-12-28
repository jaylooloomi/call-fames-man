# 名人來電

[手機體驗版](https://jaylooloomi.github.io/call-fames-man/) 可直接接聽模擬來電。腳本回覆在瀏覽器內執行，麥克風辨識可能使用裝置供應商的雲端服務。

繁體中文網頁通話與可選的 Twilio 真實外撥。使用合成語音，沒有複製名人聲音。人物為虛構演繹，無本人背書。

## 公開 AI 語音沙盒

[手機開啟或分享](https://jaylooloomi.github.io/call-fames-man/?sandbox=voice)。不用帳號或金鑰，沒有真實外撥。選人物、按「載入 AI」，再按「開啟麥克風對話」。建議戴耳機並在看到「正在聽」後開始說話。停頓約一秒送出，聽完回答再繼續說。離開頁面會結束收音。

首次約 500–550 MB，建議使用 Wi-Fi。模型分段快取，清除網站資料後需重抓。需要支援 WebAssembly SIMD、AudioWorklet 和麥克風的現代瀏覽器。低記憶體手機可能無法載入。可改用[輕量模擬版](https://jaylooloomi.github.io/call-fames-man/?sandbox=1)。

GitHub Pages 公開版從 Hugging Face 和 jsDelivr 下載模型與執行檔。Whisper Tiny 與 Qwen2.5-0.5B-Instruct Q4_0 在瀏覽器辨識和生成，沒有傳送音訊或對話給專案後端。裝置朗讀服務可能連網，無可用中文聲線時改用裝置內的 Icefall VITS AISHELL-3。與私人伺服器的模型不同，誤聽、回答錯誤與等待時間皆可能增加。

在備有 Chromium、ffmpeg 和中文語音測試檔的環境執行：
```sh
DEVICE=1 BASE_URL=https://jaylooloomi.github.io/call-fames-man SAMPLE=/path/to/sample.wav npm run test:voice
```

## 本機體驗

使用 Node.js 24，執行 npm ci 和 npm start，開啟 http://localhost:3000 。選聖誕老人或搜尋人物，立即來電或倒數 10、30 秒。保持頁面在前景，接聽後按一次麥克風說一句話，也可以打字。瀏覽器背景節流可能延遲響鈴。麥克風需 localhost 或 HTTPS、權限與支援 Web Speech API 的瀏覽器。朗讀取決於裝置中文語音包。

預設為腳本體驗，可詢問「你是誰」、要求「重複」或體驗預設追問。自由對談需要 AI 金鑰。金鑰放在伺服器環境，或本機 .env 後執行 node --env-file=.env server.js，重啟後檢查頁首模式。

## 人物規劃

聖誕老人獨立入口。科學、科技、哲學、文學、藝術、音樂、歷史、探索、運動、社會各 10 位。完整名單在 public/people.js，每行依序為姓名、主題和開場問題，以空格分隔。前後端共用。AI 以此資料和近期對話生成回答，未下載外部 skill。新增資料時保留原有順序，更新測試數量並重新整理客戶端。

## 供應商設定

- OPENAI_API_KEY 啟用 Chat Completions，MODEL 預設 gpt-4.1-mini。網頁每次最多送最近 12 則訊息。語音辨識服務可能接收音訊，AI 服務接收文字。
- TWILIO_ACCOUNT_SID、TWILIO_AUTH_TOKEN、FROM_NUMBER（有 Voice 能力的 Twilio 號碼）、TO_NUMBER（已同意的接聽者），號碼使用 E.164。
- PUBLIC_URL 設成外部 HTTPS 根網址，尾端不加斜線。反向代理需保留 /voice/ 路徑和簽章標頭。CALL_PIN 設為長隨機密碼。六項外撥設定齊備才會出現手機選項。Twilio 處理電話音訊和辨識，語言 zh-TW。每分鐘全站一次，最長三分鐘，靜默會掛斷。請先確認帳戶已開通目的地和中文語音服務。
- 真實驗收時以自己的已驗證手機接聽，問角色主題，確認第二輪回覆後掛斷，在 Twilio Console 核對通話狀態與費用。
- 適合單一受信任使用者。上線前在代理層加入登入、請求限流、費用上限及隱私告知。網頁聊天端點未要求登入。電話上下文暫存於單一程序四分鐘，重啟即清除。

## 驗證

npm test 使用 Chromium，預設 /usr/bin/chromium，可用 CHROME 指定執行檔。測試使用連接埠 3139 和 3140，涵蓋 101 位人物簽章回呼、模擬 AI、桌機與行動版通話。語音介面使用測試替身，不會實際撥號。

## 手機體驗版

GitHub Pages 首頁預設使用純前端腳本。點預約來電、立即來電、接聽，保持分頁開啟並開啟媒體音量。配音在下一句生效。五段原創情境配樂各 30 秒，含環境聲，循環播放，可切換或關閉。接聽後才開始播放。GitHub Pages 不使用伺服器金鑰或外撥。更新部署時執行 `sh scripts/pages.sh`。

五位代理依設定書面評分（未試聽），順序為溫暖長者、歡樂精靈、自然說書。

|角度|長者|精靈|說書|
|---|---:|---:|---:|
|親子|94|76|88|
|清晰度|89|81|95|
|角色|95|73|86|
|手機|89|78|93|
|背景搭配|93|78|89|
|平均|92|77.2|90.2|

每位角色預選 public/cast.js 中的個人語氣、語速及音高。依裝置可用的中文語音名稱推估聲線，無法辨識時優先選用台灣中文。可在來電前切換聲線並按「試聽」。裝置可能忽略音高設定。Twilio 外撥使用 Google 台灣華語標準語音與 SSML，實際可用性及費率請查閱服務商設定。

## 通話沙盒

[開啟沙盒](https://jaylooloomi.github.io/call-fames-man/?sandbox=1) 或在本機網址後加上 `?sandbox=1`。選擇正常、忙線、未接或首則回覆失敗，選人物後按模擬外撥。接聽後可模擬說話或打字。首則失敗時按送出重試。關閉視窗可看本次事件紀錄，選下一位即清除。沙盒停用真實外撥、AI 和麥克風。朗讀仍使用裝置語音服務，請勿輸入敏感資料。

## 私人 AI 語音沙盒

此模式使用獨立的 voice-server.js，沒有電話外撥路由。僅在可信任的私人環境運行，勿直接對外開放。GitHub Pages 仍提供原本的腳本體驗。

1. Linux x64 使用 Node 24，執行 `npm ci --ignore-scripts`，再執行 `bash scripts/voice-models.sh`。需 curl、tar、bzip2 與 sha256sum。模型不進版控。
2. 執行 `npm run voice`，預設 3000 埠。手機透過有登入保護的 HTTPS 網址開啟 `/?sandbox=voice`。需要支援 AudioWorklet、麥克風與 Web Audio 的新版 Safari 或 Chrome。原本的四種測試仍在 `/?sandbox=1`。
3. 選人後點開啟麥克風對話。建議戴耳機，顯示「正在聽」再說話，每段最長約 14 秒。安靜約 0.8 秒後送出，接著播放回答。可略過朗讀、暫停收音或打字。切至背景和掛斷會停止麥克風。
4. 服務啟動後，用 `BASE_URL=http://localhost:3000 node scripts/test-live.mjs` 在 Chromium 驗證，需 ffmpeg。測試將模型附帶的中文錄音透過虛擬麥克風送入實際辨識、推論與播放流程。可用 SAMPLE 指定其他錄音。

每段單聲道語音傳到私人伺服器，使用 sherpa-onnx Paraformer 中文辨識、Qwen2.5-1.5B-Instruct GGUF 和 OpenCC，保留最近三輪文字作為上下文。優先用裝置的中文語音（可能經由系統雲端服務），沒有可用聲線時使用 sherpa-onnx VITS AISHELL-3。程式不寫入通話錄音檔。單一使用者測試，推論忙碌時可能需要重送。模型可能誤聽或生成錯誤資訊，請勿提供私人資料。
