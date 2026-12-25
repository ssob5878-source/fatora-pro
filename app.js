(() => {
  const $ = (id) => document.getElementById(id);
  const state = { docType: 'invoice', currency: 'SAR', items: [{name:'', qty:1, price:0}] };
  const currencies = { SAR:{symbol:'ر.س', code:'SAR'}, YER:{symbol:'ر.ي', code:'YER'}, USD:{symbol:'$', code:'USD'}, AED:{symbol:'د.إ', code:'AED'} };
  const money = (n) => Number(n || 0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const today = new Date();
  const dateText = (v) => { if(!v) return 'التاريخ'; const [y,m,d]=v.split('-'); return `${d}/${m}/${y}`; };
  const nextNumber = () => `INV-${today.getFullYear()}-${String(Math.floor(Math.random()*900)+100)}`;
  $('docNumber').value = nextNumber();
  $('docDate').value = today.toISOString().slice(0,10);

  function addItem(item={name:'',qty:1,price:0}) { state.items.push({...item}); renderItems(); recalc(); }
  function renderItems() {
    const box = $('itemsEditor'); box.innerHTML = `<div class="items-labels"><span>الصنف / الخدمة</span><span>الكمية</span><span>سعر الوحدة</span><span>الإجمالي</span><span></span></div>`;
    state.items.forEach((item,i) => {
      const row=document.createElement('div'); row.className='item-row'; row.dataset.index=i;
      row.innerHTML=`<input class="item-name" placeholder="اسم الصنف أو الخدمة" value="${escapeHtml(item.name)}"><input class="item-qty" type="number" min="0" step="1" value="${item.qty}"><input class="item-price" type="number" min="0" step="0.01" value="${item.price}"><span class="item-total">${money(item.qty*item.price)}</span><button class="remove-item" title="حذف الصنف" aria-label="حذف الصنف">×</button>`;
      row.querySelectorAll('input').forEach(input=>input.addEventListener('input',()=>{ state.items[i].name=row.querySelector('.item-name').value; state.items[i].qty=Number(row.querySelector('.item-qty').value)||0; state.items[i].price=Number(row.querySelector('.item-price').value)||0; recalc(); }));
      row.querySelector('.remove-item').addEventListener('click',()=>{if(state.items.length===1){state.items[0]={name:'',qty:1,price:0};}else state.items.splice(i,1);renderItems();recalc();}); box.appendChild(row);
    });
  }
  function escapeHtml(s){return String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  function recalc(){
    const cur=currencies[$('currency').value]; state.currency=$('currency').value;
    const subtotal=state.items.reduce((sum,x)=>sum+(x.qty*x.price),0), discount=Math.min(Number($('discount').value)||0,subtotal), taxable=subtotal-discount, vatRate=Number($('vat').value)||0, vat=taxable*vatRate/100, total=taxable+vat;
    $('paperRows').innerHTML=state.items.map(x=>`<div class="paper-row"><span class="row-name">${escapeHtml(x.name||'صنف جديد')}</span><span>${x.qty}</span><span>${money(x.price)} ${cur.symbol}</span><span class="row-amount">${money(x.qty*x.price)} ${cur.symbol}</span></div>`).join('');
    $('subTotal').textContent=`${money(subtotal)} ${cur.symbol}`;$('paperDiscount').textContent=`${money(discount)} ${cur.symbol}`;$('paperVat').textContent=`${money(vat)} ${cur.symbol}`;$('grandTotal').textContent=`${money(total)} ${cur.symbol}`;$('paperVatRate').textContent=`${vatRate}%`;$('paperCurrency').textContent=`${cur.symbol} · ${cur.code}`;
  }
  function sync(){
    $('paperSeller').textContent=$('sellerName').value||'اسم المتجر'; $('paperPhone').textContent=$('sellerPhone').value||'رقم الجوال'; $('paperCustomer').textContent=$('customerName').value||'عميل نقدي'; $('paperNumber').textContent=$('docNumber').value||'INV-2026-001'; $('paperDate').textContent=dateText($('docDate').value); $('paperNotes').textContent=$('notes').value||'لا توجد ملاحظات إضافية.'; $('paperType').textContent=state.docType==='invoice'?'فاتورة مبيعات':'عرض سعر رسمي'; recalc();
  }
  function showToast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
  document.querySelectorAll('[data-doc]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-doc]').forEach(b=>b.classList.remove('active'));btn.classList.add('active');state.docType=btn.dataset.doc;sync();}));
  ['sellerName','sellerPhone','customerName','docNumber','docDate','currency','discount','vat','notes'].forEach(id=>$(id).addEventListener('input',sync));
  $('currency').addEventListener('change',sync); $('addItem').addEventListener('click',()=>addItem()); $('printTop').addEventListener('click',()=>window.print());
  $('resetBtn').addEventListener('click',()=>{if(!confirm('بدء مستند جديد ومسح البيانات الحالية؟'))return;['sellerName','sellerPhone','customerName','notes'].forEach(id=>$(id).value='');$('discount').value=0;$('vat').value=0;$('docNumber').value=nextNumber();$('docDate').value=today.toISOString().slice(0,10);state.items=[{name:'',qty:1,price:0}];renderItems();sync();showToast('تم تجهيز مستند جديد');});
  renderItems(); sync();
})();
