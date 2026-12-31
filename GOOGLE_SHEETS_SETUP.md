# Google 試算表串接設定｜雲樹文具工作室

本專案已放入 Apps Script 程式：`apps-script/Code.gs`。GitHub Pages 本身是靜態網站，Google 試算表資料與扣庫存必須透過 Apps Script Web App 執行。

## A. 建立商品／訂單試算表

1. 登入要管理官網訂單的 Google 帳號。
2. 開啟 https://script.google.com/ ，建立「新專案」。
3. 將本資料夾的 `apps-script/Code.gs` 全部貼到 Apps Script 編輯器，儲存。
4. 在上方函式清單選擇 `setupSpreadsheet`，按「執行」並完成 Google 權限授權。
5. 開啟「執行記錄」，複製輸出的 Google 試算表網址。程式會建立三張工作表：Products、Orders、OrderItems。

## B. 填入商品資料

在 Products 工作表第 1 列欄位名稱不要更動，從第 2 列開始新增商品：

| 欄位 | 說明 |
|---|---|
| barcode | 國際條碼，建議先將整欄設為純文字 |
| name | 商品名稱 |
| category | 商品分類 |
| price | 售價（新台幣） |
| stock | 官網可售庫存 |
| image | 第 1 張商品圖片網址，可留白 |
| image2 | 第 2 張商品圖片網址，可留白 |
| image3 | 第 3 張商品圖片網址，可留白 |
| image4 | 第 4 張商品圖片網址，可留白 |
| image5 | 第 5 張商品圖片網址，可留白 |
| image6 | 第 6 張商品圖片網址，可留白 |
| active | TRUE 顯示商品；FALSE 隱藏商品 |

商品上架、價格與庫存都在這張 Products 工作表管理。這是官網獨立庫存，不含門市銷售。

## C. 部署 Apps Script Web App

1. 在 Apps Script 右上角按「部署」→「新增部署」。
2. 類型選「網頁應用程式」。
3. 執行身分選「我」。
4. 存取權選「所有人」（官網訪客需能讀取公開商品並送出訂單）。
5. 按「部署」，複製結尾為 `/exec` 的網頁應用程式網址。

此網址是公開訂單入口。不要把 Google 試算表設為公開編輯；訪客只透過程式讀取上架商品及新增訂單。Apps Script 程式會在伺服器端核對最新價格和庫存，並使用 LockService 排隊處理下單，避免同時購買造成庫存超賣。

## D. 將 API 網址接到官網

1. 回到 GitHub 的 `crowss199/sean0226` Repository。
2. 開啟 `index.html`，按鉛筆編輯。
3. 找到 `const CONFIG={apiUrl:"",iopenUrl:` 這一行。
4. 將 `apiUrl:""` 改為 `apiUrl:"你的 Apps Script /exec 網址"`，保留雙引號。
5. Commit changes。等 GitHub Pages 部署完成後，重新整理官網。

## E. 訂單如何處理

顧客送出訂單後：
- Orders：一筆訂單主檔，狀態為「待確認」。
- OrderItems：訂單內每個商品各一列。
- Products：按試算表中的最新庫存扣除數量。
- 訂單不提供線上金流，也沒有 Excel 匯出功能。
- iOPEN Mall 僅保留官網導流連結；不包含賣貨便。

## 注意

- 此架構的庫存只供官網使用，不會記錄或扣除門市銷售。
- 上架商品資料會公開顯示在網站，請不要在 Products 放置成本、供應商或其他機密欄位。
- 正式營運前，先用一項測試商品做小額測試訂單，確認 Orders、OrderItems 與 Products 庫存均正確，再開放顧客使用。


## F. 若下單後顯示「送出逾時」

如果這份 Apps Script 已經部署過舊版本，GitHub 更新 `apps-script/Code.gs` 不會自動更新 Google Apps Script 專案。請同步更新部署版本：

