/**
 * 雲樹文具工作室｜Google 試算表訂單與庫存 API
 * 先執行 setupSpreadsheet() 建立資料表，再部署為 Web App。
 */

const CONFIG = {
  SPREADSHEET_ID_PROPERTY: 'YUNSHU_SPREADSHEET_ID',
  WEBSITE_ORIGIN: 'https://crowss199.github.io',
  SHEETS: {
    PRODUCTS: 'Products',
    ORDERS: 'Orders',
    ITEMS: 'OrderItems'
  },
  HEADERS: {
    Products: ['barcode', 'name', 'category', 'price', 'stock', 'image', 'active', 'mallUrl'],
    Orders: ['orderId', 'createdAt', 'customerName', 'phone', 'email', 'note', 'total', 'status', 'requestId'],
    OrderItems: ['orderId', 'barcode', 'productName', 'price', 'quantity', 'subtotal']
  }
};

/**
 * 第一次使用時執行一次，會建立新的 Google 試算表並記住 ID。
 * 執行完成後，從「執行記錄」取得試算表網址。
 */
function setupSpreadsheet() {
  const ss = SpreadsheetApp.create('雲樹文具工作室_商品庫存與訂單');
  const names = [CONFIG.SHEETS.PRODUCTS, CONFIG.SHEETS.ORDERS, CONFIG.SHEETS.ITEMS];

  const first = ss.getSheets()[0];
  first.setName(names[0]);

  names.forEach((name, index) => {
    const sheet = index === 0 ? first : ss.insertSheet(name);
    const headers = CONFIG.HEADERS[name];
    sheet.clear();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.autoResizeColumns(1, headers.length);
  });

  // 國際條碼與電話必須以文字保存，避免前導 0 消失或變成科學記號。
  ss.getSheetByName(CONFIG.SHEETS.PRODUCTS).getRange('A:A').setNumberFormat('@');
  ss.getSheetByName(CONFIG.SHEETS.ORDERS).getRange('D:D').setNumberFormat('@');
  ss.getSheetByName(CONFIG.SHEETS.ITEMS).getRange('B:B').setNumberFormat('@');

  PropertiesService.getScriptProperties()
    .setProperty(CONFIG.SPREADSHEET_ID_PROPERTY, ss.getId());

  Logger.log('雲樹文具工作室試算表已建立：' + ss.getUrl());
  return ss.getUrl();
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  if (action !== 'products') {
    return jsonOutput_({ success: false, message: 'Unknown action' });
  }

  try {
    const result = { success: true, products: getProducts_() };
    const prefix = (e.parameter && e.parameter.prefix) || '';
    // 僅允許單一 JavaScript 函式名稱，供唯讀 JSONP 讀取商品。
    if (prefix && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(prefix)) {
      return ContentService.createTextOutput(prefix + '(' + JSON.stringify(result) + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return jsonOutput_(result);
  } catch (err) {
    return jsonOutput_({ success: false, message: err.message || '讀取商品失敗' });
  }
}

function doPost(e) {
  let requestId = '';
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) throw new Error('缺少訂單資料');
    const payload = JSON.parse(raw);
    requestId = String(payload.requestId || (e.parameter && e.parameter.requestId) || '');
    if (payload.action !== 'createOrder') throw new Error('不支援的操作');
    if (payload.website) throw new Error('無效的訂單');

    const result = createOrder_(payload);
    return postMessageOutput_({
      source: 'YUNSHU_ORDER',
      requestId: requestId,
      success: true,
      orderId: result.orderId,
      total: result.total
    });
  } catch (err) {
    return postMessageOutput_({
      source: 'YUNSHU_ORDER',
      requestId: requestId || String((e && e.parameter && e.parameter.requestId) || ''),
      success: false,
      message: err.message || '訂單送出失敗'
    });
  }
}

