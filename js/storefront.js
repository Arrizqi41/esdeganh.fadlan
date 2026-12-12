/* =========================================================
   Es Degan Hj. Fadlan — Customer Storefront & WA Checkout
   ========================================================= */
(function (global) {
  'use strict';

  var S = global.EsDeganStore;

  var state = {
    category: 'Semua',
    search: '',
    customizingMenuId: null,
    lastOrderResult: null
  };

  function escHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    var el = document.getElementById('toast-box');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () {
      el.classList.add('hidden');
    }, 3200);
  }

  function renderHeaderInfo() {
    var settings = S.getSettings();
    var titleEls = document.querySelectorAll('[data-store-name]');
    titleEls.forEach(function (el) { el.textContent = settings.storeName; });
    var tagEl = document.getElementById('hero-tagline');
    if (tagEl) tagEl.textContent = settings.tagline;
    var addrEl = document.getElementById('store-address-label');
    if (addrEl) addrEl.textContent = settings.address;
    var hoursEl = document.getElementById('store-hours-label');
    if (hoursEl) hoursEl.textContent = settings.openHours;
    var waDirectBtn = document.getElementById('hero-wa-direct');
    var waChatUrl = S.buildWhatsAppUrl(
      settings.whatsappNumber,
      'Halo ' + settings.storeName + ', saya mau tanya/pesan Es Degan dong 🥥'
    );
    if (waDirectBtn) waDirectBtn.href = waChatUrl;
    var floatWaBtn = document.getElementById('floating-wa-btn');
    if (floatWaBtn) floatWaBtn.href = waChatUrl;
    var footerWaBtn = document.getElementById('footer-wa-btn');
    if (footerWaBtn) footerWaBtn.href = waChatUrl;
  }

  function renderCategories() {
    var wrap = document.getElementById('category-tabs');
    if (!wrap) return;
    var menu = S.getMenu().filter(function (m) { return m.available; });
    var cats = ['Semua'];
    menu.forEach(function (m) {
      if (cats.indexOf(m.category) === -1) cats.push(m.category);
    });

    wrap.innerHTML = cats.map(function (c) {
      var active = c === state.category ? ' active' : '';
      return '<button type="button" class="pill-tab' + active + '" data-cat="' + escHtml(c) + '">' + escHtml(c) + '</button>';
    }).join('');

    wrap.querySelectorAll('.pill-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.category = btn.getAttribute('data-cat');
        renderCategories();
        renderMenuGrid();
      });
    });
  }

  function renderMenuGrid() {
    var grid = document.getElementById('menu-grid');
    if (!grid) return;
    var menu = S.getMenu().filter(function (m) { return m.available; });
    var q = state.search.trim().toLowerCase();

    var filtered = menu.filter(function (m) {
      var matchCat = state.category === 'Semua' || m.category === state.category;
      var matchQ = !q || m.name.toLowerCase().indexOf(q) !== -1 || (m.desc || '').toLowerCase().indexOf(q) !== -1;
      return matchCat && matchQ;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '<div class="admin-card" style="grid-column:1/-1;text-align:center;padding:36px;">' +
        '<p style="margin:0;color:var(--text-muted);font-weight:700;">Menu tidak ditemukan. Coba kata kunci lain ya!</p>' +
        '</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (m) {
      var badgeHtml = m.badge
        ? '<span class="product-badge ' + escHtml(m.badgeType || '') + '">' + escHtml(m.badge) + '</span>'
        : '';
      var artHtml = m.image
        ? '<img src="' + escHtml(m.image) + '" alt="' + escHtml(m.name) + '" class="product-img" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';">' +
          '<span class="product-fallback-emoji">' + escHtml(m.emoji || '🥥') + '</span>'
        : '<span>' + escHtml(m.emoji || '🥥') + '</span>';
      return '<article class="product-card">' +
        '<div class="product-art" style="background:' + escHtml(m.accentBg || '') + '">' +
          badgeHtml +
          artHtml +
        '</div>' +
        '<div class="product-body">' +
          '<div class="product-cat">' + escHtml(m.category) + '</div>' +
          '<h3 class="product-name">' + escHtml(m.name) + '</h3>' +
          '<p class="product-desc">' + escHtml(m.desc) + '</p>' +
          '<div class="product-footer">' +
            '<div class="product-price">' + S.formatRupiah(m.price) + '</div>' +
            '<div class="product-actions">' +
              '<button type="button" class="btn btn-outline btn-sm" data-custom-id="' + escHtml(m.id) + '">Pilih Rasa</button>' +
              '<button type="button" class="btn btn-primary btn-sm" data-quick-id="' + escHtml(m.id) + '">+ Tambah</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    grid.querySelectorAll('[data-quick-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addItemToCart(btn.getAttribute('data-quick-id'), 1, 'Normal', 'Normal', '');
      });
    });

    grid.querySelectorAll('[data-custom-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCustomizeModal(btn.getAttribute('data-custom-id'));
      });
    });
  }

  function addItemToCart(menuId, qty, sugar, ice, note) {
    var menu = S.getMenu();
    var item = menu.find(function (m) { return m.id === menuId; });
    if (!item) return;

    var cart = S.getCart();
    var found = cart.find(function (c) {
      return c.menuId === menuId && c.sugar === sugar && c.ice === ice && (c.note || '') === (note || '');
    });

    if (found) {
      found.qty += qty;
    } else {
      cart.push({
        menuId: item.id,
        name: item.name,
        price: item.price,
        hpp: item.hpp,
        qty: qty,
        sugar: sugar || 'Normal',
        ice: ice || 'Normal',
        note: note || ''
      });
    }
    S.saveCart(cart);
    updateCartUI();
    showToast('✓ ' + item.name + ' masuk keranjang!');
  }

  function updateCartUI() {
    var cart = S.getCart();
    var totalQty = cart.reduce(function (s, c) { return s + (Number(c.qty) || 0); }, 0);
    var subtotal = cart.reduce(function (s, c) { return s + (Number(c.price) * Number(c.qty)); }, 0);

    var navBadge = document.getElementById('nav-cart-count');
    if (navBadge) navBadge.textContent = totalQty;

    var mobileBar = document.getElementById('mobile-cart-bar');
    var floatWaBtn = document.getElementById('floating-wa-btn');
    if (mobileBar) {
      if (totalQty > 0) {
        mobileBar.classList.remove('hidden');
        document.getElementById('mobile-cart-qty').textContent = totalQty + ' item';
        document.getElementById('mobile-cart-total').textContent = S.formatRupiah(subtotal);
        if (floatWaBtn) floatWaBtn.classList.add('lifted');
      } else {
        mobileBar.classList.add('hidden');
        if (floatWaBtn) floatWaBtn.classList.remove('lifted');
      }
    }

    renderCartDrawerBody();
  }

  function renderCartDrawerBody() {
    var body = document.getElementById('cart-drawer-items');
    var subtotalEl = document.getElementById('cart-subtotal');
    var checkoutBtn = document.getElementById('btn-open-checkout');
    if (!body) return;

    var cart = S.getCart();
    if (cart.length === 0) {
      body.innerHTML = '<div style="text-align:center;padding:40px 12px;color:var(--text-muted);">' +
        '<div style="font-size:2.6rem;margin-bottom:8px;">🥥</div>' +
        '<p style="margin:0;font-weight:700;">Keranjang masih kosong</p>' +
        '<p style="margin:4px 0 0;font-size:0.85rem;">Pilih menu Es Degan segar favoritmu dulu yuk!</p>' +
      '</div>';
      if (subtotalEl) subtotalEl.textContent = S.formatRupiah(0);
      if (checkoutBtn) checkoutBtn.disabled = true;
      return;
    }

    var subtotal = 0;
    body.innerHTML = cart.map(function (c, idx) {
      var lineTotal = Number(c.price) * Number(c.qty);
      subtotal += lineTotal;
      var noteHtml = c.note ? '<div class="cart-item-meta">Catatan: ' + escHtml(c.note) + '</div>' : '';
      return '<div class="cart-item">' +
        '<div style="flex:1;">' +
          '<div class="cart-item-title">' + escHtml(c.name) + '</div>' +
          '<div class="cart-item-meta">Gula: ' + escHtml(c.sugar) + ' • Es: ' + escHtml(c.ice) + '</div>' +
          noteHtml +
          '<div style="margin-top:6px;font-weight:800;color:var(--emerald-800);font-size:0.9rem;">' + S.formatRupiah(lineTotal) + '</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">' +
          '<div class="qty-control">' +
            '<button type="button" data-cart-dec="' + idx + '">-</button>' +
            '<span style="min-width:18px;text-align:center;font-weight:800;font-size:0.86rem;">' + c.qty + '</span>' +
            '<button type="button" data-cart-inc="' + idx + '">+</button>' +
          '</div>' +
          '<button type="button" class="btn btn-sm" style="padding:2px 8px;font-size:0.74rem;color:var(--crimson-600);background:transparent;" data-cart-del="' + idx + '">Hapus</button>' +
        '</div>' +
      '</div>';
    }).join('');

    if (subtotalEl) subtotalEl.textContent = S.formatRupiah(subtotal);
    if (checkoutBtn) checkoutBtn.disabled = false;

    body.querySelectorAll('[data-cart-inc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-cart-inc'), 10);
        var next = S.getCart();
        if (next[i]) next[i].qty += 1;
        S.saveCart(next);
        updateCartUI();
      });
    });

    body.querySelectorAll('[data-cart-dec]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-cart-dec'), 10);
        var next = S.getCart();
        if (next[i]) {
          if (next[i].qty > 1) next[i].qty -= 1;
          else next.splice(i, 1);
        }
        S.saveCart(next);
        updateCartUI();
      });
    });

    body.querySelectorAll('[data-cart-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-cart-del'), 10);
        var next = S.getCart();
        next.splice(i, 1);
        S.saveCart(next);
        updateCartUI();
      });
    });
  }

  /* ---------- Modals & Drawer Controls ---------- */
  function openCartDrawer() {
    document.getElementById('cart-drawer-backdrop').classList.remove('hidden');
    renderCartDrawerBody();
  }

  function closeCartDrawer() {
    document.getElementById('cart-drawer-backdrop').classList.add('hidden');
  }

  function openCustomizeModal(menuId) {
    var item = S.getMenu().find(function (m) { return m.id === menuId; });
    if (!item) return;
    state.customizingMenuId = menuId;
    document.getElementById('cust-title').textContent = item.name;
    document.getElementById('cust-price').textContent = S.formatRupiah(item.price);
    document.getElementById('cust-qty').value = 1;
    document.getElementById('cust-note').value = '';
    document.querySelector('input[name="cust-sugar"][value="Normal"]').checked = true;
    document.querySelector('input[name="cust-ice"][value="Normal"]').checked = true;
    document.getElementById('customize-modal').classList.remove('hidden');
  }

  function closeCustomizeModal() {
    document.getElementById('customize-modal').classList.add('hidden');
  }

  function openCheckoutModal() {
    var cart = S.getCart();
    if (cart.length === 0) {
      showToast('Keranjang masih kosong!');
      return;
    }
    closeCartDrawer();
    updateCheckoutSummary();
    document.getElementById('checkout-modal').classList.remove('hidden');
  }

  function closeCheckoutModal() {
    document.getElementById('checkout-modal').classList.add('hidden');
  }

  function updateCheckoutSummary() {
    var cart = S.getCart();
    var settings = S.getSettings();
    var subtotal = cart.reduce(function (s, c) { return s + (Number(c.price) * Number(c.qty)); }, 0);
    var orderTypeEl = document.querySelector('input[name="co-type"]:checked');
    var orderType = orderTypeEl ? orderTypeEl.value : 'Ambil Sendiri';
    var addressGroup = document.getElementById('co-address-group');
    if (addressGroup) {
      if (orderType === 'Antar') addressGroup.classList.remove('hidden');
      else addressGroup.classList.add('hidden');
    }
    var ongkir = orderType === 'Antar' ? (Number(settings.deliveryFee) || 0) : 0;
    var total = subtotal + ongkir;

    document.getElementById('co-subtotal').textContent = S.formatRupiah(subtotal);
    document.getElementById('co-ongkir').textContent = S.formatRupiah(ongkir);
    document.getElementById('co-total').textContent = S.formatRupiah(total);
  }

  function handleCheckoutSubmit(e) {
    e.preventDefault();
    var cart = S.getCart();
    if (cart.length === 0) return;

    var name = document.getElementById('co-name').value.trim();
    var phone = document.getElementById('co-phone').value.trim();
    var orderType = document.querySelector('input[name="co-type"]:checked').value;
    var address = document.getElementById('co-address').value.trim();
    var paymentMethod = document.querySelector('input[name="co-payment"]:checked').value;
    var source = document.getElementById('co-source').value;
    var notes = document.getElementById('co-notes').value.trim();

    if (!name) {
      showToast('Isi nama lengkap dulu ya!');
      return;
    }
    if (S.normalizePhone(phone).length < 9) {
      showToast('Masukkan nomor WhatsApp yang valid (contoh: 0812...)');
      return;
    }
    if (orderType === 'Antar' && !address) {
      showToast('Isi alamat lengkap pengiriman dulu ya!');
      return;
    }

    var result = S.createOrder({
      customerName: name,
      customerPhone: phone,
      orderType: orderType,
      address: address,
      paymentMethod: paymentMethod,
      source: source,
      notes: notes,
      items: cart,
      status: 'Menunggu WA'
    });

    state.lastOrderResult = result;
    S.saveCart([]);
    updateCartUI();
    closeCheckoutModal();
    document.getElementById('checkout-form').reset();
    updateCheckoutSummary();

    // Open WhatsApp automatically in new tab
    window.open(result.waUrl, '_blank', 'noopener');

    // Show Receipt Modal
    openReceiptModal(result);
  }

  function openReceiptModal(result) {
    var o = result.order;
    document.getElementById('rcp-order-id').textContent = o.id;
    document.getElementById('rcp-customer').textContent = o.customerName + ' (+' + o.customerPhone + ')';
    document.getElementById('rcp-total').textContent = S.formatRupiah(o.total);
    document.getElementById('rcp-wa-preview').textContent = result.waMessage;
    document.getElementById('rcp-open-wa').href = result.waUrl;
    document.getElementById('receipt-modal').classList.remove('hidden');
  }

  function closeReceiptModal() {
    document.getElementById('receipt-modal').classList.add('hidden');
  }

  function bindEvents() {
    var searchEl = document.getElementById('menu-search');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.search = searchEl.value;
        renderMenuGrid();
      });
    }

    var openCartBtn = document.getElementById('btn-open-cart');
    if (openCartBtn) openCartBtn.addEventListener('click', openCartDrawer);

    var mobileBar = document.getElementById('mobile-cart-bar');
    if (mobileBar) mobileBar.addEventListener('click', openCartDrawer);

    var closeCartBtn = document.getElementById('btn-close-cart');
    if (closeCartBtn) closeCartBtn.addEventListener('click', closeCartDrawer);

    var cartBackdrop = document.getElementById('cart-drawer-backdrop');
    if (cartBackdrop) {
      cartBackdrop.addEventListener('click', function (e) {
        if (e.target === cartBackdrop) closeCartDrawer();
      });
    }

    var openCoBtn = document.getElementById('btn-open-checkout');
    if (openCoBtn) openCoBtn.addEventListener('click', openCheckoutModal);

    var closeCustBtn = document.getElementById('btn-close-cust');
    if (closeCustBtn) closeCustBtn.addEventListener('click', closeCustomizeModal);

    var addCustBtn = document.getElementById('btn-cust-add');
    if (addCustBtn) {
      addCustBtn.addEventListener('click', function () {
        var qty = Math.max(1, parseInt(document.getElementById('cust-qty').value, 10) || 1);
        var sugar = document.querySelector('input[name="cust-sugar"]:checked').value;
        var ice = document.querySelector('input[name="cust-ice"]:checked').value;
        var note = document.getElementById('cust-note').value;
        addItemToCart(state.customizingMenuId, qty, sugar, ice, note);
        closeCustomizeModal();
      });
    }

    var closeCoBtn = document.getElementById('btn-close-checkout');
    if (closeCoBtn) closeCoBtn.addEventListener('click', closeCheckoutModal);

    document.querySelectorAll('input[name="co-type"]').forEach(function (r) {
      r.addEventListener('change', updateCheckoutSummary);
    });

    var coForm = document.getElementById('checkout-form');
    if (coForm) coForm.addEventListener('submit', handleCheckoutSubmit);

    var closeRcpBtn = document.getElementById('btn-close-receipt');
    if (closeRcpBtn) closeRcpBtn.addEventListener('click', closeReceiptModal);

    var copyWaBtn = document.getElementById('rcp-copy-wa');
    if (copyWaBtn) {
      copyWaBtn.addEventListener('click', function () {
        if (!state.lastOrderResult) return;
        var txt = state.lastOrderResult.waMessage;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            showToast('✓ Teks pesanan WA disalin!');
          });
        } else {
          showToast('Salin manual dari kotak pratinjau ya.');
        }
      });
    }
  }

  function init() {
    renderHeaderInfo();
    renderCategories();
    renderMenuGrid();
    updateCartUI();
    bindEvents();

    if (S.getSettings().webhookUrl) {
      S.fetchPublicConfigFromSheets().then(function (res) {
        if (res && res.synced) {
          renderHeaderInfo();
          renderCategories();
          renderMenuGrid();
          updateCheckoutSummary();
        }
      });
    }
  }

  global.EsDeganStorefront = {
    init: init,
    refreshCatalog: function () {
      renderHeaderInfo();
      renderCategories();
      renderMenuGrid();
    },
    showToast: showToast
  };
})(window);