1. 開啟你原本部署的 Google Apps Script 專案。
2. 將 GitHub 最新版 `apps-script/Code.gs` 程式完整貼入編輯器並儲存。
3. 按「部署」→「管理部署作業」。
4. 找到目前使用的網頁應用程式，按鉛筆「編輯」。
5. 版本選「新增版本」，再按「部署」。
6. 網頁應用程式網址應維持原本的 `/exec` 網址，不必修改官網 `index.html`。

最新版已調整為從 Apps Script 回應頁的最外層視窗傳回訂單結果，並在 Orders 工作表自動增加 `requestId` 欄。若同一筆訂單因逾時而重送，程式會比對 `requestId`，避免再次建立訂單及再次扣庫存。既有試算表不必手動新增欄位，更新後第一次收到新訂單時會自動補上。

重要：逾時不代表訂單一定失敗。請先核對 Orders、OrderItems 與 Products。若仍顯示逾時，先不要建立新購物車訂單；更新 Apps Script 並部署新版本後，再用原本頁面「重新確認訂單」重送同一筆請求。


## G. 官網購物流程更新

目前官網已移除購物車、結帳表單及官網訂單送出功能。顧客會從商品卡片上的 iOPEN Mall 圖示前往官方賣場完成購買。
- Google 試算表仍負責提供官網商品展示、價格及庫存資訊。
- 官網不會接收或記錄購物訂單。
- iOPEN Mall 訂單不會自動同步扣減這份 Google 試算表的 Products 庫存；請依實際庫存自行更新試算表。
- Apps Script 中保留的訂單 API 不再由目前官網呼叫。


## H. 設定每項商品自己的 iOPEN Mall 網址

官網商品卡不再直接連到整個 iOPEN Mall 賣場首頁。每項商品會依 Products 工作表的 `mallUrl` 欄位，前往該商品自己的 iOPEN Mall 商品頁。

1. 開啟原本的 Apps Script 專案。
2. 將 GitHub 最新版 `apps-script/Code.gs` 完整貼上並儲存。
3. 在 Apps Script 函式清單選擇 `logProductManagementUrl`，按「執行」。
4. 開啟「執行記錄」，複製「商品管理工作表」網址並打開。
5. 在 Products 工作表最右側找到 `mallUrl` 欄。第一次讀取新版商品 API 時，若原本沒有此欄，會自動新增。
6. 每一列商品在 mallUrl 欄填入該商品的完整 iOPEN Mall 商品網址，例如從該商品頁瀏覽器網址列複製的網址。不要填整個賣場首頁網址。
7. 回到官網重新整理，該商品卡片就會顯示「前往此商品 iOPEN Mall 頁面」按鈕。

如果剛更新 Apps Script，請按「部署」→「管理部署作業」→ 鉛筆編輯 → 版本選「新增版本」→「部署」。沿用原本的 /exec 網址。


## I. 每項商品設定多張圖片

新版官網支援每項商品最多 6 張圖片。請在 Products 工作表同一列依序填入：`image`、`image2`、`image3`、`image4`、`image5`、`image6`，每個欄位放一張圖片的完整網址；沒有使用的欄位可留白。商品卡會顯示第一張圖片，點擊後可在相簿中使用左右箭頭或下方縮圖切換其他照片。

若原本的 Apps Script 專案尚未更新，請先將 Repository 中最新版 `apps-script/Code.gs` 全部貼回原專案並儲存，再到「部署」→「管理部署作業」→ 編輯目前的 Web App → 版本選「新增版本」→「部署」。更新後第一次讀取商品資料時，程式會自動在 Products 最右側補上缺少的 `image2` 至 `image6` 欄位。請使用可公開讀取的圖片網址，並在手機或無痕視窗測試圖片是否能正常開啟。


## J. 編輯官網公告、問與答及聯絡方式

這三個區塊由 Google 試算表管理，不需要直接修改 HTML。

### 1. 同步 Apps Script 並建立工作表

