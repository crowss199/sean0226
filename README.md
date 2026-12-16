# 雲樹文具工作室官網

品牌：雲樹文具工作室  
風格：黑白日系極簡  
部署平台：GitHub Pages  
商品、庫存與訂單資料：Google 試算表 + Apps Script

## 網站功能
- 商品分類、商品搜尋、購物車、數量修改與刪除
- 由 Google 試算表 Products 工作表讀取商品與官網庫存
- 顧客下單後寫入 Orders、OrderItems，並扣除官網庫存
- iOPEN Mall 官方賣場連結：https://mall.iopenmall.tw/011553/
- 不包含門市銷售、7-ELEVEN 賣貨便、線上金流或 Excel 訂單匯出

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → main → /(root) → Save。

預計官網：https://crowss199.github.io/sean0226/

## 必要串接步驟
官網程式已放入 `apps-script/Code.gs`，但必須由網站管理者在自己的 Google 帳號執行初始化及部署 Web App，取得 `/exec` 網址後填入 `index.html` 的 `CONFIG.apiUrl`，商品同步與正式下單才會啟用。

完整步驟請看 [Google 試算表串接設定](GOOGLE_SHEETS_SETUP.md)。
