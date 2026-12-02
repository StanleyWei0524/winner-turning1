# 贏家控盤轉折｜上架說明

## 檔案
- `firebase-config.js`：多人帳號登入的設定檔（預設為 null＝不需登入）。
- `firestore.rules`：Firebase 資料庫安全規則（每人只能讀寫自己的自選）。
- `index.html`：網頁本體（單一檔案）。
- `data/market.json`：資料檔，由 GitHub 排程自動更新（網頁優先讀它）。
- `scripts/fetch-data.mjs`、`.github/workflows/update-data.yml`：排程抓資料的程式。
- `worker.js`：選用，Cloudflare 代理（做法 B）。

## 做法 A：GitHub Pages ＋ 自動排程（建議，不需代理）
1. 在 GitHub 建立新的 repository（Public），把這個資料夾的**所有檔案**（含隱藏資料夾 `.github`）上傳到根目錄。
2. Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main`、資料夾 `/ (root)`，儲存。
3. Settings → Actions → General → Workflow permissions 選 **Read and write permissions**，儲存。
4. 到 Actions 頁籤 → 左側 `Update market data` → `Run workflow`，手動跑第一次（約 1～2 分鐘）。
5. 成功後 `data/market.json` 會更新，網址 `https://你的帳號.github.io/repo名稱/` 即可開啟。
6. 之後每個工作日台灣 06:30（美股收盤後）與 15:30（台股收盤後）自動更新。

> 在網頁最下方展開「美國指數日、周、月收盤價怎麼抓」，按「檢測 Yahoo 連線」，第一行會顯示資料檔的更新時間。

## 做法 B：Cloudflare 代理（網頁可抓即時資料）
1. Cloudflare → Workers & Pages → Create → Create Worker → Deploy。
2. Edit code，貼上 `worker.js` 全部內容，Deploy。
3. 複製網址 `https://你的名稱.workers.dev`。
4. 網頁最下方「資料連線設定」填入 `https://你的名稱.workers.dev/?url={url}`，按「儲存並重新更新」。

## 兩者並用
- 設定了代理 → 即時資料優先，失敗時才用資料檔。
- 沒設定代理 → 資料檔（36 小時內）優先，過舊或缺資料時改抓即時資料。

## 注意
- 直接雙擊 `index.html`（file://）開啟時，讀不到資料檔，需靠代理或公共路線。
- 美股交易時間內抓到的是最新成交價，非正式收盤價；台灣時間清晨再更新才是收盤價。
- 資料僅供參考，不構成投資建議。

## 多人帳號登入（Firebase，免費）
不設定也能用（開放模式，自選存在各自瀏覽器）。要讓大家用帳號密碼登入、自選存雲端並可跨裝置時，照下面做：

1. 到 https://console.firebase.google.com 用 Google 帳號登入 → 「新增專案」，名稱自訂，Google Analytics 可關閉。
2. 左側 Build → **Authentication** → 開始使用 → Sign-in method → 啟用 **電子郵件／密碼**（只開第一個，不要開「電子郵件連結」）。
3. Authentication → **Settings** → **User actions**，取消勾選「Enable create (sign-up)」，避免陌生人自行註冊帳號。（若介面沒有這個選項，請搜尋 Firebase 說明「disable sign-up」）
4. Authentication → **Users** → Add user：輸入每位使用者的 Email 與密碼。忘記密碼時，登入畫面有「忘記密碼」可寄重設信；要停用某人就在這裡 Disable 或 Delete。
5. 左側 Build → **Firestore Database** → 建立資料庫 → 選「正式版模式」、位置選 `asia-east1`（台灣）。
6. Firestore → **規則** 分頁 → 把 `firestore.rules` 的內容整份貼上取代 → **發布**。（這一步很重要，沒做的話登入後會顯示「讀取自選資料失敗」）
7. 左上齒輪 → 專案設定 → 「您的應用程式」→ 按 `</>`（網頁）→ 取個暱稱註冊 → 複製畫面上的 `firebaseConfig`。
8. 開啟 `firebase-config.js`，把 `window.FIREBASE_CONFIG = null;` 換成：
   ```js
   window.FIREBASE_CONFIG = {
     apiKey: "...", authDomain: "...", projectId: "...", appId: "..."
   };
   ```
9. 把改好的 `firebase-config.js` 上傳（覆蓋）到 GitHub，等 1～3 分鐘 Pages 更新，重新整理網頁就會出現登入畫面。

### 說明與限制
- `firebase-config.js` 裡的 apiKey 公開是正常的（Firebase 設計如此），安全靠的是 Authentication 與 Firestore 規則。**不要把任何人的密碼寫進 GitHub 的檔案。**
- 登入畫面是網頁層級的門檻；行情資料本身是公開資料。每人的自選則受 Firestore 規則保護，別人讀不到。
- 若 GitHub Pages 網址被判定為未授權網域（錯誤 `auth/unauthorized-domain`），到 Authentication → Settings → Authorized domains 新增 `你的帳號.github.io`。
- 免費方案（Spark）對 10 幾人的使用量綽綽有餘。
- 第一次登入某帳號時，會把這台電腦上舊的自選搬上雲端一次（之後清除），換帳號不會看到別人的清單。