1. 開啟原本的 Google Apps Script 專案。
2. 將 GitHub 最新版 `apps-script/Code.gs` 全部貼入並取代舊程式，儲存。
3. 在函式選單選擇 `logProductManagementUrl`，按「執行」。
4. 回到原本的 Google 試算表，確認新增 `Announcements`、`FAQ`、`Contact` 三張工作表。
5. 在 Apps Script 按「部署」→「管理部署作業」→ 編輯目前的 Web App → 版本選「新增版本」→「部署」。沿用原本的 `/exec` 網址，不必修改官網 API 網址。

### 2. Announcements（公告管理）

| 欄位 | 填寫方式 |
|---|---|
| active | TRUE 顯示；FALSE 隱藏 |
| sortOrder | 顯示順序，填 1、2、3… |
| title | 公告標題 |
| content | 公告內容，可換行 |
| startDate | 開始日期，格式 YYYY-MM-DD；留白代表立即開始 |
| endDate | 結束日期，格式 YYYY-MM-DD；留白代表不設定期限 |

只有 active 為 TRUE 且在日期範圍內的公告才會顯示。

### 3. FAQ（問與答管理）

| 欄位 | 填寫方式 |
|---|---|
| active | TRUE 顯示；FALSE 隱藏 |
| sortOrder | 顯示順序，填 1、2、3… |
| question | 常見問題 |
| answer | 回答內容，可換行 |

每一列就是一組問與答，官網會顯示成可展開的問題清單。

### 4. Contact（聯絡方式管理）

| 欄位 | 填寫方式 |
|---|---|
| active | TRUE 顯示；FALSE 隱藏 |
| sortOrder | 顯示順序，填 1、2、3… |
| label | 項目名稱，例如 LINE 官方帳號、客服電話、Email、Facebook、Instagram、門市地址、營業時間 |
| value | 顧客看到的內容，例如 LINE ID、電話、Email 或地址 |
| url | 可填 `https://`、`tel:` 或 `mailto:` 連結；不需要連結可留白 |

例如 LINE 官方帳號可將 label 填為「LINE 官方帳號」、value 填入帳號說明、url 填入 LINE 加入好友網址。電話 url 可填 `tel:+886...`，Email url 可填 `mailto:xxx@example.com`。只填希望公開給所有訪客看到的聯絡資訊。

### 5. 日常修改

日後只要在這三張工作表新增或修改資料，並把 active 設為 TRUE／FALSE，即可控制官網顯示內容。儲存試算表後官網下次讀取時就會取得新內容，不需要重新部署。只有修改 Apps Script 程式時才需要重新部署。


## K. 買家留言表單與 Email 通知

官網「買家留言」讓訪客填寫姓名、Email 和留言內容。留言不會公開顯示在網站；系統會寄到 Contact 工作表所設定的客服信箱，並將內容留存在 Messages 工作表。

### 1. 設定收件信箱

在 `Contact` 工作表，確認有一列是店家收件信箱：

| 欄位 | 填寫方式 |
|---|---|
| active | TRUE |
| sortOrder | 可填 1 或其他順序 |
| label | EMAIL 或 電子郵件（也可沿用其他名稱，只要 value 或 url 有有效 Email） |
| value | 店家完整 Email，例如 shop@example.com |
| url | 可填 `mailto:shop@example.com`；若 value 已經是完整 Email，可留白 |

網站會把這個 Email 作為買家留言通知收件地址。請使用你確實能收信的信箱，並確認只公開你願意讓顧客看到的聯絡資訊。

### 2. 建立留言紀錄表

在 Apps Script 函式選單執行 `logProductManagementUrl()`。程式會自動建立 `Messages` 工作表，欄位為：`createdAt`、`name`、`email`、`message`、`recipient`、`status`。買家送出的留言會保存在這裡，狀態欄會記錄已寄送或寄送失敗。

### 3. 授權寄送 Email

