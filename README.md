# 吃我Ｎ掌（beatboss）

單手就能玩的洩恨小遊戲：點畫面或左右滑，對羊駝、柿子、古菇顧一直甩巴掌。每天第一次進站輸入名字，記錄今天的出手次數，還有全公司的「今日怒氣榜」。

## 玩法

- **甩巴掌**：點畫面或左右滑。三個角色輪流上場，打倒換下一個。
- **武器**：武器只改外觀、音效和特效，每一下都一樣算一下、一樣的傷害。
  - 電腦：畫面上方的武器列，或按數字鍵 1 到 7。
  - 手機（觸控為主、沒有滑鼠的裝置）：右下角有一顆浮動按鈕，可以拖到畫面任何地方，位置會記住。點一下或長按會叫出一圈武器；長按不放時，手指滑到武器上放開就換，滑回中間放開是取消。
  - 在電腦上預覽手機版：網址加 `?ui=mobile`；`?ui=desktop` 強制電腦版。
  - 鍵盤：打到的人講話會變亂碼，而且不會被打斷。
  - 菜刀：羊駝剃毛、柿子削皮、古菇顧剃羽毛，每 3 刀處理一級。
  - 黃金拖：隱藏成就和彩蛋全部集滿後才會出現。
- **KO 結局**：看打倒時拿的武器，固定是這一種：

  | 武器 | KO 結局 |
  | --- | --- |
  | 手 | 沖天炮 |
  | 電蚊拍 | 雷劈 |
  | 雞毛撢子 | 卡車輾過 |
  | 鍵盤 | 鍵盤砸頭 |
  | 菜刀 | 一次剃光、削好、剃光羽毛，菜刀插在腳邊 |
  | 藍白拖、黃金拖 | 從天而降拍扁 |

  彩蛋「什麼場面沒見過」要看過每一種結局，只算不用黃金拖就拿得到的，所以不會卡住黃金拖。
- **隱藏成就和職稱**：職稱只看「打多少、打多快」：出手次數、連打（手不能停）、手速（任何 1 秒內打幾下，連打數字下面會即時顯示）、打倒幾個，以及打到一定程度就會看到的變化（官帽飛掉、毛打光、藍屏）。解鎖越多職稱越高，從實習生一路升到董事長，職稱會顯示在排行榜上。
- **彩蛋**：換武器才拿得到的成就，引導大家試試每一種武器和 KO 結局，不算進職稱。隱藏成就和彩蛋全部集滿，送黃金拖。
- 成就和彩蛋的進度依名字存在各自的裝置裡，換裝置不會帶過去。
- **今日成績和今日怒氣榜**：記錄今天的出手次數、最高連打和最快手速，看全公司的排名；怒氣榜的頒獎有「手速最快」。
- **背景**：加班中的辦公室。窗外天色和牆上的時鐘跟著真實時間走，晚上會看到夜景。

角色圖、古菇顧的台詞、鍵盤亂碼和部分音效取自 meme 專案（commit 73c338c）。`src/client/sprites.js` 是原樣複製的，要更新請整份重新複製；菜刀的削皮、剃羽毛是在 `weapons.js` 疊上去的，古菇顧的羽毛顏色是照 `sprites.js` 抄的，重新複製後跑一次 `npm test` 會檢查還對不對得上。

