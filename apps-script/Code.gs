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
    ITEMS: 'OrderItems',
    ANNOUNCEMENTS: 'Announcements',
    FAQ: 'FAQ',
    CONTACT: 'Contact',
    MESSAGES: 'Messages',
    SUBSCRIBERS: 'EmailSubscribers',
    TRAFFIC: 'Traffic'
  },
  HEADERS: {
    Products: ['barcode', 'name', 'category', 'price', 'stock', 'image', 'active', 'mallUrl', 'image2', 'image3', 'image4', 'image5', 'image6', 'shopeeUrl'],
    Orders: ['orderId', 'createdAt', 'customerName', 'phone', 'email', 'note', 'total', 'status', 'requestId'],
    OrderItems: ['orderId', 'barcode', 'productName', 'price', 'quantity', 'subtotal'],
    Announcements: ['active', 'sortOrder', 'title', 'content', 'startDate', 'endDate'],
    FAQ: ['active', 'sortOrder', 'question', 'answer'],
    Contact: ['active', 'sortOrder', 'label', 'value', 'url'],
    Messages: ['createdAt', 'name', 'email', 'message', 'recipient', 'status'],
    EmailSubscribers: ['subscribedAt', 'email', 'consent', 'source', 'status'],
    Traffic: ['date', 'views', 'updatedAt'],
    TrafficSources: ['date', 'source', 'medium', 'campaign', 'views', 'updatedAt']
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
  const prefix = (e && e.parameter && e.parameter.prefix) || '';
  const output = data => {
    if (prefix && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(prefix)) {
      return ContentService.createTextOutput(prefix + '(' + JSON.stringify(data) + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return jsonOutput_(data);
  };

  try {
    let result;
    if (action === 'products') {
      result = { success: true, products: getProducts_() };
    } else if (action === 'siteContent') {
      result = { success: true, ...getSiteContent_() };
    } else if (action === 'trackVisit') {
      result = { success: true, ...recordTrafficVisit_(e.parameter.source, e.parameter.medium, e.parameter.campaign) };
    } else if (action === 'trafficStats') {
      result = { success: true, ...getTrafficStats_() };
    } else {
      return output({ success: false, message: '不支援的資料讀取項目：' + action });
    }
    return output(result);
  } catch (err) {
    return output({ success: false, message: err.message || '讀取資料失敗' });
  }
}


/**
 * 簡易流量計數：只統計每日瀏覽次數，不保存 IP、Email 或其他個人資料。
 * 前端會以 sessionStorage 避免同一分頁工作階段重複計數。
 */
function getTrafficSheet_() {
  const ss = getSpreadsheet_();
  return ensureHeadersSheet_(ss, CONFIG.SHEETS.TRAFFIC, CONFIG.HEADERS.Traffic);
  ensureHeadersSheet_(ss, 'TrafficSources', CONFIG.HEADERS.TrafficSources);
}

function getTrafficStats_() {
  const sheet = getTrafficSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { totalViews: 0, todayViews: 0 };

  const rows = sheet.getRange(2, 1, lastRow - 1, 2).getDisplayValues();
  const today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  let totalViews = 0;
  let todayViews = 0;
  rows.forEach(row => {
    const date = String(row[0] || '').trim();
    const views = Math.max(0, Number(row[1]) || 0);
    totalViews += views;
    if (date === today) todayViews += views;
  });
  return { totalViews: totalViews, todayViews: todayViews };
}

function normalizeTrafficLabel_(value, fallback, maxLength) {
  let text = String(value || '').trim();
  if (!text) return fallback;

  // 若傳入 URL，只保留網域；不保存路徑、查詢參數或完整網址。
  if (/^https?:\/\//i.test(text)) {
    try {
      text = new URL(text).hostname;
    } catch (error) {
      return fallback;
    }
  }

  text = text.toLowerCase().replace(/^www\./, '');
  text = text.replace(/[^a-z0-9._\-\u3400-\u9fff]/g, '').slice(0, maxLength);
  return text || fallback;
}

function getTrafficSourceSheet_() {
  const ss = getSpreadsheet_();
  return ensureHeadersSheet_(ss, 'TrafficSources', CONFIG.HEADERS.TrafficSources);
}

function recordTrafficSource_(today, source, medium, campaign, updatedAt) {
  const sheet = getTrafficSourceSheet_();
  const lastRow = sheet.getLastRow();
  let rowNumber = 0;

  if (lastRow >= 2) {
    const rows = sheet.getRange(2, 1, lastRow - 1, 4).getDisplayValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === today &&
          String(rows[i][1] || '').trim() === source &&
          String(rows[i][2] || '').trim() === medium &&
          String(rows[i][3] || '').trim() === campaign) {
        rowNumber = i + 2;
        break;
      }
    }
  }

  if (rowNumber) {
    const views = Math.max(0, Number(sheet.getRange(rowNumber, 5).getValue()) || 0);
    sheet.getRange(rowNumber, 5, 1, 2).setValues([[views + 1, updatedAt]]);
  } else {
    sheet.appendRow([
      today,
      safeCellText_(source),
      safeCellText_(medium),
      safeCellText_(campaign),
      1,
      updatedAt
    ]);
  }
}

