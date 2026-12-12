/* =========================================================
   Es Degan Hj. Fadlan — Store, CRM & Financial Engine
   ========================================================= */
(function (global) {
  'use strict';

  var KEYS = {
    settings: 'edf_settings_v1',
    menu: 'edf_menu_v1',
    orders: 'edf_orders_v1',
    expenses: 'edf_expenses_v1',
    crmNotes: 'edf_crm_notes_v1',
    cart: 'edf_cart_v1'
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null || raw === undefined) return clone(fallback);
      return JSON.parse(raw);
    } catch (e) {
      return clone(fallback);
    }
  }

  function writeJson(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function initStorage() {
    var D = global.EsDeganDefaults;
    if (localStorage.getItem(KEYS.settings) === null) writeJson(KEYS.settings, D.DEFAULT_SETTINGS);
    if (localStorage.getItem(KEYS.menu) === null) writeJson(KEYS.menu, D.DEFAULT_MENU);
    if (localStorage.getItem(KEYS.orders) === null) writeJson(KEYS.orders, D.DEMO_ORDERS);
    if (localStorage.getItem(KEYS.expenses) === null) writeJson(KEYS.expenses, D.DEMO_EXPENSES);
    if (localStorage.getItem(KEYS.crmNotes) === null) writeJson(KEYS.crmNotes, D.DEMO_CRM_NOTES);
    if (localStorage.getItem(KEYS.cart) === null) writeJson(KEYS.cart, []);
  }

  function formatRupiah(amount) {
    var n = Math.round(Number(amount) || 0);
    var sign = n < 0 ? '-' : '';
    var absStr = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return sign + 'Rp ' + absStr;
  }

  function normalizePhone(raw) {
    var digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.indexOf('0') === 0) return '62' + digits.slice(1);
    if (digits.indexOf('8') === 0) return '62' + digits;
    return digits;
  }

  function formatDateID(isoOrDate) {
    var d = new Date(isoOrDate);
    if (isNaN(d.getTime())) return String(isoOrDate || '-');
    var pad = function (v) { return v < 10 ? '0' + v : '' + v; };
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function toYMD(isoOrDate) {
    var d = new Date(isoOrDate);
    if (isNaN(d.getTime())) return String(isoOrDate || '').slice(0, 10);
    var pad = function (v) { return v < 10 ? '0' + v : '' + v; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function generateOrderId(existingOrders) {
    var d = new Date();
    var pad = function (v) { return v < 10 ? '0' + v : '' + v; };
    var prefix = 'ED-' + String(d.getFullYear()).slice(-2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-';
    var maxSeq = 0;
    (existingOrders || []).forEach(function (o) {
      if (o.id && o.id.indexOf(prefix) === 0) {
        var tail = parseInt(o.id.slice(prefix.length), 10);
        if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
      }
    });
    var next = maxSeq + 1;
    var seqStr = next < 10 ? '00' + next : next < 100 ? '0' + next : '' + next;
    return prefix + seqStr;
  }

  /* ---------- Getters / Setters ---------- */
  function getSettings() {
    var defaults = global.EsDeganDefaults.DEFAULT_SETTINGS;
    var saved = readJson(KEYS.settings, defaults);
    var merged = Object.assign({}, defaults, saved);
    if (!merged.webhookUrl && defaults.webhookUrl) {
      merged.webhookUrl = defaults.webhookUrl;
    }
    return merged;
  }

  function saveSettings(next) {
    var merged = Object.assign({}, getSettings(), next);
    writeJson(KEYS.settings, merged);
    return merged;
  }

  function getMenu() {
    var items = readJson(KEYS.menu, global.EsDeganDefaults.DEFAULT_MENU);
    var defMap = {};
    (global.EsDeganDefaults.DEFAULT_MENU || []).forEach(function (d) { defMap[d.id] = d; });
    var updated = false;
    items = items.map(function (m) {
      var def = defMap[m.id];
      if (def && def.image) {
        var needsSvgMigration = (m.id === 'm7' || m.id === 'm8') && m.image && m.image.slice(-4) === '.jpg' && def.image.slice(-4) === '.svg';
        if (m.image === undefined || needsSvgMigration) {
          updated = true;
          return Object.assign({}, m, { image: def.image });
        }
      }
      return m;
    });
    if (updated) saveMenu(items);
    return items;
  }

  function saveMenu(items) {
    writeJson(KEYS.menu, items);
    return items;
  }

  function getOrders() {
    return readJson(KEYS.orders, []);
  }

  function saveOrders(orders) {
    writeJson(KEYS.orders, orders);
    return orders;
  }

  function getExpenses() {
    return readJson(KEYS.expenses, []);
  }

  function saveExpenses(expenses) {
    writeJson(KEYS.expenses, expenses);
    return expenses;
  }

  function getCrmNotes() {
    return readJson(KEYS.crmNotes, {});
  }

  function saveCrmNote(phone, noteText) {
    var norm = normalizePhone(phone);
    var notes = getCrmNotes();
    if (noteText && noteText.trim()) {
      notes[norm] = noteText.trim();
    } else {
      delete notes[norm];
    }
    writeJson(KEYS.crmNotes, notes);
    return notes;
  }

  function getCart() {
    return readJson(KEYS.cart, []);
  }

  function saveCart(cart) {
    writeJson(KEYS.cart, cart);
    return cart;
  }

  /* ---------- WhatsApp & Webhook ---------- */
  function buildWhatsAppOrderMessage(order, settings) {
    var s = settings || getSettings();
    var lines = [];
    lines.push('🥥 *PESANAN BARU - ' + s.storeName.toUpperCase() + '*');
    lines.push('━━━━━━━━━━━━━━━━━━━━');
    lines.push('No. Order : *' + order.id + '*');
    lines.push('Tanggal   : ' + formatDateID(order.createdAt));
    lines.push('Nama      : *' + order.customerName + '*');
    lines.push('No. WA    : ' + order.customerPhone);
    lines.push('Tipe      : ' + order.orderType);
    if (order.orderType === 'Antar') {
      lines.push('Alamat    : ' + (order.address || '-'));
    }
    lines.push('Pembayaran: ' + order.paymentMethod);
    lines.push('Sumber    : ' + (order.source || '-'));
    lines.push('');
    lines.push('*Daftar Pesanan:*');
    (order.items || []).forEach(function (it, idx) {
      var opt = [];
      if (it.sugar) opt.push('Gula: ' + it.sugar);
      if (it.ice) opt.push('Es: ' + it.ice);
      var optStr = opt.length ? ' (' + opt.join(', ') + ')' : '';
      lines.push((idx + 1) + '. ' + it.name + optStr + ' x' + it.qty + ' = ' + formatRupiah(it.price * it.qty));
      if (it.note) lines.push('   ↳ Catatan: ' + it.note);
    });
    lines.push('');
    lines.push('Subtotal  : ' + formatRupiah(order.subtotal));
    if (order.deliveryFee > 0) {
      lines.push('Ongkir    : ' + formatRupiah(order.deliveryFee));
    }
    lines.push('*TOTAL    : ' + formatRupiah(order.total) + '*');
    if (order.notes) {
      lines.push('Catatan   : ' + order.notes);
    }
    lines.push('━━━━━━━━━━━━━━━━━━━━');
    lines.push('Mohon konfirmasi pesanan saya ya Pak/Min 🙏');
    return lines.join('\n');
  }

  function buildWhatsAppUrl(phone, text) {
    var p = normalizePhone(phone);
    return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text || '');
  }

  function postToSheets(payload) {
    var settings = getSettings();
    var url = (settings.webhookUrl || '').trim();
    if (!url) return Promise.resolve({ skipped: true });
    try {
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return { ok: true }; });
      }).catch(function () {
        // Fallback no-cors bila redirect Apps Script memblokir baca respon
        return fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        }).then(function () {
          return { ok: true, opaque: true };
        }).catch(function () {
          return { ok: false };
        });
      });
    } catch (e) {
      return Promise.resolve({ ok: false });
    }
  }

  function syncOrderToWebhook(order) {
    return postToSheets({ action: 'new_order', order: order });
  }

  function syncSettingsToSheets(nextSettings, currentPin) {
    return postToSheets({
      action: 'save_settings',
      pin: currentPin || getSettings().adminPin || '1234',
      settings: nextSettings
    });
  }

  function syncMenuToSheets(menuItems) {
    return postToSheets({
      action: 'save_menu',
      pin: getSettings().adminPin || '1234',
      menu: menuItems || getMenu()
    });
  }

  function syncOrderStatusToSheets(orderId, status) {
    return postToSheets({
      action: 'update_order_status',
      pin: getSettings().adminPin || '1234',
      orderId: orderId,
      status: status
    });
  }

  function syncExpenseToSheets(expense) {
    return postToSheets({
      action: 'save_expense',
      pin: getSettings().adminPin || '1234',
      expense: expense
    });
  }

  function mergeRemoteMenu(remoteMenu) {
    var localMenu = getMenu();
    var localMap = {};
    localMenu.forEach(function (m) { localMap[m.id] = m; });
    var defMap = {};
    (global.EsDeganDefaults.DEFAULT_MENU || []).forEach(function (d) { defMap[d.id] = d; });

    var merged = remoteMenu.map(function (rm) {
      var prev = localMap[rm.id] || defMap[rm.id] || {};
      return {
        id: rm.id || prev.id,
        code: rm.code || prev.code || '',
        name: rm.name,
        category: rm.category || 'Cup Segar',
        price: Number(rm.price) || 0,
        hpp: rm.hpp !== undefined ? (Number(rm.hpp) || 0) : (Number(prev.hpp) || 0),
        badge: rm.badge !== undefined ? rm.badge : (prev.badge || ''),
        badgeType: rm.badgeType || prev.badgeType || '',
        emoji: rm.emoji || prev.emoji || '🥥',
        image: (rm.image && rm.image.trim()) ? rm.image.trim() : (prev.image || ''),
        accentBg: prev.accentBg || 'linear-gradient(135deg, #e5f8ea, #f7fbe8)',
        desc: rm.desc !== undefined ? rm.desc : (prev.desc || ''),
        available: rm.available !== false
      };
    });
    saveMenu(merged);
    return merged;
  }

  function fetchPublicConfigFromSheets() {
    var settings = getSettings();
    var url = (settings.webhookUrl || '').trim();
    if (!url) return Promise.resolve({ synced: false, skipped: true });
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    return fetch(url + sep + 'action=public_config&_t=' + Date.now())
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data || !data.ok) return { synced: false };
        if (data.settings) {
          var pub = data.settings;
          saveSettings({
            storeName: pub.storeName || settings.storeName,
            tagline: pub.tagline || settings.tagline,
            whatsappNumber: pub.whatsappNumber ? normalizePhone(pub.whatsappNumber) : settings.whatsappNumber,
            address: pub.address || settings.address,
            openHours: pub.openHours || settings.openHours,
            deliveryFee: pub.deliveryFee !== undefined ? (Number(pub.deliveryFee) || 0) : settings.deliveryFee
          });
        }
        if (Array.isArray(data.menu) && data.menu.length > 0) {
          mergeRemoteMenu(data.menu);
        }
        return { synced: true };
      })
      .catch(function () {
        return { synced: false };
      });
  }

  function parseWhatsAppOrderText(rawText) {
    var txt = String(rawText || '').replace(/\r/g, '');
    if (!txt.trim()) throw new Error('Teks pesan WhatsApp masih kosong.');

    var extractField = function (label) {
      var re = new RegExp('^\\s*' + label + '\\s*:\\s*(.+)$', 'im');
      var m = txt.match(re);
      return m ? m[1].replace(/\*/g, '').trim() : '';
    };

    var orderId = extractField('No\\. Order');
    var customerName = extractField('Nama') || 'Pelanggan WA';
    var customerPhone = normalizePhone(extractField('No\\. WA'));
    var orderTypeRaw = extractField('Tipe');
    var orderType = /antar/i.test(orderTypeRaw) ? 'Antar' : 'Ambil Sendiri';
    var address = extractField('Alamat') || '-';
    var paymentMethod = extractField('Pembayaran') || 'QRIS';
    var source = extractField('Sumber') || 'WhatsApp Langsung';
    var notes = extractField('Catatan');

    var menu = getMenu();
    var items = [];
    var lines = txt.split('\n');
    lines.forEach(function (line) {
      // Matches lines like: "1. Es Degan Gula Aren Asli (Gula: Normal, Es: Normal) x2 = Rp 26.000"
      var m = line.match(/^\s*\d+\.\s*(.+?)\s+x(\d+)\s*=\s*Rp\s*([\d.]+)/i);
      if (m) {
        var namePart = m[1].trim();
        var qty = Math.max(1, parseInt(m[2], 10) || 1);
        var lineSubtotal = parseInt(m[3].replace(/\./g, ''), 10) || 0;
        var sugar = 'Normal';
        var ice = 'Normal';

        var optMatch = namePart.match(/\(([^)]+)\)\s*$/);
        if (optMatch) {
          var optText = optMatch[1];
          namePart = namePart.slice(0, optMatch.index).trim();
          var sg = optText.match(/Gula:\s*([^,]+)/i);
          var ic = optText.match(/Es:\s*([^,]+)/i);
          if (sg) sugar = sg[1].trim();
          if (ic) ice = ic[1].trim();
        }

        var matched = menu.find(function (mi) {
          return mi.name.toLowerCase() === namePart.toLowerCase();
        });
        var unitPrice = matched ? matched.price : Math.round(lineSubtotal / qty);
        var unitHpp = matched ? matched.hpp : Math.round(unitPrice * 0.45);

        items.push({
          menuId: matched ? matched.id : '',
          name: matched ? matched.name : namePart,
          qty: qty,
          price: unitPrice,
          hpp: unitHpp,
          sugar: sugar,
          ice: ice,
          note: ''
        });
      }
    });

    if (items.length === 0) {
      throw new Error('Format item pesanan tidak ditemukan. Pastikan menyalin seluruh pesan order dari WhatsApp.');
    }

    var ongkirStr = extractField('Ongkir').replace(/\D+/g, '');
    var deliveryFee = ongkirStr ? parseInt(ongkirStr, 10) : (orderType === 'Antar' ? getSettings().deliveryFee : 0);

    return {
      id: orderId || undefined,
      customerName: customerName,
      customerPhone: customerPhone,
      orderType: orderType,
      address: address,
      paymentMethod: paymentMethod,
      source: source,
      notes: notes,
      deliveryFee: deliveryFee,
      items: items,
      status: 'Diproses'
    };
  }

  function pullAllFromSheets() {
    var settings = getSettings();
    var url = (settings.webhookUrl || '').trim();
    if (!url) {
      return Promise.reject(new Error('URL Webhook Google Sheets belum diisi di Pengaturan.'));
    }
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    var pin = encodeURIComponent(settings.adminPin || '1234');
    return fetch(url + sep + 'action=admin_pull&pin=' + pin + '&_t=' + Date.now())
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data || !data.ok) {
          throw new Error((data && data.error) || 'Respon Google Sheets tidak valid.');
        }

        var settingsUpdated = false;
        if (data.settings && Object.keys(data.settings).length > 0) {
          var rs = data.settings;
          saveSettings({
            storeName: rs.storeName || settings.storeName,
            tagline: rs.tagline || settings.tagline,
            whatsappNumber: rs.whatsappNumber ? normalizePhone(rs.whatsappNumber) : settings.whatsappNumber,
            address: rs.address || settings.address,
            openHours: rs.openHours || settings.openHours,
            deliveryFee: rs.deliveryFee !== undefined ? (Number(rs.deliveryFee) || 0) : settings.deliveryFee,
            adminPin: rs.adminPin || settings.adminPin
          });
          settingsUpdated = true;
        }

        var menuCount = 0;
        if (Array.isArray(data.menu) && data.menu.length > 0) {
          menuCount = mergeRemoteMenu(data.menu).length;
        }

        var addedOrders = 0;
        if (Array.isArray(data.orders)) {
          var existingOrders = getOrders();
          var existingOrderIds = {};
          existingOrders.forEach(function (o) { existingOrderIds[o.id] = true; });
          data.orders.forEach(function (remote) {
            if (remote && remote.id && !existingOrderIds[remote.id]) {
              existingOrders.unshift(remote);
              existingOrderIds[remote.id] = true;
              addedOrders++;
            }
          });
          if (addedOrders > 0) saveOrders(existingOrders);
        }

        var addedExpenses = 0;
        if (Array.isArray(data.expenses)) {
          var existingExp = getExpenses();
          var existingExpIds = {};
          existingExp.forEach(function (e) { existingExpIds[e.id] = true; });
          data.expenses.forEach(function (re) {
            if (re && re.id && !existingExpIds[re.id]) {
              existingExp.unshift(re);
              existingExpIds[re.id] = true;
              addedExpenses++;
            }
          });
          if (addedExpenses > 0) saveExpenses(existingExp);
        }

        return {
          addedOrders: addedOrders,
          addedExpenses: addedExpenses,
          menuCount: menuCount,
          settingsUpdated: settingsUpdated
        };
      });
  }

  function generateHostingDataJs() {
    var s = getSettings();
    var publicSettings = {
      storeName: s.storeName,
      tagline: s.tagline,
      whatsappNumber: s.whatsappNumber,
      address: s.address,
      openHours: s.openHours,
      deliveryFee: Number(s.deliveryFee) || 0,
      adminPin: '1234',
      webhookUrl: s.webhookUrl || '',
      demoMode: false
    };
    var cleanMenu = getMenu().map(function (m) {
      return {
        id: m.id,
        code: m.code || '',
        name: m.name,
        category: m.category,
        price: Number(m.price) || 0,
        hpp: Number(m.hpp) || 0,
        badge: m.badge || '',
        badgeType: m.badgeType || '',
        emoji: m.emoji || '🥥',
        image: m.image || '',
        accentBg: m.accentBg || 'linear-gradient(135deg, #e5f8ea, #f7fbe8)',
        desc: m.desc || '',
        available: m.available !== false
      };
    });

    return [
      '/* =========================================================',
      '   Es Degan Hj. Fadlan — Konfigurasi Toko & Menu Siap Hosting',
      '   Dihasilkan otomatis dari Admin Pribadi',
      '   ========================================================= */',
      '(function (global) {',
      "  'use strict';",
      '',
      '  var DEFAULT_SETTINGS = ' + JSON.stringify(publicSettings, null, 2) + ';',
      '',
      '  var DEFAULT_MENU = ' + JSON.stringify(cleanMenu, null, 2) + ';',
      '',
      '  global.EsDeganDefaults = {',
      '    DEFAULT_SETTINGS: DEFAULT_SETTINGS,',
      '    DEFAULT_MENU: DEFAULT_MENU,',
      '    DEMO_ORDERS: [],',
      '    DEMO_EXPENSES: [],',
      '    DEMO_CRM_NOTES: {}',
      '  };',
      '})(window);',
      ''
    ].join('\n');
  }

  /* ---------- Order Creation & Mutations ---------- */
  function createOrder(input) {
    var settings = getSettings();
    var menu = getMenu();
    var menuMap = {};
    menu.forEach(function (m) { menuMap[m.id] = m; });

    var items = (input.items || []).map(function (it) {
      var ref = menuMap[it.menuId] || {};
      var price = Number(it.price !== undefined ? it.price : ref.price) || 0;
      var hpp = Number(it.hpp !== undefined ? it.hpp : ref.hpp) || 0;
      var qty = Math.max(1, parseInt(it.qty, 10) || 1);
      return {
        menuId: it.menuId || ref.id || '',
        name: it.name || ref.name || 'Menu',
        qty: qty,
        price: price,
        hpp: hpp,
        sugar: it.sugar || 'Normal',
        ice: it.ice || 'Normal',
        note: (it.note || '').trim()
      };
    });

    var subtotal = items.reduce(function (sum, it) { return sum + (it.price * it.qty); }, 0);
    var totalHpp = items.reduce(function (sum, it) { return sum + (it.hpp * it.qty); }, 0);
    var orderType = input.orderType === 'Antar' ? 'Antar' : 'Ambil Sendiri';
    var deliveryFee = input.deliveryFee !== undefined
      ? Number(input.deliveryFee) || 0
      : (orderType === 'Antar' ? (Number(settings.deliveryFee) || 0) : 0);
    var total = subtotal + deliveryFee;
    var grossProfit = total - totalHpp;

    var orders = getOrders();
    var order = {
      id: input.id || generateOrderId(orders),
      createdAt: input.createdAt || new Date().toISOString(),
      customerName: (input.customerName || 'Pelanggan').trim(),
      customerPhone: normalizePhone(input.customerPhone),
      orderType: orderType,
      address: orderType === 'Antar' ? (input.address || '').trim() : '-',
      paymentMethod: input.paymentMethod || 'QRIS',
      source: input.source || 'Website',
      status: input.status || 'Menunggu WA',
      notes: (input.notes || '').trim(),
      items: items,
      subtotal: subtotal,
      deliveryFee: deliveryFee,
      total: total,
      totalHpp: totalHpp,
      grossProfit: grossProfit,
      isDemo: false
    };

    orders.unshift(order);
    saveOrders(orders);

    if (settings.demoMode) {
      saveSettings({ demoMode: false });
    }

    syncOrderToWebhook(order);

    var waMessage = buildWhatsAppOrderMessage(order, settings);
    var waUrl = buildWhatsAppUrl(settings.whatsappNumber, waMessage);

    return {
      order: order,
      waMessage: waMessage,
      waUrl: waUrl
    };
  }

  function updateOrderStatus(orderId, status) {
    var orders = getOrders();
    var updated = null;
    orders = orders.map(function (o) {
      if (o.id === orderId) {
        o.status = status;
        updated = o;
      }
      return o;
    });
    saveOrders(orders);
    syncOrderStatusToSheets(orderId, status);
    return updated;
  }

  function deleteOrder(orderId) {
    var orders = getOrders().filter(function (o) { return o.id !== orderId; });
    saveOrders(orders);
    return orders;
  }

  function addExpense(expInput) {
    var expenses = getExpenses();
    var item = {
      id: 'EXP-' + String(Date.now()).slice(-6),
      date: expInput.date || toYMD(new Date()),
      type: expInput.type === 'Masuk' ? 'Masuk' : 'Keluar',
      category: expInput.category || 'Operasional',
      description: (expInput.description || '').trim(),
      amount: Math.max(0, Number(expInput.amount) || 0),
      method: expInput.method || 'Tunai/COD',
      isDemo: false
    };
    expenses.unshift(item);
    saveExpenses(expenses);
    syncExpenseToSheets(item);
    return item;
  }

  function deleteExpense(expenseId) {
    var expenses = getExpenses().filter(function (e) { return e.id !== expenseId; });
    saveExpenses(expenses);
    return expenses;
  }

  /* ---------- CRM Aggregation & Evaluation ---------- */
  function computeCRMData() {
    var orders = getOrders().filter(function (o) { return o.status !== 'Dibatalkan'; });
    var notesMap = getCrmNotes();
    var map = {};

    orders.forEach(function (o) {
      var phone = normalizePhone(o.customerPhone) || ('GUEST-' + o.customerName);
      if (!map[phone]) {
        map[phone] = {
          phone: phone,
          name: o.customerName || 'Pelanggan',
          source: o.source || 'Website',
          orderCount: 0,
          totalSpent: 0,
          itemCounts: {},
          firstOrderDate: o.createdAt,
          lastOrderDate: o.createdAt
        };
      }
      var c = map[phone];
      c.orderCount += 1;
      c.totalSpent += Number(o.total) || 0;
      if (o.customerName) c.name = o.customerName;
      if (new Date(o.createdAt) < new Date(c.firstOrderDate)) c.firstOrderDate = o.createdAt;
      if (new Date(o.createdAt) > new Date(c.lastOrderDate)) c.lastOrderDate = o.createdAt;
      (o.items || []).forEach(function (it) {
        c.itemCounts[it.name] = (c.itemCounts[it.name] || 0) + (Number(it.qty) || 1);
      });
    });

    var now = Date.now();
    var profiles = Object.keys(map).map(function (k) {
      var c = map[k];
      var fav = '-';
      var maxQty = 0;
      Object.keys(c.itemCounts).forEach(function (itemName) {
        if (c.itemCounts[itemName] > maxQty) {
          maxQty = c.itemCounts[itemName];
          fav = itemName;
        }
      });

      var segment = 'Baru';
      if (c.orderCount >= 5 || c.totalSpent >= 150000) {
        segment = 'VIP';
      } else if (c.orderCount >= 2) {
        segment = 'Repeat';
      }

      var daysSinceLast = Math.floor((now - new Date(c.lastOrderDate).getTime()) / (1000 * 60 * 60 * 24));
      var evaluationStatus = 'Potensial Repeat';
      if (segment === 'VIP') {
        evaluationStatus = daysSinceLast > 14 ? 'VIP Perlu Sapaan' : 'Loyal / Pertahankan';
      } else if (daysSinceLast > 7) {
        evaluationStatus = 'Perlu Follow-Up WA';
      } else if (c.orderCount >= 2) {
        evaluationStatus = 'Pelanggan Aktif';
      }

      return {
        phone: c.phone,
        name: c.name,
        source: c.source,
        orderCount: c.orderCount,
        totalSpent: c.totalSpent,
        avgSpent: c.orderCount > 0 ? Math.round(c.totalSpent / c.orderCount) : 0,
        favoriteItem: fav,
        firstOrderDate: c.firstOrderDate,
        lastOrderDate: c.lastOrderDate,
        daysSinceLast: isNaN(daysSinceLast) ? 0 : daysSinceLast,
        segment: segment,
        evaluationStatus: evaluationStatus,
        notes: notesMap[c.phone] || ''
      };
    });

    profiles.sort(function (a, b) { return b.totalSpent - a.totalSpent; });
    return profiles;
  }

  /* ---------- Financial Report & Analytics ---------- */
  function inDateRange(isoOrYmd, filter) {
    if (!filter || (!filter.from && !filter.to)) return true;
    var ymd = toYMD(isoOrYmd);
    if (filter.from && ymd < filter.from) return false;
    if (filter.to && ymd > filter.to) return false;
    return true;
  }

  function computeFinancialReport(filter) {
    var allOrders = getOrders();
    var validOrders = allOrders.filter(function (o) {
      return o.status !== 'Dibatalkan' && inDateRange(o.createdAt, filter);
    });
    var expenses = getExpenses().filter(function (e) {
      return inDateRange(e.date, filter);
    });

    var productRevenue = 0;
    var deliveryRevenue = 0;
    var totalHpp = 0;
    var totalItemsSold = 0;
    var paymentBreakdown = { 'QRIS': 0, 'Tunai/COD': 0, 'Transfer Bank': 0 };
    var menuStats = {};
    var sourceBreakdown = {};
    var dailyMap = {};

    validOrders.forEach(function (o) {
      var sub = Number(o.subtotal) || 0;
      var ongkir = Number(o.deliveryFee) || 0;
      var hpp = Number(o.totalHpp) || 0;
      var total = Number(o.total) || 0;

      productRevenue += sub;
      deliveryRevenue += ongkir;
      totalHpp += hpp;

      var pm = o.paymentMethod || 'Tunai/COD';
      paymentBreakdown[pm] = (paymentBreakdown[pm] || 0) + total;

      var src = o.source || 'Website';
      sourceBreakdown[src] = (sourceBreakdown[src] || 0) + 1;

      var day = toYMD(o.createdAt);
      if (!dailyMap[day]) dailyMap[day] = { date: day, revenue: 0, profit: 0, orders: 0 };
      dailyMap[day].revenue += total;
      dailyMap[day].profit += (total - hpp);
      dailyMap[day].orders += 1;

      (o.items || []).forEach(function (it) {
        var q = Number(it.qty) || 0;
        totalItemsSold += q;
        if (!menuStats[it.name]) menuStats[it.name] = { name: it.name, qty: 0, revenue: 0 };
        menuStats[it.name].qty += q;
        menuStats[it.name].revenue += (Number(it.price) || 0) * q;
      });
    });

    var grossRevenue = productRevenue + deliveryRevenue;
    var grossProfit = grossRevenue - totalHpp;
    var grossMarginPct = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;

    var operatingExpenses = 0;
    var otherIncome = 0;
    var expenseByCategory = {};

    expenses.forEach(function (e) {
      var amt = Number(e.amount) || 0;
      if (e.type === 'Masuk') {
        otherIncome += amt;
      } else {
        operatingExpenses += amt;
        var cat = e.category || 'Lainnya';
        expenseByCategory[cat] = (expenseByCategory[cat] || 0) + amt;
      }
    });

    var netProfit = grossProfit + otherIncome - operatingExpenses;
    var netMarginPct = (grossRevenue + otherIncome) > 0
      ? (netProfit / (grossRevenue + otherIncome)) * 100
      : 0;

    var topMenus = Object.keys(menuStats).map(function (k) { return menuStats[k]; });
    topMenus.sort(function (a, b) { return b.qty - a.qty; });

    var dailySeries = Object.keys(dailyMap).sort().map(function (k) { return dailyMap[k]; });

    return {
      orderCount: validOrders.length,
      cancelledCount: allOrders.filter(function (o) { return o.status === 'Dibatalkan' && inDateRange(o.createdAt, filter); }).length,
      totalItemsSold: totalItemsSold,
      productRevenue: productRevenue,
      deliveryRevenue: deliveryRevenue,
      grossRevenue: grossRevenue,
      totalHpp: totalHpp,
      grossProfit: grossProfit,
      grossMarginPct: grossMarginPct,
      operatingExpenses: operatingExpenses,
      otherIncome: otherIncome,
      netProfit: netProfit,
      netMarginPct: netMarginPct,
      expenseByCategory: expenseByCategory,
      paymentBreakdown: paymentBreakdown,
      topMenus: topMenus,
      sourceBreakdown: sourceBreakdown,
      dailySeries: dailySeries,
      validOrders: validOrders,
      filteredExpenses: expenses
    };
  }

  /* ---------- Demo & Backup Controls ---------- */
  function clearDemoData() {
    var realOrders = getOrders().filter(function (o) { return !o.isDemo; });
    var realExpenses = getExpenses().filter(function (e) { return !e.isDemo; });
    saveOrders(realOrders);
    saveExpenses(realExpenses);
    writeJson(KEYS.crmNotes, {});
    saveSettings({ demoMode: false });
  }

  function resetToDemo() {
    var D = global.EsDeganDefaults;
    writeJson(KEYS.menu, clone(D.DEFAULT_MENU));
    writeJson(KEYS.orders, clone(D.DEMO_ORDERS));
    writeJson(KEYS.expenses, clone(D.DEMO_EXPENSES));
    writeJson(KEYS.crmNotes, clone(D.DEMO_CRM_NOTES));
    saveSettings({ demoMode: true });
  }

  function exportAllBackupJson() {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      menu: getMenu(),
      orders: getOrders(),
      expenses: getExpenses(),
      crmNotes: getCrmNotes()
    }, null, 2);
  }

  function importBackupJson(jsonText) {
    var data = JSON.parse(jsonText);
    if (data.settings) writeJson(KEYS.settings, data.settings);
    if (Array.isArray(data.menu)) writeJson(KEYS.menu, data.menu);
    if (Array.isArray(data.orders)) writeJson(KEYS.orders, data.orders);
    if (Array.isArray(data.expenses)) writeJson(KEYS.expenses, data.expenses);
    if (data.crmNotes && typeof data.crmNotes === 'object') writeJson(KEYS.crmNotes, data.crmNotes);
  }

  initStorage();

  global.EsDeganStore = {
    formatRupiah: formatRupiah,
    normalizePhone: normalizePhone,
    formatDateID: formatDateID,
    toYMD: toYMD,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getMenu: getMenu,
    saveMenu: saveMenu,
    getOrders: getOrders,
    saveOrders: saveOrders,
    getExpenses: getExpenses,
    saveExpenses: saveExpenses,
    getCrmNotes: getCrmNotes,
    saveCrmNote: saveCrmNote,
    getCart: getCart,
    saveCart: saveCart,
    buildWhatsAppOrderMessage: buildWhatsAppOrderMessage,
    buildWhatsAppUrl: buildWhatsAppUrl,
    parseWhatsAppOrderText: parseWhatsAppOrderText,
    fetchPublicConfigFromSheets: fetchPublicConfigFromSheets,
    syncSettingsToSheets: syncSettingsToSheets,
    syncMenuToSheets: syncMenuToSheets,
    pullAllFromSheets: pullAllFromSheets,
    generateHostingDataJs: generateHostingDataJs,
    createOrder: createOrder,
    updateOrderStatus: updateOrderStatus,
    deleteOrder: deleteOrder,
    addExpense: addExpense,
    deleteExpense: deleteExpense,
    computeCRMData: computeCRMData,
    computeFinancialReport: computeFinancialReport,
    clearDemoData: clearDemoData,
    resetToDemo: resetToDemo,
    exportAllBackupJson: exportAllBackupJson,
    importBackupJson: importBackupJson
  };
})(window);
