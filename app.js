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
    discountMode: 'fixed',
    taxEnabled: false,
    taxRate: 0,
    logo: '',
    signature: '',
    historyId: '',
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
        taxEnabled: stored.taxEnabled ?? Number(stored.taxRate) > 0,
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
    $('#tax-enabled').checked = state.taxEnabled;
    $('#tax-rate').disabled = !state.taxEnabled;
    $('#discount-mode').value = state.discountMode;
    $('.input-with-suffix span').textContent = state.discountMode === 'percent' ? '%' : currentCurrency().symbol;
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
    const discount = Math.min(Math.max(state.discountMode === 'percent' ? subtotal * money(state.discount) / 100 : money(state.discount), 0), subtotal);
    const taxable = Math.max(subtotal - discount, 0);
    const tax = state.taxEnabled ? taxable * Math.min(100, Math.max(0, money(state.taxRate))) / 100 : 0;
    return { subtotal, discount, tax, total: taxable + tax };
  }

  function renderPreview() {
    renderImages();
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
    setText('#preview-tax-rate', `${state.taxEnabled ? money(state.taxRate) : 0}%`);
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
    if (event.target.dataset.itemField || event.target.closest('.fp-extra')) return;
    const mainField = event.target.dataset.mainField;
    if (mainField) state[mainField] = event.target.value;
    if (event.target.id === 'discount-input') state.discount = Math.max(money(event.target.value), 0);
    if (event.target.id === 'tax-rate') state.taxRate = Math.min(100, Math.max(0, money(event.target.value)));
    renderPreview();
    saveDraft();
  });

  $('#invoice-form').addEventListener('change', event => {
    if (event.target.closest('.fp-extra')) return;
    if (event.target.id === 'tax-rate') state.taxRate = Math.min(100, Math.max(0, money(event.target.value)));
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
    state = { ...structuredClone(defaultState), logo: state.logo, signature: state.signature, invoiceNumber: makeInvoiceNumber(), issueDate: isoToday };
    clearCanvas();
    refresh();
  });

  $('#print-button').addEventListener('click', () => {
    renderPreview();
    window.print();
  });


  // Local-only invoice enhancements.
  const historyKey = 'fatora-pro-history-v1';
  const style = document.createElement('style');
  style.textContent = `
    .fp-extra{min-width:0;max-width:100%;display:grid;gap:10px;margin:12px 0}
    .fp-extra button,.fp-extra select,.fp-extra input{max-width:100%;min-width:0;min-height:44px}
    .fp-extra input[type=file]{width:100%;font-size:12px}
    .fp-extra-actions{display:flex;flex-wrap:wrap;gap:8px}
    .fp-extra-actions button{flex:1 1 125px;margin:0;white-space:normal;justify-content:center}
    .fp-extra canvas{width:100%;height:150px;display:block;touch-action:none;background:white;border:1px solid var(--line);border-radius:9px}
    .fp-logo{width:72px;height:64px;object-fit:contain;flex:none}
    .fp-signature{max-width:100%;width:180px;max-height:100px;object-fit:contain;display:block}
    .fp-signature-box{margin-top:24px;display:grid;gap:6px;font-size:12px;color:var(--muted)}
    .fp-signature-box[hidden],.fp-logo[hidden],.sheet-mark[hidden]{display:none!important}
    .fp-history{width:min(600px,calc(100% - 24px));max-height:85vh;overflow:auto;border:1px solid var(--line);border-radius:14px;padding:18px;color:var(--ink);background:var(--paper);direction:rtl}
    .fp-history::backdrop{background:#18252299}
    .fp-history-entry{display:grid;gap:8px;padding:12px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
    .fp-whatsapp{background:#087b48!important;color:white!important}
    .fp-tax-toggle{display:flex;align-items:center;gap:8px}
    @media screen and (max-width:599px){.fp-extra-actions button{flex-basis:100%}.fp-logo{width:48px;height:48px}}
    @media print{.fp-history,.fp-extra{display:none!important}.fp-signature-box{break-inside:avoid}}
  `;
  document.head.append(style);
  $('.form-grid').insertAdjacentHTML('afterend', '<div class="fp-extra"><label class="field">شعار المؤسسة<input id="fp-logo-file" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="secondary-button" id="fp-logo-remove">حذف الشعار</button></div>');
  $('.sheet-mark').insertAdjacentHTML('afterend','<img class="fp-logo" id="fp-logo-preview" alt="شعار المؤسسة" hidden>');
  $('#tax-rate').outerHTML='<input id="tax-rate" type="number" min="0" max="100" step="0.01" inputmode="decimal">';
  $('.totals-inputs').insertAdjacentHTML('beforebegin','<div class="fp-extra"><label class="fp-tax-toggle"><input type="checkbox" id="tax-enabled"> تفعيل ضريبة القيمة المضافة</label><label class="field">نوع الخصم<select id="discount-mode"><option value="fixed">مبلغ ثابت</option><option value="percent">نسبة مئوية %</option></select></label></div>');
  $('.input-with-suffix span').textContent='خصم';
  $('.action-row').insertAdjacentHTML('beforebegin','<div class="fp-extra"><h3>التوقيع أو الختم</h3><canvas id="fp-canvas" width="600" height="200" aria-label="لوحة رسم التوقيع"></canvas><div class="fp-extra-actions"><button type="button" class="secondary-button" id="fp-sign-save">اعتماد الرسم</button><button type="button" class="ghost-button" id="fp-sign-clear">مسح التوقيع</button></div><label class="field">أو رفع صورة توقيع / ختم<input type="file" id="fp-sign-file" accept="image/png,image/jpeg,image/webp"></label></div>');
  $('.sheet-footer').insertAdjacentHTML('beforebegin','<div class="fp-signature-box" id="fp-sign-box" hidden><span>التوقيع / الختم</span><img class="fp-signature" id="fp-sign-preview" alt="التوقيع أو الختم"></div>');
  $('.action-row').insertAdjacentHTML('afterend','<div class="fp-extra fp-extra-actions"><button type="button" class="secondary-button" id="fp-history-save">حفظ في السجل</button><button type="button" class="ghost-button" id="fp-history-open">سجل الفواتير</button><button type="button" class="primary-button fp-whatsapp" id="fp-share">مشاركة عبر واتساب</button></div>');
  document.body.insertAdjacentHTML('beforeend','<dialog class="fp-history" id="fp-history"><h2>سجل الفواتير</h2><button type="button" class="ghost-button" id="fp-history-close">إغلاق</button><div id="fp-history-list"></div></dialog>');
  function renderImages(){
    for(const [key,selector] of [['logo','#fp-logo-preview'],['signature','#fp-sign-preview']]){
      const img=$(selector); const valid=/^data:image\/(png|jpeg|webp);base64,/.test(state[key]||'');
      if(valid) img.src=state[key]; else img.removeAttribute('src');
      if(key==='logo'){img.hidden=!valid;$('.sheet-mark').hidden=valid;}else $('#fp-sign-box').hidden=!valid;
    }
  }
  function persistExtra(){
    try{localStorage.setItem(storageKey,JSON.stringify(state));return true;}catch(e){alert('تعذر الحفظ المحلي. قد تكون مساحة التخزين ممتلئة.');return false;}
  }
  function uploadImage(input,key){
    const file=input.files[0];if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000){alert('اختر صورة PNG أو JPG أو WebP بحجم أقل من 10 ميجابايت.');input.value='';return;}
    const reader=new FileReader();
    reader.onload=()=>{const image=new Image();image.onload=()=>{const c=document.createElement('canvas');const scale=Math.min(1,600/Math.max(image.width,image.height));c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));c.getContext('2d').drawImage(image,0,0,c.width,c.height);state[key]=c.toDataURL('image/png');if(key==='signature')clearCanvas();renderPreview();persistExtra();};image.onerror=()=>alert('تعذر قراءة الصورة.');image.src=reader.result;};
    reader.onerror=()=>alert('تعذر قراءة الملف.');reader.readAsDataURL(file);input.value='';
  }
  $('#fp-logo-file').addEventListener('change',e=>uploadImage(e.target,'logo'));
  $('#fp-sign-file').addEventListener('change',e=>uploadImage(e.target,'signature'));
  $('#fp-logo-remove').onclick=()=>{state.logo='';renderPreview();persistExtra();};
  $('#tax-enabled').onchange=e=>{state.taxEnabled=e.target.checked;refresh();};
  $('#discount-mode').onchange=e=>{state.discountMode=e.target.value;refresh();};
  const canvas=$('#fp-canvas'), ctx=canvas.getContext('2d');let drawing=false, ink=false;
  function clearCanvas(){ctx.clearRect(0,0,canvas.width,canvas.height);ink=false;drawing=false;}
  function point(e){const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height];}
  canvas.onpointerdown=e=>{drawing=true;ink=true;canvas.setPointerCapture(e.pointerId);const [x,y]=point(e);ctx.strokeStyle='#182522';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.1,y+.1);ctx.stroke();};
  canvas.onpointermove=e=>{if(!drawing)return;ctx.lineTo(...point(e));ctx.stroke();};
  canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false;};
  $('#fp-sign-save').onclick=()=>{if(!ink){alert('ارسم التوقيع أولاً.');return;}state.signature=canvas.toDataURL('image/png');renderPreview();persistExtra();};
  $('#fp-sign-clear').onclick=()=>{clearCanvas();state.signature='';renderPreview();persistExtra();};
  function readHistory(){try{const a=JSON.parse(localStorage.getItem(historyKey)||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}}
  function writeHistory(a){try{localStorage.setItem(historyKey,JSON.stringify(a));return true;}catch(e){alert('تعذر حفظ السجل. تحقق من مساحة التخزين المحلي.');return false;}}
  $('#fp-history-save').onclick=()=>{const a=readHistory();const id=state.historyId||Date.now().toString(36)+Math.random().toString(36).slice(2);const entry={id,state:{...structuredClone(state),historyId:id},total:calculate().total};const i=a.findIndex(x=>x.id===id);if(i<0)a.unshift(entry);else a[i]=entry;if(writeHistory(a)){state.historyId=id;persistExtra();alert('تم حفظ المستند في السجل.');}};
  function showHistory(){const list=$('#fp-history-list');list.replaceChildren();const a=readHistory();if(!a.length){list.textContent='لا توجد مستندات محفوظة.';return;}for(const entry of a){const row=document.createElement('div');row.className='fp-history-entry';const label=document.createElement('strong');const d=entry.state;label.textContent=[d.docType==='quote'?'عرض سعر':'فاتورة',d.invoiceNumber,d.customerName,d.issueDate,numberFormat(entry.total)+' '+(currencyMap[d.currency]||currencyMap.sar).symbol].join(' | ');const actions=document.createElement('div');actions.className='fp-extra-actions';for(const [title,fn] of [['استدعاء / تعديل',()=>{state={...structuredClone(defaultState),...structuredClone(d),historyId:entry.id};clearCanvas();refresh();$('#fp-history').close();}],['حذف',()=>{if(confirm('حذف المستند من السجل؟')&&writeHistory(readHistory().filter(x=>x.id!==entry.id))){if(state.historyId===entry.id){state.historyId='';saveDraft();}showHistory();}}]]){const b=document.createElement('button');b.type='button';b.className='ghost-button';b.textContent=title;b.onclick=fn;actions.append(b);}row.append(label,actions);list.append(row);}}
  $('#fp-history-open').onclick=()=>{showHistory();$('#fp-history').showModal();};
  $('#fp-history-close').onclick=()=>$('#fp-history').close();
  $('#fp-share').onclick=()=>{const t=calculate();const lines=[state.docType==='quote'?'عرض سعر رسمي':'فاتورة مبيعات','رقم المستند: '+state.invoiceNumber,'العميل: '+state.customerName,'التاريخ: '+state.issueDate,'الجهة المصدرة: '+state.sellerName,'──────────',...state.items.map((x,i)=>(i+1)+'. '+(x.description||'صنف')+' × '+x.quantity+' — '+formatMoney(money(x.quantity)*money(x.unitPrice))),'──────────','المجموع الفرعي: '+formatMoney(t.subtotal),'الخصم: '+formatMoney(t.discount),'الضريبة: '+formatMoney(t.tax),'الإجمالي النهائي: '+formatMoney(t.total)];window.open('https://wa.me/?text='+encodeURIComponent(lines.join('\n')),'_blank','noopener,noreferrer');};

  refresh();
})();