function recordTrafficVisit_(sourceValue, mediumValue, campaignValue) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
    const updatedAt = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd HH:mm:ss');

    const source = normalizeTrafficLabel_(sourceValue, '直接／未知', 120);
    const medium = normalizeTrafficLabel_(mediumValue, '', 80);
    const campaign = normalizeTrafficLabel_(campaignValue, '', 120);

    const sheet = getTrafficSheet_();
    const lastRow = sheet.getLastRow();
    let rowNumber = 0;

    if (lastRow >= 2) {
      const dates = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
      for (let i = 0; i < dates.length; i++) {
        if (String(dates[i][0] || '').trim() === today) {
          rowNumber = i + 2;
          break;
        }
      }
    }

    if (rowNumber) {
      const currentViews = Math.max(0, Number(sheet.getRange(rowNumber, 2).getValue()) || 0);
      sheet.getRange(rowNumber, 2, 1, 2).setValues([[currentViews + 1, updatedAt]]);
    } else {
      sheet.appendRow([today, 1, updatedAt]);
    }

    recordTrafficSource_(today, source, medium, campaign, updatedAt);
    return getTrafficStats_();
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  let requestId = '';
  let responseSource = 'YUNSHU_ORDER';
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) throw new Error('缺少表單資料');
    const payload = JSON.parse(raw);
    requestId = String(payload.requestId || (e.parameter && e.parameter.requestId) || '');

    if (payload.action === 'sendMessage') {
      responseSource = 'YUNSHU_MESSAGE';
      const result = createCustomerMessage_(payload);
      return postMessageOutput_({
        source: responseSource,
        success: true,
        message: '留言已成功送出，謝謝你的聯絡！',
        messageId: result.messageId
      });
    }

    if (payload.action === 'subscribeEmail') {
      responseSource = 'YUNSHU_SUBSCRIBE';
      const result = createEmailSubscription_(payload);
      return postMessageOutput_({
        source: responseSource,
        success: true,
        alreadySubscribed: result.alreadySubscribed,
        message: result.alreadySubscribed
          ? '這個 Email 已經在訂閱名單中，謝謝！'
          : '訂閱成功！之後有新品與優惠資訊時，會寄送到你的信箱。'
      });
    }

    if (payload.action !== 'createOrder') throw new Error('不支援的操作');
    if (payload.website) throw new Error('無效的訂單');

    const result = createOrder_(payload);
    return postMessageOutput_({
      source: responseSource,
      requestId: requestId,
      success: true,
      orderId: result.orderId,
      total: result.total
    });
  } catch (err) {
    return postMessageOutput_({
      source: responseSource,
      requestId: requestId || String((e && e.parameter && e.parameter.requestId) || ''),
      success: false,
      message: err.message || '送出失敗'
    });
  }
}

function ensureHeadersSheet_(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) sheet = ss.insertSheet(sheetName);
  if (sheet.getLastRow() === 0 || sheet.getRange(1, 1).getDisplayValue() === '') {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

function ensureProductColumns_(sheet) {
  let lastColumn = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0]
    .map(value => String(value).trim());
  ['mallUrl', 'image2', 'image3', 'image4', 'image5', 'image6', 'shopeeUrl'].forEach(header => {
    if (!headers.includes(header)) {
      lastColumn += 1;
      sheet.getRange(1, lastColumn).setValue(header);
      sheet.getRange(1, lastColumn).setNumberFormat('@');
      headers.push(header);
    }
  });
  return headers;
}