標題、按鈕和遊戲裡的數字用像素字體 [DotGothic16](https://github.com/fontworks-fonts/DotGothic16)（SIL Open Font License 1.1，授權全文在 `src/client/fonts/OFL.txt`）。檔案只包含用得到的字；新增的 HUD 文字如果有字型裡沒有的字，會自動用系統字體顯示。要補字時，用 Google Fonts 的 `css2?family=DotGothic16&text=<所有要用的字>` 重新下載一份。

網站跑在 Cloudflare Workers 上，紀錄存在 Cloudflare D1 資料庫。同事拿到網址就能玩，不需要任何帳號。

網頁圖示和分享預覽圖（`public/` 裡的 `favicon.ico`、`icon.svg`、`apple-touch-icon.png`、`og.png`）是用遊戲的像素圖畫的，預覽圖的標題也用 DotGothic16。`index.html` 裡的分享標籤寫死了正式網址：換網址時要改 `index.html`；遊戲改名時除了改 `index.html`，也要重畫 `og.png`。

## 專案結構

```
index.html              遊戲頁面（Vite 的入口），含 meta 和分享預覽標籤
public/                 網頁圖示和分享預覽圖，原樣放到網站根目錄
src/client/main.js      遊戲本體：畫面、音效、今日成績、排行榜
src/client/weapons.js   武器清單、KO 結局對照、鍵盤亂碼、菜刀的削皮和剃羽毛
src/client/gesture.js   手機版浮動按鈕的規則：點、拖、長按的判斷，環狀選單的位置
src/client/scene.js    背景的辦公室（像素圖，跟著真實時間變天色）
src/client/fonts/      像素字體 DotGothic16（只包含用到的字）和它的授權
src/client/achievements.js  隱藏成就、彩蛋與職稱的規則
src/client/sprites.js   像素角色圖（從 meme 專案原樣複製）
src/client/api.js       跟後端 API 溝通
src/client/style.css    樣式
src/worker/index.ts     Worker：只處理 /api/*，其他路徑由靜態檔回應
src/worker/plays.ts     資料驗證、資料表、查詢
test/api.test.ts        API 測試（在 Workers 執行環境裡跑，含本機 D1）
test/*.test.ts          成就、武器、手勢、背景的測試
cloudflare.config.ts    Worker 名稱與 D1 綁定
demo/                   早期原型，不會被打包，也不屬於網站
.github/workflows/ci.yml  CI/CD：PR 跑檢查和測試，合併到 main 自動部署
```

## 本機開發

需要 Node.js 22.18 以上。

```sh
npm install
npm run dev        # 開 http://localhost:5173/ ，資料存在本機模擬的 D1（.cloudflare/state）
npm test           # API、成就、武器規則的測試
npm run check      # 型別、lint、格式
```

開發模式下，瀏覽器的 `window.__beatboss` 可以拿到 `Stats`、`Board` 方便除錯；正式版不會有。

## 部署到 Cloudflare

第一次部署照順序做：

1. 登入。會開瀏覽器，登入你的 Cloudflare 帳號並按允許：

   ```sh
   npx cf auth login
   ```

2. 先確認能打包、看綁定。這一步不會上傳：

   ```sh
   npx cf deploy --dry-run
   ```

3. 正式部署：

   ```sh
   npm run deploy
   ```

   - 第一次部署會在你的帳號自動建立名為 `beatboss-db` 的 D1 資料庫。
   - 部署完成會印出網址，通常是 `https://beatboss.<你的子網域>.workers.dev`。帳號還沒有 workers.dev 子網域的話，依畫面指示設定。
   - 資料表不用另外建：Worker 第一次收到請求時會自己建立（`CREATE TABLE IF NOT EXISTS`）。之後新增的欄位（例如 `title`、`max_rate`）也會自動補到舊資料表上。

4. 打開 `https://<網址>/api/days/<今天日期，例如 2026-11-25>/plays`，看到 `{"plays":[]}` 就代表後端和資料庫都通了。

5. 固定資料庫（只做一次，建議做；本專案已經做過）：

   ```sh
   npx cf d1 list
   ```

   找到 `beatboss-db` 的 `uuid`，填進 `cloudflare.config.ts`：

   ```ts
   DB: bindings.d1({ name: "beatboss-db", id: "<uuid>" }),
   ```

   `cf deploy` 不會把自動建立的資料庫 ID 寫回設定檔。照它的說明，不填 ID 之後也能繼續部署；但固定下來，就確定每次接的都是同一個資料庫。

之後修改程式，合併到 `main` 就會自動部署（見下一節）。要從自己的電腦部署，也一樣跑 `npm run deploy`。

## 自動部署（GitHub Actions）

`.github/workflows/ci.yml` 做兩件事：

- **CI**：開 PR、推到 `main` 時跑 `npm run check`、`npm test` 和 `npx cf deploy --dry-run`。這三個不需要 Cloudflare 帳號，PR 頁面下方會顯示通過或失敗。
- **CD**：推到 `main`（例如合併 PR）而且 CI 通過，就跑 `npm run deploy`。部署紀錄在 repo 的 **Environments → production**。

第一次要在 GitHub 設定兩個 secret，部署才會成功（只做一次）：

1. 建立 Cloudflare API token：Cloudflare 後台右上角頭像 → **My Profile → API Tokens → Create Token**，選「**Edit Cloudflare Workers**」範本。
   - **Account Resources** 選你自己的帳號。
   - 權限裡要有 **Account → D1 → Edit**，範本沒有就加一條。
   - 建立後 token 只會顯示一次，直接貼到下一步，不要存在別的地方。
2. 查帳號 ID，在已經登入的電腦上跑：

   ```sh
   npx cf whoami
   ```

   `Accounts` 底下帳號名稱旁邊那串就是帳號 ID。

3. 到 GitHub 的 repo：**Settings → Secrets and variables → Actions → New repository secret**，新增兩個：
   - `CLOUDFLARE_API_TOKEN`：第 1 步的 token
   - `CLOUDFLARE_ACCOUNT_ID`：第 2 步的帳號 ID

設定好之後，到 **Actions → CI/CD → Run workflow** 選 `main` 手動跑一次，確認能部署。沒設定 secret 時，部署那一步會失敗並提示要設定哪兩個。

想要合併後先讓人按核准才部署：到 **Settings → Environments → production** 勾選 **Required reviewers**。

## 誰看得到、誰能寫

目前任何拿到網址的人都能玩、看到排行榜上的名字，也能送出分數。伺服器會擋掉不合理的資料：

- 名字 1 到 16 個字。
- 次數必須是非負整數，上限一百萬。
- 手速（1 秒最多幾下）上限 20：遊戲裡兩下最少隔 55 毫秒，1 秒最多 19 下。
- 時間格式要正確。
- 日期只收前後兩天。
- 內容大小有上限。
- 每筆紀錄的總次數只增不減。

每台裝置的紀錄編號（sid）是寫入那一筆的唯一憑證，API 不會把任何人的 sid 回傳出去。

如果只想讓公司的人進來，可以在 Cloudflare 後台用 **Zero Trust → Access** 替這個網址加上 email 驗證，只允許公司網域的信箱登入，程式不用改。Zero Trust 有免費方案，人數上限以官方價格頁為準。

## 費用估算（免費方案）

- Workers 免費方案每天 10 萬次請求；只有打 `/api` 才算，遊戲頁面本身的靜態檔免費、不限次數。
- D1 免費方案每天讀 500 萬列、寫 10 萬列。

遊戲的請求頻率：

- 排行榜：看榜時每 4 秒抓一次，玩的時候每 10 秒，分頁在背景就不抓。
- 寫入：有新出手時最多每 4 秒寫一次。

以 20 個人、每人每天開 2 小時估算，一天大約 1.5 萬到 3 萬次請求，D1 讀取不到 100 萬列，都在免費額度內。

## API

| 方法 | 路徑 | 說明 |
| --- | --- | --- |
| GET | `/api/days/:day/plays` | 某天所有人的紀錄。帶標頭 `x-beatboss-sid: <自己的 sid>` 時，自己那筆會標成 `self: true` |
| PUT | `/api/days/:day/plays/:sid` | 寫入或更新自己那一筆，內容是 `{ name, total, kos, maxCombo, maxRate, bins, vic, title }`（`maxRate`、`title` 選填） |

- `day` 是玩家當地日期 `YYYY-MM-DD`。
- `bins` 是每分鐘的次數，例如 `{ "09:10": 5 }`。
- `vic` 是三個角色各被打幾下：`alpaca`、`persimmon`、`marketer`（古菇顧）。
- `title` 是職稱編號，0（實習生）到 8（董事長），只升不降。
- `maxRate` 是今天任何 1 秒內最多打幾下（0 到 20），只升不降。

## 資料表

```sql
plays (day, sid, name, total, kos, max_combo, bins, vic, updated_at, title, max_rate)  -- 主鍵 (day, sid)
```

舊資料不會自動刪除。要清掉某天以前的紀錄，可以自己執行（會真的刪資料，請先確認）：

```sh
npx cf d1 list   # 查 beatboss-db 的 uuid
npx cf d1 raw <uuid> --sql "DELETE FROM plays WHERE day < '2026-01-01'"
```