1. 先儲存最新版 `apps-script/Code.gs`。
2. 確認 Contact 工作表已填好收件信箱。
3. 在 Apps Script 函式選單選擇 `authorizeMessageNotifications`，按「執行」。
4. 第一次執行時，依 Google 畫面完成權限授權。這個函式只檢查寄信權限與每日可寄送額度，不會寄出測試郵件。

留言通知由這個 Apps Script 專案的 Google 帳號透過 Google Apps Script MailApp 寄出。Google 郵件服務有每日寄送額度，額度用完時表單會提示稍後再試。

### 4. 重新部署

在 Apps Script 按「部署」→「管理部署作業」→ 編輯目前的 Web App → 版本選「新增版本」→「部署」。沿用既有的 `/exec` 網址，不需要修改官網的 API 網址。

### 5. 買家如何留言

買家在官網「買家留言」填寫姓名、Email 及留言內容，按「送出留言」。成功後系統會顯示送出成功；店家會收到通知 Email，郵件的回覆地址會設為買家填寫的 Email，方便直接回覆。留言也會同步保存在 Messages 工作表。

表單有基本的機器人隱藏欄位及同一 Email 每 60 秒一次的提交限制；這是基本防護，並非完整 CAPTCHA。請定期檢查 Messages 工作表，避免漏看通知郵件。


## L. 官網 Email 收集功能

官網新增「新品與優惠通知」表單。訪客輸入 Email 並勾選明確同意後，Email 會保存到 Google 試算表的 `EmailSubscribers` 工作表。這個功能目前只收集及管理名單，不會自動寄送電子報或行銷郵件。

### 1. 更新 Apps Script 並建立名單表

1. 開啟原本的 Google Apps Script 專案。
2. 將 GitHub 最新版 `apps-script/Code.gs` 全部貼入，取代原本的程式並儲存。
3. 在函式選單選擇 `logProductManagementUrl`，按「執行」。
4. 回到 Google 試算表，確認新增 `EmailSubscribers` 工作表。
5. 在 Apps Script 點「部署」→「管理部署作業」→ 編輯目前的 Web App → 版本選「新增版本」→「部署」。沿用原本的 `/exec` 網址。

### 2. EmailSubscribers 欄位說明

| 欄位 | 用途 |
|---|---|
| subscribedAt | 訂閱或重新同意的時間 |
| email | 訪客 Email 地址 |
| consent | 訪客已勾選同意 |
| source | 名單來源（官網） |
| status | 訂閱狀態（訂閱中／已退訂） |

同一個 Email 不會重複新增。若名單中已有該 Email 且狀態為「訂閱中」，官網會提示已在名單；若先前狀態改為「已退訂」，訪客再次填寫並勾選同意後，會重新啟用訂閱狀態。店家可在工作表將 status 改為「已退訂」以停止將該 Email 用於後續通知。

### 3. 訪客如何加入

訪客在官網導覽列選「Email 訂閱」，輸入 Email，勾選同意接收新品與優惠通知，再按「加入通知名單」。成功後 Email 會保存於 `EmailSubscribers`，不會公開顯示在網站。

### 4. 使用與退訂提醒

目前這個功能只建立及收集名單，尚未建立群發電子報功能；新增 Email 不代表系統會自動寄出促銷郵件。若收到訪客退訂要求，請先在 `EmailSubscribers` 將對應資料的 status 改為 `已退訂`，之後使用名單寄送通知時務必排除該筆資料。請只對已明確同意的地址寄送相關資訊，並妥善保管名單。


## M. 每項商品新增蝦皮購物連結

每個商品可同時設定 iOPEN Mall 與蝦皮商品頁網址。商品卡會保留綠色的「前往7-11 iOPEN MALL下單」按鈕，並在設定蝦皮網址時額外顯示橘色的「前往蝦皮購物下單」按鈕。

### 1. 更新 Apps Script

1. 開啟原本的 Apps Script 專案。
2. 將 GitHub 最新版 `apps-script/Code.gs` 全部貼入並儲存。
3. 在函式選單執行 `logProductManagementUrl()`，程式會在 Products 工作表自動補上 `shopeeUrl` 欄位（若尚未存在）。
4. 重新部署 Web App：部署 → 管理部署作業 → 編輯 → 版本選「新增版本」→ 部署。

