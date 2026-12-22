# 雲樹文具工作室官網

品牌：雲樹文具工作室  
風格：日系奶茶咖啡棕  
部署平台：GitHub Pages  
商品資料與庫存：Google 試算表 + Apps Script  
購買方式：各商品分別連結至自己的 iOPEN Mall 商品頁

## 網站功能
- 商品分類、商品搜尋
- 可編輯最新公告、常見問答及聯絡方式，內容由 Google 試算表同步
- 買家可透過留言表單留下姓名、Email 與訊息；留言寄到店家信箱並私下保存於 Messages 工作表
- 訪客可自願訂閱新品與優惠通知；Email 經同意後保存於 EmailSubscribers 工作表，並有訂閱狀態與重複檢查
- 每項商品最多可設定 6 張圖片，點擊商品圖片可開啟相簿、切換照片或點選縮圖
- 由 Google 試算表 Products 工作表讀取商品、價格、官網庫存及個別賣場網址
- 每項商品卡片只連結到該商品自己的 iOPEN Mall 網址（支援 mall.iopenmall.tw 原始網址及 17url.cc 短網址）
- 若商品尚未填入 mallUrl，商品卡顯示「賣場網址尚未設定」，不會導向整個賣場首頁
- 已移除官網購物車、結帳表單及官網訂單功能
- 不包含門市銷售、7-ELEVEN 賣貨便或官網金流

## 商品管理
在 Google 試算表的 Products 工作表，最後新增的 `mallUrl` 欄填入個別商品網址，例如 `https://mall.iopenmall.tw/000967/商品頁路徑`。Apps Script 讀取商品時會自動補上缺少的 mallUrl 欄位。

可在 Apps Script 編輯器執行 `logProductManagementUrl()`，再從執行記錄複製 Products 商品管理工作表網址。

商品圖片可依序填入 `image`、`image2`、`image3`、`image4`、`image5`、`image6`，每欄放一張可公開讀取的圖片網址。新版 Apps Script 會自動補上缺少的圖片欄位。

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → main → /(root) → Save。

官網：https://crowss199.github.io/sean0226/

## 商品資料同步
網站從 `apps-script/Code.gs` 的 `doGet?action=products` 讀取 Products 工作表。請保留 `index.html` 的 Apps Script `CONFIG.apiUrl`。

## 公告、問與答及聯絡方式

官網已加入「最新公告」、「問與答」及「聯絡我們」區塊，均由 Google 試算表的 Announcements、FAQ、Contact 工作表管理。手機版導覽列也可直接開啟這三個區塊。詳細設定請參閱 `GOOGLE_SHEETS_SETUP.md`。

## 買家留言

官網「買家留言」表單會將買家姓名、Email 及留言內容寄送至 Contact 工作表設定的客服信箱，並保存在 Messages 工作表；留言不會公開顯示。首次啟用需在 Apps Script 執行 `authorizeMessageNotifications()` 授權寄信，再部署最新版 Web App。詳細步驟見 `GOOGLE_SHEETS_SETUP.md`。

## Email 收集

官網「Email 訂閱」會收集訪客主動提供且勾選同意的 Email，保存於 Google 試算表 `EmailSubscribers` 工作表。現階段只收集名單，不會自動寄送電子報。請參閱 `GOOGLE_SHEETS_SETUP.md` 的 Email 收集設定說明。
