# 雲樹文具工作室官網

GitHub Pages 靜態官網，品牌採黑白日系簡約設計。

## 部署
1. Repository Settings → Pages
2. Build and deployment 選 Deploy from a branch
3. Branch 選 main，資料夾選 /(root)，按 Save
4. 網址為 https://crowss199.github.io/sean0226/

## Google 試算表串接尚待設定
目前網站包含商品展示、搜尋、分類、購物車與訂單表單前端。請在 index.html 的 CONFIG.apiUrl 填入 Google Apps Script Web App URL，才會讀取正式商品庫存並寫入訂單、原子扣庫存。
未連接前使用展示商品，且禁止正式下單。

Google 試算表建議工作表：
- Products：barcode, name, category, price, stock, image, active
- Orders：orderId, createdAt, customerName, phone, email, note, total, status
- OrderItems：orderId, barcode, productName, price, quantity, subtotal

Apps Script 需在伺服器端以 LockService 保護建立訂單及扣庫存流程，並驗證每項商品現有庫存後一次性寫入訂單與庫存，避免超賣。