function getProducts_() {
  const sheet = getSpreadsheet_().getSheetByName(CONFIG.SHEETS.PRODUCTS);
  if (!sheet) throw new Error('找不到 Products 工作表');

  // 舊試算表會自動新增 mallUrl 欄，不需重建試算表，也不會影響原有商品資料。
  let lastColumn = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0]
    .map(value => String(value).trim());
  if (!headers.includes('mallUrl')) {
    lastColumn += 1;
    sheet.getRange(1, lastColumn).setValue('mallUrl');
    sheet.getRange(1, lastColumn).setNumberFormat('@');
    headers.push('mallUrl');
  }

  if (sheet.getLastRow() < 2) return [];
  const col = name => headers.indexOf(name);
  const barcodeCol = col('barcode');
  const nameCol = col('name');
  const categoryCol = col('category');
  const priceCol = col('price');
  const stockCol = col('stock');
  const imageCol = col('image');
  const activeCol = col('active');
  const mallUrlCol = col('mallUrl');

  if ([barcodeCol, nameCol, priceCol, stockCol].some(index => index < 0)) {
    throw new Error('Products 欄位名稱不完整，請勿更改第一列欄位名稱');
  }

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
  return rows.filter(row => {
    const active = activeCol < 0 ? '' : String(row[activeCol]).trim().toLowerCase();
    return row[barcodeCol] && row[nameCol] &&
      (active === '' || active === 'true' || active === 'yes' || active === '是' || active === '1');
  }).map(row => ({
    barcode: String(row[barcodeCol]).trim(),
    name: String(row[nameCol]).trim(),
    category: categoryCol < 0 ? '' : String(row[categoryCol]).trim(),
    price: Number(row[priceCol]) || 0,
    stock: Math.max(0, Number(row[stockCol]) || 0),
    image: imageCol < 0 ? '' : String(row[imageCol]).trim(),
    mallUrl: mallUrlCol < 0 ? '' : String(row[mallUrlCol]).trim()
  }));
}

function createOrder_(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = getSpreadsheet_();
    const productSheet = ss.getSheetByName(CONFIG.SHEETS.PRODUCTS);
    const orderSheet = ss.getSheetByName(CONFIG.SHEETS.ORDERS);
    const itemSheet = ss.getSheetByName(CONFIG.SHEETS.ITEMS);
    if (!productSheet || !orderSheet || !itemSheet) {
      throw new Error('試算表工作表不完整，請先確認 Products、Orders、OrderItems 三張工作表');
    }

    // 每筆請求使用固定 requestId；即使瀏覽器逾時後重送，也不得重複建立訂單或扣庫存。
    const requestId = String(payload.requestId || '').trim().slice(0, 120);
    const requestIdColumn = ensureRequestIdColumn_(orderSheet);
    if (requestId) {
      const lastOrderRow = orderSheet.getLastRow();
      if (lastOrderRow >= 2) {
        const existingIds = orderSheet.getRange(2, requestIdColumn, lastOrderRow - 1, 1).getDisplayValues();
        const existingIndex = existingIds.findIndex(row => row[0] === requestId);
        if (existingIndex !== -1) {
          const existingRow = existingIndex + 2;
          return {
            orderId: orderSheet.getRange(existingRow, 1).getDisplayValue(),
            total: Number(orderSheet.getRange(existingRow, 7).getValue()) || 0,
            duplicateRequest: true
          };
        }
      }
    }

    const customer = payload.customer || {};
    const name = cleanText_(customer.name, 80);
    const phone = cleanText_(customer.phone, 40);
    const email = cleanText_(customer.email, 120);
    const note = cleanText_(customer.note, 500);
    if (!name || !phone) throw new Error('請填寫訂購人姓名與聯絡電話');

    const submitted = Array.isArray(payload.items) ? payload.items : [];
    if (submitted.length < 1 || submitted.length > 40) throw new Error('訂單商品筆數不正確');

    const lastRow = productSheet.getLastRow();
    if (lastRow < 2) throw new Error('目前沒有可購買的商品');
    const productRows = productSheet.getRange(2, 1, lastRow - 1, 7).getValues();
    const productMap = new Map();

    productRows.forEach((row, index) => {
      const barcode = String(productSheet.getRange(index + 2, 1).getDisplayValue()).trim();
      if (!barcode) return;
      const active = String(row[6]).trim().toLowerCase();
      if (active === '' || active === 'true' || active === 'yes' || active === '是' || active === '1') {
        productMap.set(barcode, {
          rowNumber: index + 2,
          barcode: barcode,
          name: String(row[1] || ''),
          price: Number(row[3]) || 0,
          stock: Number(row[4]) || 0
        });
      }
    });

    const validatedItems = [];
    const stockChanges = [];
    let total = 0;
    const seen = new Set();

    submitted.forEach(item => {
      const barcode = String(item.barcode || '').trim();
      const quantity = Number(item.quantity);
      if (!barcode || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        throw new Error('商品條碼或購買數量不正確');
      }
      if (seen.has(barcode)) throw new Error('訂單內有重複商品，請重新整理購物車');
      seen.add(barcode);

      const product = productMap.get(barcode);
      if (!product) throw new Error('商品不存在或已停止販售：' + barcode);
      if (product.stock < quantity) {
        throw new Error(product.name + ' 庫存不足，目前剩餘 ' + product.stock + ' 件');
      }

      const subtotal = product.price * quantity;
      total += subtotal;
      validatedItems.push([
        '', product.barcode, safeCellText_(product.name), product.price, quantity, subtotal
      ]);
      stockChanges.push({ rowNumber: product.rowNumber, newStock: product.stock - quantity });
    });

    const now = new Date();
    const orderId = 'YS' + Utilities.formatDate(now, 'Asia/Taipei', 'yyyyMMddHHmmss') +
      String(Math.floor(Math.random() * 9000) + 1000);
    const createdAt = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy/MM/dd HH:mm:ss');

    // 先完成資料記錄，再扣庫存；所有下單程序由 ScriptLock 序列化，避免同時超賣。
    orderSheet.appendRow([
      orderId, createdAt, safeCellText_(name), safeCellText_(phone),
      safeCellText_(email), safeCellText_(note), total, '待確認', ''
    ]);
    const orderRow = orderSheet.getLastRow();
    validatedItems.forEach(row => row[0] = orderId);
    itemSheet.getRange(itemSheet.getLastRow() + 1, 1, validatedItems.length, 6).setValues(validatedItems);

    stockChanges.forEach(change => {
      productSheet.getRange(change.rowNumber, 5).setValue(change.newStock);
    });

    // 所有資料及庫存均成功更新後，才登記 requestId，供逾時重試時查重。
    if (requestId) orderSheet.getRange(orderRow, requestIdColumn).setValue(requestId);
    return { orderId: orderId, total: total };
  } finally {
    lock.releaseLock();
  }
}


