/**
 * Ember Slice — Main Application Logic
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'emberSliceCart';

  // State
  let cart = loadCart();
  let activeFilter = 'all';
  let searchQuery = '';
  let appliedPromo = null;

  // DOM refs
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    header: $('#header'),
    nav: $('#nav'),
    menuBtn: $('#menuBtn'),
    menuFilters: $('#menuFilters'),
    menuGrid: $('#menuGrid'),
    menuSearch: $('#menuSearch'),
    cart: $('#cart'),
    cartToggle: $('#cartToggle'),
    cartClose: $('#cartClose'),
    cartOverlay: $('#cartOverlay'),
    cartBadge: $('#cartBadge'),
    cartEmpty: $('#cartEmpty'),
    cartItems: $('#cartItems'),
    cartDeliverySection: $('#cartDeliverySection'),
    cartFooter: $('#cartFooter'),
    cartSubtotal: $('#cartSubtotal'),
    cartDeliveryFee: $('#cartDeliveryFee'),
    cartDiscount: $('#cartDiscount'),
    discountRow: $('#discountRow'),
    cartTotal: $('#cartTotal'),
    checkoutBtn: $('#checkoutBtn'),
    deliveryForm: $('#deliveryForm'),
    deliveryResult: $('#deliveryResult'),
    promoCode: $('#promoCode'),
    applyPromo: $('#applyPromo'),
    promoMsg: $('#promoMsg'),
    successModal: $('#successModal'),
    successMessage: $('#successMessage'),
    orderId: $('#orderId'),
    successClose: $('#successClose'),
    newsletterForm: $('#newsletterForm'),
    toast: $('#toast'),
    cartBrowseBtn: $('#cartBrowseBtn'),
  };

  // ── Init ──────────────────────────────────────────

  function init() {
    renderFilters();
    renderMenu();
    updateCartUI();
    bindEvents();
  }

  function bindEvents() {
    window.addEventListener('scroll', onScroll, { passive: true });

    els.menuBtn.addEventListener('click', toggleMobileNav);
    els.cartToggle.addEventListener('click', openCart);
    els.cartClose.addEventListener('click', closeCart);
    els.cartOverlay.addEventListener('click', closeCart);
    els.cartBrowseBtn.addEventListener('click', () => { closeCart(); });
    els.checkoutBtn.addEventListener('click', placeOrder);
    els.deliveryForm.addEventListener('submit', checkDelivery);
    els.applyPromo.addEventListener('click', applyPromoCode);
    els.successClose.addEventListener('click', closeSuccessModal);
    els.successModal.querySelector('.modal__overlay').addEventListener('click', closeSuccessModal);
    els.newsletterForm.addEventListener('submit', onNewsletterSubmit);
    els.menuSearch.addEventListener('input', onSearch);

    $$('[data-scroll]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.scroll;
        document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
        closeCart();
        closeMobileNav();
      });
    });

    $$('input[name="deliveryType"]').forEach((radio) => {
      radio.addEventListener('change', updateCartUI);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCart();
        closeSuccessModal();
        closeMobileNav();
      }
    });
  }

  // ── Header ────────────────────────────────────────

  function onScroll() {
    els.header.classList.toggle('header--scrolled', window.scrollY > 20);
  }

  function toggleMobileNav() {
    els.menuBtn.classList.toggle('active');
    els.nav.classList.toggle('open');
  }

  function closeMobileNav() {
    els.menuBtn.classList.remove('active');
    els.nav.classList.remove('open');
  }

  // ── Menu ──────────────────────────────────────────

  function renderFilters() {
    els.menuFilters.innerHTML = MENU_CATEGORIES.map(
      (cat) => `<button class="filter-btn${cat.id === activeFilter ? ' active' : ''}" data-filter="${cat.id}" role="tab">${cat.label}</button>`
    ).join('');

    els.menuFilters.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        renderFilters();
        renderMenu();
      });
    });
  }

  function getFilteredItems() {
    return MENU_ITEMS.filter((item) => {
      const matchCategory = activeFilter === 'all' || item.category === activeFilter;
      const matchSearch = !searchQuery || item.name.toLowerCase().includes(searchQuery) || item.description.toLowerCase().includes(searchQuery);
      return matchCategory && matchSearch;
    });
  }

  function renderMenu() {
    const items = getFilteredItems();

    if (!items.length) {
      els.menuGrid.innerHTML = '<p class="menu-empty">No items found. Try a different search.</p>';
      return;
    }

    els.menuGrid.innerHTML = items.map((item) => `
      <article class="menu-card" data-id="${item.id}">
        <div class="menu-card__top">
          <span class="menu-card__emoji">${item.emoji}</span>
          ${item.badge ? `<span class="menu-card__badge">${item.badge}</span>` : ''}
        </div>
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <div class="menu-card__footer">
          <span class="menu-card__price">${formatPrice(item.price)}</span>
          <button class="btn btn--primary btn--sm add-to-cart" data-id="${item.id}">Add</button>
        </div>
      </article>
    `).join('');

    els.menuGrid.querySelectorAll('.add-to-cart').forEach((btn) => {
      btn.addEventListener('click', () => addToCart(btn.dataset.id));
    });
  }

  function onSearch(e) {
    searchQuery = e.target.value.trim().toLowerCase();
    renderMenu();
  }

  // ── Cart ──────────────────────────────────────────

  function loadCart() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }

  function addToCart(itemId) {
    const item = MENU_ITEMS.find((i) => i.id === itemId);
    if (!item) return;

    const existing = cart.find((c) => c.id === itemId);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ id: item.id, name: item.name, price: item.price, emoji: item.emoji, qty: 1 });
    }

    saveCart();
    updateCartUI();
    showToast(`${item.name} added to cart`);
  }

  function updateQty(itemId, delta) {
    const entry = cart.find((c) => c.id === itemId);
    if (!entry) return;

    entry.qty += delta;
    if (entry.qty <= 0) {
      cart = cart.filter((c) => c.id !== itemId);
    }

    saveCart();
    updateCartUI();
  }

  function removeFromCart(itemId) {
    cart = cart.filter((c) => c.id !== itemId);
    saveCart();
    updateCartUI();
  }

  function getCartCount() {
    return cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function getSubtotal() {
    return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  function getDeliveryFee() {
    const type = document.querySelector('input[name="deliveryType"]:checked')?.value || 'standard';
    if (type === 'pickup') return 0;
    if (type === 'express') return 7.99;
    const subtotal = getSubtotal();
    if (subtotal >= 45) return 0;
    return 4.99;
  }

  function getDiscount() {
    if (!appliedPromo) return 0;
    const promo = PROMO_CODES[appliedPromo];
    if (!promo) return 0;

    const subtotal = getSubtotal();

    if (promo.minItems) {
      const totalItems = cart.reduce((s, i) => s + i.qty, 0);
      if (totalItems < promo.minItems) return 0;
    }

    if (promo.type === 'fixed') return Math.min(promo.value, subtotal);
    if (promo.type === 'percent') return subtotal * (promo.value / 100);
    return 0;
  }

  function getTotal() {
    return Math.max(0, getSubtotal() + getDeliveryFee() - getDiscount());
  }

  function updateCartUI() {
    const count = getCartCount();
    els.cartBadge.textContent = count;
    els.cartBadge.dataset.count = count;

    const hasItems = cart.length > 0;
    els.cartEmpty.hidden = hasItems;
    els.cartDeliverySection.hidden = !hasItems;
    els.cartFooter.hidden = !hasItems;

    if (!hasItems) {
      els.cartItems.innerHTML = '';
      return;
    }

    els.cartItems.innerHTML = cart.map((item) => `
      <li class="cart-item">
        <span class="cart-item__emoji">${item.emoji}</span>
        <div class="cart-item__info">
          <strong>${item.name}</strong>
          <span>${formatPrice(item.price)}</span>
        </div>
        <div class="cart-item__qty">
          <button class="qty-btn" data-action="dec" data-id="${item.id}" aria-label="Decrease quantity">−</button>
          <span>${item.qty}</span>
          <button class="qty-btn" data-action="inc" data-id="${item.id}" aria-label="Increase quantity">+</button>
        </div>
        <button class="cart-item__remove" data-id="${item.id}">Remove</button>
      </li>
    `).join('');

    els.cartItems.querySelectorAll('.qty-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateQty(btn.dataset.id, btn.dataset.action === 'inc' ? 1 : -1);
      });
    });

    els.cartItems.querySelectorAll('.cart-item__remove').forEach((btn) => {
      btn.addEventListener('click', () => removeFromCart(btn.dataset.id));
    });

    const discount = getDiscount();
    els.cartSubtotal.textContent = formatPrice(getSubtotal());
    els.cartDeliveryFee.textContent = formatPrice(getDeliveryFee());
    els.cartTotal.textContent = formatPrice(getTotal());

    if (discount > 0) {
      els.discountRow.hidden = false;
      els.cartDiscount.textContent = `-${formatPrice(discount)}`;
    } else {
      els.discountRow.hidden = true;
    }
  }

  function openCart() {
    els.cart.classList.add('open');
    els.cart.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeCart() {
    els.cart.classList.remove('open');
    els.cart.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  // ── Promo ─────────────────────────────────────────

  function applyPromoCode() {
    const code = els.promoCode.value.trim().toUpperCase();
    const promo = PROMO_CODES[code];

    if (!promo) {
      appliedPromo = null;
      els.promoMsg.textContent = 'Invalid promo code.';
      els.promoMsg.className = 'promo-msg promo-msg--error';
      updateCartUI();
      return;
    }

    appliedPromo = code;
    els.promoMsg.textContent = promo.message;
    els.promoMsg.className = 'promo-msg promo-msg--success';
    updateCartUI();
    showToast('Promo code applied!');
  }

  // ── Checkout ──────────────────────────────────────

  function placeOrder() {
    if (!cart.length) return;

    const address = $('#cartAddress').value.trim();
    const phone = $('#cartPhone').value.trim();
    const deliveryType = document.querySelector('input[name="deliveryType"]:checked')?.value;

    if (deliveryType !== 'pickup' && !address) {
      showToast('Please enter your delivery address.');
      return;
    }

    if (!phone) {
      showToast('Please enter your phone number.');
      return;
    }

    const orderNum = Math.random().toString(36).substring(2, 8).toUpperCase();
    const eta = deliveryType === 'express' ? '25' : deliveryType === 'pickup' ? '20' : '35';

    els.orderId.textContent = orderNum;
    els.successMessage.textContent = deliveryType === 'pickup'
      ? `Your order is being prepared. Ready for pickup in ~${eta} minutes.`
      : `Your pizza is on its way. Estimated arrival in ${eta} minutes.`;

    cart = [];
    appliedPromo = null;
    els.promoCode.value = '';
    els.promoMsg.textContent = '';
    saveCart();
    updateCartUI();
    closeCart();
    openSuccessModal();
  }

  function openSuccessModal() {
    els.successModal.classList.add('open');
    els.successModal.setAttribute('aria-hidden', 'false');
  }

  function closeSuccessModal() {
    els.successModal.classList.remove('open');
    els.successModal.setAttribute('aria-hidden', 'true');
  }

  // ── Delivery Check ────────────────────────────────

  function checkDelivery(e) {
    e.preventDefault();
    const zip = $('#zipCode').value.trim();
    const zone = DELIVERY_ZONES[zip];
    const result = els.deliveryResult;

    result.hidden = false;

    if (zone?.available) {
      result.className = 'delivery-result delivery-result--success';
      result.innerHTML = `✓ We deliver to <strong>${zone.area}</strong> (${zip}). Estimated time: <strong>${zone.time}</strong>.`;
    } else {
      result.className = 'delivery-result delivery-result--error';
      result.innerHTML = `✗ Sorry, we don't deliver to ZIP <strong>${zip}</strong> yet. Try pickup at our SoHo location, or call us to check expanded zones.`;
    }
  }

  // ── Newsletter ────────────────────────────────────

  function onNewsletterSubmit(e) {
    e.preventDefault();
    showToast('Thanks for subscribing!');
    e.target.reset();
  }

  // ── Utils ─────────────────────────────────────────

  function formatPrice(amount) {
    return `$${amount.toFixed(2)}`;
  }

  let toastTimer;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2800);
  }

  // Boot
  document.addEventListener('DOMContentLoaded', init);
})();