function getProducts_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEETS.PRODUCTS);
  if (!sheet) throw new Error('找不到 Products 工作表');
  const headers = ensureProductColumns_(sheet);
  if (sheet.getLastRow() < 2) return [];

  const col = name => headers.indexOf(name);
  const barcodeCol = col('barcode');
  const nameCol = col('name');
  const categoryCol = col('category');
  const priceCol = col('price');
  const stockCol = col('stock');
  const activeCol = col('active');
  const mallUrlCol = col('mallUrl');
  const shopeeUrlCol = col('shopeeUrl');
  const imageColumns = ['image', 'image2', 'image3', 'image4', 'image5', 'image6']
    .map(header => col(header)).filter(index => index >= 0);

  if ([barcodeCol, nameCol, priceCol, stockCol].some(index => index < 0)) {
    throw new Error('Products 欄位名稱不完整，請勿更改第一列欄位名稱');
  }

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
  return rows.filter(row => {
    const active = activeCol < 0 ? '' : String(row[activeCol]).trim().toLowerCase();
    return row[barcodeCol] && row[nameCol] &&
      (active === '' || active === 'true' || active === 'yes' || active === '是' || active === '1');
  }).map(row => {
    const images = imageColumns.map(index => String(row[index] || '').trim())
      .filter(url => /^https?:\/\//i.test(url));
    return {
      barcode: String(row[barcodeCol]).trim(),
      name: String(row[nameCol]).trim(),
      category: categoryCol < 0 ? '' : String(row[categoryCol]).trim(),
      price: Number(row[priceCol]) || 0,
      stock: Math.max(0, Number(row[stockCol]) || 0),
      image: images[0] || '',
      images: images,
      mallUrl: mallUrlCol < 0 ? '' : String(row[mallUrlCol]).trim(),
      shopeeUrl: shopeeUrlCol < 0 ? '' : String(row[shopeeUrlCol]).trim()
    };
  });
}