/**
 * 取得商品管理試算表網址。可在 Apps Script 編輯器執行此函式，
 * 再從「執行記錄」複製網址，用來開啟 Products 商品管理工作表。
 */
function logProductManagementUrl() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEETS.PRODUCTS);
  if (!sheet) throw new Error('找不到 Products 工作表');

  // 先替既有商品管理表新增 mallUrl 欄位，保留所有原有商品資料。
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0]
    .map(value => String(value).trim());
  if (!headers.includes('mallUrl')) {
    sheet.getRange(1, lastColumn + 1).setValue('mallUrl');
    sheet.getRange(1, lastColumn + 1, sheet.getMaxRows(), 1).setNumberFormat('@');
  }

  Logger.log('商品管理試算表：' + ss.getUrl());
  Logger.log('商品管理工作表：' + ss.getUrl() + '#gid=' + sheet.getSheetId());
  return ss.getUrl();
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_ID_PROPERTY);
  if (!id) throw new Error('尚未建立商品試算表，請先執行 setupSpreadsheet()');
  return SpreadsheetApp.openById(id);
}

function cleanText_(value, maxLength) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function safeCellText_(value) {
  const text = String(value == null ? '' : value);
  return /^[=+@-]/.test(text) ? "'" + text : text;
}

function jsonOutput_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureRequestIdColumn_(orderSheet) {
  const lastColumn = Math.max(orderSheet.getLastColumn(), 1);
  const headers = orderSheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];
  let column = headers.indexOf('requestId') + 1;
  if (!column) {
    column = lastColumn + 1;
    orderSheet.getRange(1, column).setValue('requestId');
    orderSheet.getRange(1, column, orderSheet.getMaxRows(), 1).setNumberFormat('@');
  }
  return column;
}

function postMessageOutput_(data) {
  const serialized = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<script>window.top.postMessage(' + serialized + ',' +
    JSON.stringify(CONFIG.WEBSITE_ORIGIN) + ');</script></body></html>';
  return HtmlService.createHtmlOutput(html)
    // 訂單回覆要從最外層 Apps Script 頁框傳回 GitHub Pages 官網。
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