### 2. 填寫商品蝦皮網址

在 Products 工作表找到最右側的 `shopeeUrl` 欄，每一列填入該商品自己的蝦皮商品網址，例如：

`https://shopee.tw/商品頁網址`

請從蝦皮該商品的「分享」功能複製商品網址，貼到對應商品那一列。網址需為 HTTPS，支援 `shopee.tw`、`www.shopee.tw` 或 `s.shopee.tw` 網域。沒有蝦皮賣場的商品可留白，官網就不會顯示蝦皮按鈕。

### 3. 官網呈現方式

- iOPEN Mall：綠色按鈕「前往7-11 iOPEN MALL下單」。
- 蝦皮：橘色按鈕「前往蝦皮購物下單」。
- 每個按鈕都會開啟該商品自己的賣場頁面。
- 未填寫 `shopeeUrl` 的商品不會顯示蝦皮按鈕。

儲存試算表後重新整理官網即可更新商品連結；Apps Script 程式更新時才需要重新部署。


## N. 官網流量計數器

官網頁尾會顯示累計瀏覽次數及今日瀏覽次數，數據保存在 Google 試算表的 `Traffic` 工作表。

### 1. 更新 Apps Script

1. 將最新版 `apps-script/Code.gs` 全部貼入原有 Apps Script 專案並儲存。
2. 執行 `logProductManagementUrl()`，確認建立 `Traffic` 工作表。
3. 部署 → 管理部署作業 → 編輯現有 Web App → 版本選「新增版本」→ 部署。

### 2. Traffic 工作表欄位

| 欄位 | 說明 |
|---|---|
| date | 統計日期（台灣時間） |
| views | 當日瀏覽次數 |
| updatedAt | 當日最後一次計數時間 |

### 3. 計數方式

官網在每個瀏覽器分頁工作階段第一次開啟時記錄一次；同一分頁重新整理不會重複加算。另開新分頁或新的瀏覽器工作階段會再計一次。因此這是簡易瀏覽次數計數器，不是精準的不重複訪客數，也不是 Google Analytics。系統不保存訪客 IP 或 Email。自動化程式或爬蟲若載入網站，仍可能被計入。

### 4. 從哪個網站進入

新增 `TrafficSources` 工作表，欄位為：`date`、`source`、`medium`、`campaign`、`views`、`updatedAt`。每筆首次造訪會按日期、來源、媒介及活動名稱累計。

- `source`：來源網域，例如 `google.com`、`facebook.com`、`instagram.com`；若有 UTM 標記，優先使用 `utm_source`。
- `medium`：連結上的 `utm_medium`，例如 `social`、`email`。
- `campaign`：連結上的 `utm_campaign`，可用來區分活動。
- 沒有來源資訊時會記為「直接／未知」。

**建議在社群貼文、LINE 訊息及廣告使用專屬網址：**

| 分享位置 | 建議網址 |
|---|---|
| Facebook | `https://crowss199.github.io/sean0226/?utm_source=facebook&utm_medium=social` |
| Instagram | `https://crowss199.github.io/sean0226/?utm_source=instagram&utm_medium=social` |
| LINE | `https://crowss199.github.io/sean0226/?utm_source=line&utm_medium=chat` |
| 蝦皮聊聊／其他網站 | 將 `utm_source` 改成相應來源名稱 |

瀏覽器提供的 `document.referrer` 可能因隱私設定、App 內建瀏覽器或來源網站策略而空白或只提供網域；這時會記為「直接／未知」，或以分享連結的 UTM 標記辨識。瀏覽器參照來源通常只提供網域，不保證能知道使用者原本所在的完整頁面。詳見 MDN 對 [Document.referrer](https://developer.mozilla.org/en-US/docs/Web/API/Document/referrer) 及 [Referrer-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) 的說明。
