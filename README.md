# 雲樹文具工作室官網

品牌：雲樹文具工作室  
風格：日系奶茶咖啡棕  
部署平台：GitHub Pages  
商品資料與庫存：Google 試算表 + Apps Script  
購買方式：每項商品可分別連結至 iOPEN Mall 與蝦皮商品頁

## 網站功能
- 商品分類、商品搜尋
- 可編輯最新公告，內容由 Google 試算表 Announcements 工作表同步
- 買家可透過留言表單留下姓名、Email 與訊息；留言寄到店家信箱並私下保存於 Messages 工作表
- 訪客可自願訂閱新品與優惠通知；Email 經同意後保存於 EmailSubscribers 工作表，並有訂閱狀態與重複檢查
- 頁尾顯示累計及今日瀏覽次數，記錄於 Traffic 工作表
- 每項商品最多可設定 6 張圖片，點擊商品圖片可開啟相簿、切換照片或點選縮圖
- 由 Google 試算表 Products 工作表讀取商品、價格、官網庫存及個別賣場網址
- 每項商品可分別設定自己的 iOPEN Mall 與蝦皮商品網址；商品卡會顯示綠色 iOPEN MALL 按鈕及橘色蝦皮按鈕
- 若商品尚未填入 mallUrl，商品卡顯示「賣場網址尚未設定」，不會導向整個賣場首頁
- 已移除官網購物車、結帳表單及官網訂單功能
- 不包含門市銷售、7-ELEVEN 賣貨便或官網金流

## 商品管理
在 Google 試算表的 Products 工作表，`mallUrl` 欄填入個別 iOPEN Mall 網址，`shopeeUrl` 欄填入個別蝦皮商品網址。Apps Script 會自動補上缺少的欄位。

可在 Apps Script 編輯器執行 `logProductManagementUrl()`，再從執行記錄複製 Products 商品管理工作表網址。

商品圖片可依序填入 `image`、`image2`、`image3`、`image4`、`image5`、`image6`，每欄放一張可公開讀取的圖片網址。新版 Apps Script 會自動補上缺少的圖片欄位。

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → main → /(root) → Save。

官網：https://crowss199.github.io/sean0226/

## 商品資料同步
網站從 `apps-script/Code.gs` 的 `doGet?action=products` 讀取 Products 工作表。請保留 `index.html` 的 Apps Script `CONFIG.apiUrl`。

## 最新公告

官網「最新公告」由 Google 試算表的 `Announcements` 工作表管理。店家可設定標題、內容、排序及顯示日期。

## 買家留言

官網「買家留言」表單會將買家姓名、Email 及留言內容寄送至 Contact 工作表設定的客服信箱，並保存在 Messages 工作表；留言不會公開顯示。首次啟用需在 Apps Script 執行 `authorizeMessageNotifications()` 授權寄信，再部署最新版 Web App。詳細步驟見 `GOOGLE_SHEETS_SETUP.md`。

## Email 收集

官網「Email 訂閱」會收集訪客主動提供且勾選同意的 Email，保存於 Google 試算表 `EmailSubscribers` 工作表。現階段只收集名單，不會自動寄送電子報。請參閱 `GOOGLE_SHEETS_SETUP.md` 的 Email 收集設定說明。

## 官網流量統計

頁尾流量計數器顯示累計瀏覽次數與今日瀏覽次數，日統計保存於 Google 試算表的 `Traffic` 工作表。詳細設定請參閱 `GOOGLE_SHEETS_SETUP.md`。

流量來源追蹤：`TrafficSources` 工作表會按每日來源網域、媒介與活動名稱彙總瀏覽次數。若社群 App 不傳送 referrer，建議使用含 `utm_source` 的專屬分享網址。
