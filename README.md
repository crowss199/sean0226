# 雲樹文具工作室官網

品牌：雲樹文具工作室  
風格：黑白日系極簡  
部署平台：GitHub Pages  
商品資料與庫存：Google 試算表 + Apps Script  
購買方式：導向 iOPEN Mall 官方賣場

## 網站功能
- 商品分類、商品搜尋
- 由 Google 試算表 Products 工作表讀取商品、價格與官網庫存
- 每項商品卡片提供 iOPEN Mall 選購連結
- 頁首、商品區及頁尾均提供 iOPEN Mall 官方賣場入口
- 已移除官網購物車、結帳表單及官網訂單功能
- 不包含門市銷售、7-ELEVEN 賣貨便或官網金流

iOPEN Mall 官方賣場：https://mall.iopenmall.tw/000967/

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → main → /(root) → Save。

官網：https://crowss199.github.io/sean0226/

## 商品資料同步
網站從 `apps-script/Code.gs` 的 `doGet?action=products` 讀取 Products 工作表。請在 `index.html` 的 `CONFIG.apiUrl` 保留目前 Apps Script /exec 網址。
完整試算表設定請看 [Google 試算表串接設定](GOOGLE_SHEETS_SETUP.md)。

注意：目前官網只展示商品資訊，顧客點選商品卡上的 iOPEN Mall 圖示後，會前往官方賣場完成購買。官網不再收集訂單，也不會因 iOPEN Mall 的訂單自動扣減這份 Google 試算表庫存；如需反映最新庫存，請在 Products 工作表自行更新。