function getSiteContent_() {
  const ss = getSpreadsheet_();
  const announcementSheet = ensureHeadersSheet_(ss, CONFIG.SHEETS.ANNOUNCEMENTS, CONFIG.HEADERS.Announcements);
  const faqSheet = ensureHeadersSheet_(ss, CONFIG.SHEETS.FAQ, CONFIG.HEADERS.FAQ);
  const contactSheet = ensureHeadersSheet_(ss, CONFIG.SHEETS.CONTACT, CONFIG.HEADERS.Contact);
  const today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');

  const isActive = value => {
    const active = String(value || '').trim().toLowerCase();
    return active === 'true' || active === 'yes' || active === '是' || active === '1';
  };

  const announcementRows = announcementSheet.getLastRow() < 2 ? [] :
    announcementSheet.getRange(2, 1, announcementSheet.getLastRow() - 1, 6).getDisplayValues();
  const announcements = announcementRows.map(row => ({
    active: String(row[0]).trim().toLowerCase(),
    sortOrder: Number(row[1]) || 9999,
    title: String(row[2] || '').trim(),
    content: String(row[3] || '').trim(),
    startDate: String(row[4] || '').trim().replace(/\//g, '-'),
    endDate: String(row[5] || '').trim().replace(/\//g, '-')
  })).filter(item => {
    const startOk = !item.startDate || item.startDate <= today;
    const endOk = !item.endDate || item.endDate >= today;
    return isActive(item.active) && item.title && item.content && startOk && endOk;
  }).sort((a,b) => a.sortOrder-b.sortOrder);

  const faqRows = faqSheet.getLastRow() < 2 ? [] :
    faqSheet.getRange(2, 1, faqSheet.getLastRow() - 1, 4).getDisplayValues();
  const faqs = faqRows.map(row => ({
    active: String(row[0]).trim().toLowerCase(),
    sortOrder: Number(row[1]) || 9999,
    question: String(row[2] || '').trim(),
    answer: String(row[3] || '').trim()
  })).filter(item => isActive(item.active) && item.question && item.answer)
    .sort((a,b) => a.sortOrder-b.sortOrder);

  const contactRows = contactSheet.getLastRow() < 2 ? [] :
    contactSheet.getRange(2, 1, contactSheet.getLastRow() - 1, 5).getDisplayValues();
  const contacts = contactRows.map(row => ({
    active: String(row[0]).trim().toLowerCase(),
    sortOrder: Number(row[1]) || 9999,
    label: String(row[2] || '').trim(),
    value: String(row[3] || '').trim(),
    url: String(row[4] || '').trim()
  })).filter(item => isActive(item.active) && item.label && item.value)
    .sort((a,b) => a.sortOrder-b.sortOrder);

  return { announcements: announcements, faqs: faqs, contacts: contacts };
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

  ensureProductColumns_(sheet);
  ensureHeadersSheet_(ss, CONFIG.SHEETS.ANNOUNCEMENTS, CONFIG.HEADERS.Announcements);
  ensureHeadersSheet_(ss, CONFIG.SHEETS.FAQ, CONFIG.HEADERS.FAQ);
  ensureHeadersSheet_(ss, CONFIG.SHEETS.CONTACT, CONFIG.HEADERS.Contact);
  ensureHeadersSheet_(ss, CONFIG.SHEETS.MESSAGES, CONFIG.HEADERS.Messages);
  ensureHeadersSheet_(ss, CONFIG.SHEETS.SUBSCRIBERS, CONFIG.HEADERS.EmailSubscribers);
  ensureHeadersSheet_(ss, CONFIG.SHEETS.TRAFFIC, CONFIG.HEADERS.Traffic);

  Logger.log('商品管理工作表：' + ss.getUrl() + '#gid=' + sheet.getSheetId());
  Logger.log('公告管理工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName(CONFIG.SHEETS.ANNOUNCEMENTS).getSheetId());
  Logger.log('Q&A 管理工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName(CONFIG.SHEETS.FAQ).getSheetId());
  Logger.log('聯絡方式管理工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName(CONFIG.SHEETS.CONTACT).getSheetId());
  Logger.log('買家留言紀錄工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName(CONFIG.SHEETS.MESSAGES).getSheetId());
  Logger.log('Email 訂閱名單工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName(CONFIG.SHEETS.SUBSCRIBERS).getSheetId());
  Logger.log('官網流量統計工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName(CONFIG.SHEETS.TRAFFIC).getSheetId());
  Logger.log('官網來源統計工作表：' + ss.getUrl() + '#gid=' + ss.getSheetByName('TrafficSources').getSheetId());
  return ss.getUrl();
}


/**
 * 讀取 Contact 工作表的公開客服 Email，作為留言通知收件匣。
 * label 請填 EMAIL、Email 或 電子郵件；value 填完整信箱。
 */

function createEmailSubscription_(payload) {
  if (String(payload.website || '').trim()) {
    throw new Error('表單驗證失敗，請重新整理後再試');
  }

  const email = cleanMessageText_(payload.email, 254).toLowerCase();
  const consent = payload.consent === true || String(payload.consent || '').toLowerCase() === 'true';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('請填寫正確的 Email 地址');
  }
  if (!consent) {
    throw new Error('請先勾選同意接收新品與優惠通知');
  }

  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email);
  const throttleKey = 'email_subscriber_' + Utilities.base64EncodeWebSafe(digest);
  const cache = CacheService.getScriptCache();
  if (cache.get(throttleKey)) {
    throw new Error('剛剛已送出，請稍候 1 分鐘再試');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureHeadersSheet_(ss, CONFIG.SHEETS.SUBSCRIBERS, CONFIG.HEADERS.EmailSubscribers);
    const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd HH:mm:ss');
    const lastRow = sheet.getLastRow();
    let existingRow = 0;

    if (lastRow >= 2) {
      const values = sheet.getRange(2, 2, lastRow - 1, 1).getDisplayValues();
      for (let i = 0; i < values.length; i++) {
        if (String(values[i][0] || '').trim().toLowerCase() === email) {
          existingRow = i + 2;
          break;
        }
      }
    }

    if (existingRow) {
      const currentStatus = String(sheet.getRange(existingRow, 5).getDisplayValue() || '').trim();
      if (currentStatus === '訂閱中') {
        cache.put(throttleKey, '1', 60);
        return { alreadySubscribed: true };
      }
      sheet.getRange(existingRow, 1, 1, 5).setValues([[
        now,
        safeCellText_(email),
        '已同意',
        '官網',
        '訂閱中'
      ]]);
    } else {
      sheet.appendRow([
        now,
        safeCellText_(email),
        '已同意',
        '官網',
        '訂閱中'
      ]);
    }

    cache.put(throttleKey, '1', 60);
    return { alreadySubscribed: false };
  } finally {
    lock.releaseLock();
  }
}

function getMessageRecipient_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEETS.CONTACT);
  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error('請先在 Contact 工作表設定收件 Email');
  }
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues();
  const candidates = rows.filter(row => {
    const active = String(row[0] || '').trim().toLowerCase();
    const label = String(row[2] || '').trim().toLowerCase();
    const value = String(row[3] || '').trim();
    const url = String(row[4] || '').trim();
    const enabled = active === 'true' || active === 'yes' || active === '是' || active === '1';
    return enabled && (
      /(email|e-mail|電子郵件|電子信箱|客服信箱)/i.test(label) ||
      value.indexOf('@') >= 0 ||
      /^mailto:/i.test(url)
    );
  }).sort((a, b) => {
    const aLabel = /(email|e-mail|電子郵件|電子信箱|客服信箱)/i.test(String(a[2] || '')) ? 0 : 1;
    const bLabel = /(email|e-mail|電子郵件|電子信箱|客服信箱)/i.test(String(b[2] || '')) ? 0 : 1;
    return aLabel - bLabel;
  });
  for (let i = 0; i < candidates.length; i++) {
    const value = String(candidates[i][3] || '').trim();
    const url = String(candidates[i][4] || '').trim();
    const fromUrl = /^mailto:/i.test(url) ? url.replace(/^mailto:/i, '').split('?')[0].trim() : '';
    const email = (value.indexOf('@') >= 0 ? value : fromUrl).trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email;
  }
  throw new Error('找不到有效的收件信箱。請在 Contact 工作表設定 EMAIL、電子郵件或 mailto 連結');
}

function cleanMessageText_(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

function createCustomerMessage_(payload) {
  // Honeypot：一般訪客不會看到或填寫 website 欄位。
  if (String(payload.website || '').trim()) throw new Error('表單驗證失敗，請重新整理後再試');
  const name = cleanMessageText_(payload.name, 80);
  const email = cleanMessageText_(payload.email, 254).toLowerCase();
  const message = cleanMessageText_(payload.message, 3000);
  if (!name) throw new Error('請填寫姓名或稱呼');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('請填寫正確的 Email 地址');
  if (message.length < 2) throw new Error('留言內容至少需要 2 個字');
  if (message.length > 3000) throw new Error('留言內容不可超過 3000 個字');

  const cache = CacheService.getScriptCache();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email);
  const throttleKey = 'guestbook_' + Utilities.base64EncodeWebSafe(digest);
  if (cache.get(throttleKey)) throw new Error('這個 Email 剛剛已送出留言，請稍候 1 分鐘再試');

  const recipient = getMessageRecipient_();
  if (MailApp.getRemainingDailyQuota() < 1) {
    throw new Error('目前已達 Google 郵件每日寄送額度，請稍後再試');
  }

  const ss = getSpreadsheet_();
  const sheet = ensureHeadersSheet_(ss, CONFIG.SHEETS.MESSAGES, CONFIG.HEADERS.Messages);
  const now = new Date();
  const createdAt = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy/MM/dd HH:mm:ss');
  const messageId = 'MSG' + Utilities.formatDate(now, 'Asia/Taipei', 'yyyyMMddHHmmss') +
    String(Math.floor(Math.random() * 9000) + 1000);

  // 先寫入試算表留底，即使郵件寄送失敗也保留留言內容。
  sheet.appendRow([
    createdAt,
    safeCellText_(name),
    safeCellText_(email),
    safeCellText_(message),
    recipient,
    '準備寄送'
  ]);
  const rowNumber = sheet.getLastRow();

  const subject = '【雲樹文具工作室】收到新的網站留言 ' + messageId;
  const body = [
    '雲樹文具工作室收到一筆新的網站留言。',
    '',
    '留言編號：' + messageId,
    '留言時間：' + createdAt,
    '買家姓名：' + name,
    '買家 Email：' + email,
    '',
    '留言內容：',
    message,
    '',
    '可直接回覆這封郵件與買家聯絡。'
  ].join('\n');

  try {
    MailApp.sendEmail({
      to: recipient,
      replyTo: email,
      subject: subject,
      body: body,
      name: '雲樹文具工作室｜網站留言'
    });
    sheet.getRange(rowNumber, 6).setValue('已寄送');
    cache.put(throttleKey, '1', 60);
  } catch (mailError) {
    sheet.getRange(rowNumber, 6).setValue('寄送失敗：' + cleanMessageText_(mailError.message, 180));
    throw new Error('留言已保存，但通知 Email 寄送失敗：' + (mailError.message || '未知錯誤'));
  }

  return { messageId: messageId };
}

/**
 * 首次啟用留言通知前，請在 Apps Script 編輯器手動執行一次。
 * 這會要求授權 MailApp 寄信權限，不會寄出測試郵件。
 */
function authorizeMessageNotifications() {
  const recipient = getMessageRecipient_();
  const quota = MailApp.getRemainingDailyQuota();
  Logger.log('留言通知收件信箱：' + recipient);
  Logger.log('目前每日剩餘郵件收件者額度：' + quota);
  return '郵件授權已完成，留言通知收件信箱已設定。';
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
