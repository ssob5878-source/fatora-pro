(() => {
  'use strict';

  const currencyMap = {
    sar: { symbol: 'ر.س', name: 'ريال سعودي' },
    yer: { symbol: 'ر.ي', name: 'ريال يمني' },
    usd: { symbol: '$', name: 'دولار أمريكي' },
    aed: { symbol: 'د.إ', name: 'درهم إماراتي' }
  };
  const storageKey = 'fatora-pro-draft-v1';
  const today = new Date();
  const isoToday = today.toISOString().slice(0, 10);

  const makeInvoiceNumber = () => {
    const year = today.getFullYear();
    const suffix = String(Date.now()).slice(-6);
    return `FP-${year}-${suffix}`;
  };

  const defaultState = {
    docType: 'invoice',
    currency: 'sar',
    sellerName: '',
    sellerPhone: '',
    customerName: '',
    invoiceNumber: makeInvoiceNumber(),
    issueDate: isoToday,
    discount: 0,
    taxRate: 0,
    items: [{ description: '', quantity: 1, unitPrice: 0 }]
  };

  let state = loadDraft();

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
  const money = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const numberFormat = value => new Intl.NumberFormat('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(money(value));
  const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character]));
  const currentCurrency = () => currencyMap[state.currency] || currencyMap.sar;
  const formatMoney = value => `${numberFormat(value)} ${currentCurrency().symbol}`;

  function loadDraft() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (!stored || typeof stored !== 'object') return structuredClone(defaultState);
      return {
        ...defaultState,
        ...stored,
        items: Array.isArray(stored.items) && stored.items.length ? stored.items : structuredClone(defaultState.items)
      };
    } catch (_) {
      return structuredClone(defaultState);
    }
  }

  function saveDraft() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (_) { /* التخزين المحلي اختياري */ }
  }

  function setText(selector, value) {
    const element = $(selector);
    if (element) element.textContent = value;
  }

  function renderControls() {
    $$('[data-doc-type]').forEach(button => button.classList.toggle('active', button.dataset.docType === state.docType));
    $$('[data-currency]').forEach(button => button.classList.toggle('active', button.dataset.currency === state.currency));
    $$('[data-main-field]').forEach(input => { input.value = state[input.dataset.mainField] ?? ''; });
    $('#discount-input').value = state.discount;
    $('#tax-rate').value = String(state.taxRate);
  }

  function renderEditorItems() {
    const body = $('#items-body');
    body.innerHTML = state.items.map((item, index) => `
      <tr data-item-index="${index}">
        <td><input type="text" data-item-field="description" value="${escapeHtml(item.description)}" placeholder="مثال: تصميم هوية بصرية" aria-label="اسم الصنف أو الخدمة"></td>
        <td><input type="number" data-item-field="quantity" value="${money(item.quantity) || 0}" min="0" step="1" inputmode="numeric" aria-label="الكمية"></td>
        <td><input type="number" data-item-field="unitPrice" value="${money(item.unitPrice)}" min="0" step="0.01" inputmode="decimal" aria-label="سعر الوحدة"></td>
        <td class="item-total">${formatMoney(money(item.quantity) * money(item.unitPrice))}</td>
        <td><button type="button" class="icon-button" data-remove-item aria-label="حذف الصنف ${index + 1}">×</button></td>
      </tr>`).join('');
  }

  function renderItemTotals() {
    $$('#items-body [data-item-index]').forEach(row => {
      const index = Number(row.dataset.itemIndex);
      const item = state.items[index];
      const total = row.querySelector('.item-total');
      if (item && total) total.textContent = formatMoney(money(item.quantity) * money(item.unitPrice));
    });
  }

  function calculate() {
    const subtotal = state.items.reduce((sum, item) => sum + money(item.quantity) * money(item.unitPrice), 0);
    const discount = Math.min(Math.max(money(state.discount), 0), subtotal);
    const taxable = Math.max(subtotal - discount, 0);
    const tax = taxable * (money(state.taxRate) / 100);
    return { subtotal, discount, tax, total: taxable + tax };
  }

  function renderPreview() {
    const currency = currentCurrency();
    const totals = calculate();
    const title = state.docType === 'quote' ? 'عرض سعر رسمي' : 'فاتورة مبيعات';
    setText('#preview-seller-name', state.sellerName.trim() || 'اسم المتجر / المؤسسة');
    setText('#preview-seller-phone', state.sellerPhone.trim() || 'رقم الجوال');
    setText('#preview-customer-name', state.customerName.trim() || 'اسم العميل');
    setText('#preview-invoice-number', state.invoiceNumber.trim() || '—');
    setText('#preview-issue-date', state.issueDate ? new Intl.DateTimeFormat('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(`${state.issueDate}T12:00:00`)) : '—');
    setText('#preview-document-label', title);
    setText('#preview-document-title', title);
    setText('#preview-currency', `${currency.name} (${currency.symbol})`);
    setText('#preview-subtotal', formatMoney(totals.subtotal));
    setText('#preview-discount', formatMoney(totals.discount));
    setText('#preview-tax-rate', `${money(state.taxRate)}%`);
    setText('#preview-tax', formatMoney(totals.tax));
    setText('#preview-total', formatMoney(totals.total));

    const previewItems = $('#preview-items-body');
    const visibleItems = state.items.filter(item => String(item.description).trim() || money(item.quantity) || money(item.unitPrice));
    previewItems.innerHTML = (visibleItems.length ? visibleItems : [{ description: 'لم تتم إضافة أصناف بعد', quantity: 0, unitPrice: 0 }]).map((item, index) => {
      const rowTotal = money(item.quantity) * money(item.unitPrice);
      return `<tr><td>${index + 1}</td><td>${escapeHtml(item.description || 'صنف / خدمة')}</td><td>${numberFormat(item.quantity)}</td><td>${formatMoney(item.unitPrice)}</td><td>${formatMoney(rowTotal)}</td></tr>`;
    }).join('');
  }

  function refresh() {
    renderControls();
    renderEditorItems();
    renderPreview();
    saveDraft();
  }

  $$('[data-doc-type]').forEach(button => button.addEventListener('click', () => {
    state.docType = button.dataset.docType;
    refresh();
  }));

  $$('[data-currency]').forEach(button => button.addEventListener('click', () => {
    state.currency = button.dataset.currency;
    refresh();
  }));

  $('#invoice-form').addEventListener('input', event => {
    if (event.target.dataset.itemField) return;
    const mainField = event.target.dataset.mainField;
    if (mainField) state[mainField] = event.target.value;
    if (event.target.id === 'discount-input') state.discount = Math.max(money(event.target.value), 0);
    refresh();
  });

  $('#invoice-form').addEventListener('change', event => {
    if (event.target.id === 'tax-rate') state.taxRate = Number(event.target.value) === 15 ? 15 : 0;
    refresh();
  });

  $('#items-body').addEventListener('input', event => {
    const row = event.target.closest('[data-item-index]');
    if (!row) return;
    const index = Number(row.dataset.itemIndex);
    const field = event.target.dataset.itemField;
    if (state.items[index] && field) state.items[index][field] = field === 'description' ? event.target.value : Math.max(money(event.target.value), 0);
    renderItemTotals();
    renderPreview();
    saveDraft();
  });

  $('#items-body').addEventListener('click', event => {
    const removeButton = event.target.closest('[data-remove-item]');
    if (!removeButton) return;
    const row = removeButton.closest('[data-item-index]');
    const index = Number(row.dataset.itemIndex);
    if (state.items.length === 1) state.items[0] = { description: '', quantity: 1, unitPrice: 0 };
    else state.items.splice(index, 1);
    refresh();
  });

  $('#add-item').addEventListener('click', () => {
    state.items.push({ description: '', quantity: 1, unitPrice: 0 });
    renderEditorItems();
    renderPreview();
    saveDraft();
    const inputs = $$('#items-body input');
    inputs[inputs.length - 3]?.focus();
  });

  $('#clear-button').addEventListener('click', () => {
    state = { ...structuredClone(defaultState), invoiceNumber: makeInvoiceNumber(), issueDate: isoToday };
    refresh();
  });

  $('#print-button').addEventListener('click', () => {
    renderPreview();
    window.print();
  });

  refresh();
})();
