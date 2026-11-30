window.PanelCodes = (() => {
  const K = window.Kit;
  const { h, icon, call, setView, failed, tone, note, card, field, select, check, grid, confirmButton, pager, openDialog, dlg, busy, alert, message, date, num } = K;
  const ACTIONS = { register: 'إنشاء حساب', login: 'تسجيل دخول', logout: 'تسجيل خروج', profile: 'تعديل البريد', fix: 'تصحيح بيانات مرفوضة', forgot: 'طلب كود استعادة', forgotVerify: 'تأكيد كود الاستعادة', forgotReset: 'تغيير كلمة المرور', open: 'فتح محتوى', buy: 'شراء بالمحفظة', redeem: 'استخدام كود', flag: 'محاولة فتح أدوات المطور', 'flag.attack': 'طلب هجوم على الخادم', 'admin.login': 'دخول اللوحة' };
  const RESULTS = { ok: ['تم', 'ok'], invalid: ['بيانات غلط', 'bad'], locked: ['مقفول', 'bad'], blocked: ['محظور', 'bad'], wait: ['تحت المراجعة', 'warn'], ban: ['موقوف', 'bad'], reject: ['مرفوض', 'warn'], session: ['جلسة منتهية', 'warn'], code_invalid: ['كود غلط', 'bad'], code_used: ['كود مستخدم', 'warn'], code_expired: ['كود منتهي', 'warn'], code_mine: ['استخدمه قبل كده', 'warn'], redeem_locked: ['محاولات كتير', 'bad'], balance: ['رصيد مش كفاية', 'warn'], locked_content: ['محتوى مقفول', 'warn'], mismatch: ['بيانات مش مطابقة', 'bad'], validation: ['بيانات مش صحيحة', 'bad'], maintenance: ['صيانة', 'warn'], disabled: ['حساب موقوف', 'bad'] };
  const csv = rows => '\uFEFF' + rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
  function download(name, text, type = 'text/csv;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const state = { q: '', offset: 0, kind: '', state: '', amount: '' };
  const codesKey = () => 'codes:' + JSON.stringify([state.q, state.offset, state.kind, state.state, state.amount]);
  const prefetch = () => K.get(codesKey(), () => call('admin.codes', { q: state.q, offset: state.offset, kind: state.kind, state: state.state, amount: parseInt(state.amount, 10) || 0 }));
  const DEFAULT_MESSAGES = ['ذاكر النهارده علشان تفرح بكرة. مستر إسلام معاك خطوة بخطوة.', 'الكيمياء مش صعبة، هي بس محتاجة حد يفهّمهالك صح.', 'كل محاضرة بتحلها بتقربك من الدرجة النهائية.', 'ركّز، حل الواجب، وراجع أول بأول. النتيجة هتفرق معاك.', 'التفوق قرار، وأنت أخدته. بالتوفيق يا بطل.', 'متأجلش مذاكرة النهارده لبكرة، الوقت هو أهم معادلة.'];
  const pick = list => list[Math.floor(Math.random() * list.length)];
  let cardArt = null;
  function art() {
    if (cardArt) return cardArt;
    cardArt = new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => { cardArt = null; reject(new Error('art')); }; im.src = 'img/code-card.jpg'; });
    return cardArt;
  }
  function fitText(ctx, text, max, size, min, weight, family) {
    let f = size;
    ctx.font = weight + ' ' + f + 'px ' + family;
    while (ctx.measureText(text).width > max && f > min) { f -= 1; ctx.font = weight + ' ' + f + 'px ' + family; }
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }
  function drawCard(ctx, im, x, y, w, hgt, c) {
    ctx.save();
    ctx.drawImage(im, x, y, w, hgt);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillStyle = '#E8F7FF';
    const d = fitText(ctx, c.desc, w * 0.54, Math.round(hgt * 0.05), 9, '700', 'Zain, Cairo, sans-serif');
    ctx.fillText(d, x + w * 0.6785, y + hgt * 0.386);
    ctx.fillStyle = '#D6E6FF';
    const m = fitText(ctx, c.msg, w * 0.54, Math.round(hgt * 0.04), 8, '400', 'Zain, Cairo, sans-serif');
    ctx.fillText(m, x + w * 0.683, y + hgt * 0.84);
    ctx.direction = 'ltr';
    ctx.shadowColor = 'rgba(33,212,253,.85)'; ctx.shadowBlur = Math.round(hgt * 0.03);
    ctx.fillStyle = '#FFFFFF';
    const code = fitText(ctx, c.code, w * 0.42, Math.round(hgt * 0.085), 10, '700', 'Outfit, sans-serif');
    ctx.fillText(code, x + w * 0.735, y + hgt * 0.607);
    ctx.restore();
  }
  async function codesPdf(cards, per, batch) {
    await Promise.all([document.fonts.load('700 40px Zain'), document.fonts.load('400 40px Zain'), document.fonts.load('700 40px Outfit')]).catch(() => {});
    const im = await art();
    const land = per === 4;
    const W = land ? 1754 : 1240, H = land ? 1240 : 1754, M = 40, G = 28;
    const cols = land ? 2 : 2, rows = per / cols;
    const cw = Math.min((W - M * 2 - G * (cols - 1)) / cols, ((H - M * 2 - G * (rows - 1)) / rows) * 1.5), ch = cw / 1.5;
    const ox = (W - (cw * cols + G * (cols - 1))) / 2, oy = (H - (ch * rows + G * (rows - 1))) / 2;
    const pages = [];
    for (let i = 0; i < cards.length; i += per) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      cards.slice(i, i + per).forEach((card, j) => {
        const x = ox + (j % cols) * (cw + G), y = oy + Math.floor(j / cols) * (ch + G);
        ctx.save(); ctx.setLineDash([8, 6]); ctx.strokeStyle = '#B8C2D0'; ctx.lineWidth = 1.5; ctx.strokeRect(x - G / 2 + 2, y - G / 2 + 2, cw + G - 4, ch + G - 4); ctx.restore();
        drawCard(ctx, im, x, y, cw, ch, card);
      });
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
      pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: W, h: H });
    }
    const pdf = ImgPdf.build(pages, 'Smart Chemistry codes ' + batch);
    const url = URL.createObjectURL(pdf);
    const a = h('a', { href: url, download: 'codes-' + batch + '-' + per + '.pdf' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function codes() {
    const r = await prefetch();
    if (!r.ok) return failed(r, codes);
    const msg = note('success');
    const q = h('input', { type: 'search', value: state.q, placeholder: 'الدفعة أو آخر 4 حروف أو الملاحظة أو اسم المحتوى', maxlength: 60 });
    const fk = select([['', 'كل الأنواع'], ['wallet', 'شحن محفظة'], ['unlock', 'كود مخصوص']], state.kind);
    const fs = select([['', 'كل الحالات'], ['active', 'شغال'], ['used', 'مستخدم'], ['expired', 'منتهي'], ['off', 'موقوف']], state.state);
    const fa = h('input', { type: 'number', min: 0, max: 100000, dir: 'ltr', value: state.amount, placeholder: 'أي مبلغ' });
    const run = () => { state.q = q.value.trim(); state.kind = fk.value; state.state = fs.value; state.amount = fa.value.trim(); state.offset = 0; K.loading(); codes(); };
    fk.addEventListener('change', run); fs.addEventListener('change', run);
    const reset = state.q || state.kind || state.state || state.amount ? h('button', { class: 'btn outline', type: 'button', onclick: () => { state.q = ''; state.kind = ''; state.state = ''; state.amount = ''; state.offset = 0; K.loading(); codes(); } }, icon('x'), 'مسح الفلاتر') : null;
    const search = h('form', { class: 'toolbar code-filters', role: 'search', onsubmit: e => { e.preventDefault(); run(); } }, field('بحث', q), field('النوع', fk), field('الحالة', fs), field('مبلغ الشحن', fa), h('button', { class: 'btn outline', type: 'submit' }, icon('filter'), 'فلترة'), reset);
    const messages = K.can('codes.create') ? (() => {
      const box = note('success');
      const area = h('textarea', { rows: 5, maxlength: 4000, placeholder: DEFAULT_MESSAGES.slice(0, 3).join('\n') });
      area.value = (r.messages || []).join('\n');
      const save = h('button', { class: 'btn primary small', type: 'button', onclick: async () => { busy(save, true); const x = await call('admin.settingsSave', { settings: { code_messages: area.value.split('\n').map(v => v.trim()).filter(Boolean) } }); busy(save, false); if (!x.ok) { alert(box, message(x.code)); return; } K.drop('codes'); r.messages = area.value.split('\n').map(v => v.trim()).filter(Boolean); alert(box, 'اتحفظت الرسائل. هتتوزع عشوائي على الأكواد الجديدة.', 'success'); } }, icon('check'), 'حفظ الرسائل');
      return h('details', { class: 'code-messages' }, h('summary', {}, icon('edit'), 'رسائل كارت الكود (' + ((r.messages || []).length || 'الافتراضية') + ')'), field('كل رسالة في سطر', area, 'لحد 30 رسالة، كل واحدة لحد 160 حرف. لو سيبتها فاضية هنستخدم رسائل جاهزة.', true), h('div', { class: 'actions' }, save), box);
    })() : null;
    const rows = r.codes.map(c => [
      h('div', {}, h('b', { class: 'num', text: c.hint }), h('div', { class: 'muted small', text: 'دفعة ' + c.batch + (c.note ? ' · ' + c.note : '') })),
      c.kind === 'wallet' ? tone('شحن ' + c.amount + ' ج', 'ok') : h('small', { text: 'يفتح: ' + c.targets.join('، ') }),
      h('span', { class: 'num', text: c.uses + ' / ' + c.maxUses }),
      c.expiresAt ? date(c.expiresAt, true) : '—',
      !c.active ? tone('موقوف', 'bad') : c.uses >= c.maxUses ? tone('مستخدم', 'warn') : c.expiresAt && Date.parse(c.expiresAt) < Date.now() ? tone('منتهي', 'warn') : tone('شغال', 'ok'),
      h('small', { text: date(c.createdAt) + ' · ' + c.createdBy }),
      K.can('codes.manage') ? h('button', { class: 'btn outline small', type: 'button', onclick: async e => { busy(e.currentTarget, true); const x = await call('admin.codeToggle', { id: c.id, active: !c.active, q: state.q }); if (!x.ok) { busy(e.currentTarget, false); alert(msg, message(x.code), 'error'); return; } codes(); } }, c.active ? 'إيقاف' : 'تفعيل') : ''
    ]);
    const create = K.can('codes.create') ? h('button', { class: 'btn primary', type: 'button', onclick: () => createDialog(r) }, icon('plus'), 'أكواد جديدة') : null;
    setView(card('الأكواد', `${r.total} كود. الكود بيظهر كامل مرة واحدة بس وقت إنشائه، فحمّله أو انسخه ساعتها.`, create,
      h('ol', { class: 'steps-guide' }, h('li', { text: 'كود شحن: بيضيف رصيد لمحفظة الطالب، وبيشتري بيه أي محاضرة أو دورة مدفوعة.' }), h('li', { text: 'كود مخصوص: بيفتح دورات أو محاضرات محددة مباشرة، وممكن يفتح أكتر من حاجة مرة واحدة.' })),
      msg, messages, search, grid(['الكود', 'النوع', 'الاستخدام', 'ينتهي', 'الحالة', 'اتعمل', ''], rows, 'لسه مفيش أكواد.'), pager(r.total, r.offset, 100, o => { state.offset = o; K.loading(); codes(); })));
  }
  function createDialog(r) {
    const box = note();
    const kind = select([['wallet', 'شحن محفظة'], ['unlock', 'كود مخصوص يفتح محتوى']], 'wallet');
    const amount = h('input', { type: 'number', min: 1, max: 100000, dir: 'ltr', value: '100' });
    const count = h('input', { type: 'number', min: 1, max: 200, dir: 'ltr', value: '10' });
    const uses = h('input', { type: 'number', min: 1, max: 1000, dir: 'ltr', value: '1' });
    const expires = h('input', { type: 'datetime-local', dir: 'ltr' });
    const memo = h('input', { maxlength: 100, placeholder: 'مثال: سنتر سمارت · شهر نوفمبر' });
    const filter = h('input', { type: 'search', placeholder: 'دوّر', maxlength: 60 });
    const picks = [...r.courses.map(c => ({ t: 'course', id: c.id, label: 'دورة: ' + c.title })), ...r.lectures.map(l => ({ t: 'lecture', id: l.id, label: 'محاضرة: ' + l.title + (l.price ? ' · ' + l.price + ' ج' : '') }))].map(x => ({ ...x, ...check(x.label, false) }));
    const pickBox = h('div', { class: 'perm-grid pick-list' }, picks.map(x => x.el));
    filter.addEventListener('input', () => picks.forEach(x => { x.el.hidden = !!filter.value && !x.label.includes(filter.value.trim()); }));
    const amountBox = field('المبلغ بالجنيه', amount);
    const targetBox = h('div', { class: 'field wide', hidden: true }, h('span', { class: 'label', text: 'الكود يفتح إيه' }), filter, pickBox, h('span', { class: 'hint', text: 'اختار دورة أو أكتر، أو محاضرات معينة.' }));
    kind.addEventListener('change', () => { amountBox.hidden = kind.value !== 'wallet'; targetBox.hidden = kind.value !== 'unlock'; });
    const go = h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      const payload = { kind: kind.value, amount: kind.value === 'wallet' ? parseInt(amount.value, 10) || 0 : 0, count: parseInt(count.value, 10) || 0, maxUses: parseInt(uses.value, 10) || 0, targets: kind.value === 'unlock' ? picks.filter(x => x.box.checked).map(x => ({ t: x.t, id: x.id })) : [], expiresAt: expires.value ? new Date(expires.value).toISOString() : '', note: memo.value.trim() };
      if (payload.kind === 'wallet' && (payload.amount < 1 || payload.amount > 100000)) { alert(box, 'المبلغ من 1 لـ 100000 جنيه.'); return; }
      if (payload.kind === 'unlock' && !payload.targets.length) { alert(box, 'اختار المحتوى اللي الكود هيفتحه.'); return; }
      if (payload.count < 1 || payload.count > 200) { alert(box, 'عدد الأكواد من 1 لـ 200 في المرة.'); return; }
      if (payload.maxUses < 1 || payload.maxUses > 1000) { alert(box, 'عدد مرات الاستخدام من 1 لـ 1000.'); return; }
      busy(go, true);
      const x = await call('admin.codesCreate', payload);
      busy(go, false);
      if (!x.ok) { alert(box, message(x.code)); return; }
      K.drop('codes');
      showCodes(x, payload, r);
    } }, icon('ticket'), 'إنشاء الأكواد');
    openDialog('أكواد جديدة', [h('div', { class: 'form-grid' }, field('نوع الكود', kind), amountBox, targetBox, field('عدد الأكواد', count, 'لحد 200 في المرة.'), field('كل كود يتستخدم كام مرة', uses, 'كل طالب يستخدم الكود مرة واحدة بس.'), field('ينتهي في', expires, 'اختياري'), field('ملاحظة', memo, 'تساعدك تعرف الدفعة دي بعدين.')), box], [go, h('button', { class: 'btn outline', type: 'button', onclick: () => dlg.close() }, 'إلغاء')]);
  }
  function showCodes(x, p, r) {
    const text = x.codes.join('\n');
    const pool = (x.messages && x.messages.length ? x.messages : DEFAULT_MESSAGES);
    const names = (x.targets || []).map(t => t.title).filter(Boolean);
    const desc = x.kind === 'wallet' ? 'بيشحن محفظتك ' + x.amount + ' جنيه على المنصة' : 'بيفتحلك: ' + (names.join('، ') || 'محتوى مخصوص');
    const cards = x.codes.map(code => ({ code, desc, msg: pick(pool) }));
    const per = select([['4', '4 أكواد في الصفحة'], ['6', '6 أكواد في الصفحة'], ['8', '8 أكواد في الصفحة']], '8');
    const pdfBtn = h('button', { class: 'btn primary', type: 'button', onclick: async () => { busy(pdfBtn, true); try { await codesPdf(cards, parseInt(per.value, 10), x.batch); } catch { pdfBtn.lastChild.textContent = 'جرّب تاني'; } busy(pdfBtn, false); } }, icon('printer'), 'تحميل PDF للطباعة');
    const copy = h('button', { class: 'btn outline', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(text); copy.lastChild.textContent = 'اتنسخ'; } catch { copy.lastChild.textContent = 'انسخ يدوي'; } } }, icon('copy'), 'نسخ الكل');
    const file = h('button', { class: 'btn primary', type: 'button', onclick: () => download('codes-' + x.batch + '.csv', csv([['الكود', 'النوع', 'القيمة', 'الدفعة', 'الملاحظة', 'رسالة الكارت'], ...cards.map(c => [c.code, x.kind === 'wallet' ? 'شحن' : 'مخصوص', x.kind === 'wallet' ? x.amount + ' جنيه' : names.join('، ') || p.targets.length + ' محتوى', x.batch, p.note, c.msg])])) }, icon('download'), 'تحميل CSV');
    file.className = 'btn outline';
    openDialog('اتعمل ' + x.codes.length + ' كود', [h('p', { class: 'alert', 'data-type': 'warn', text: 'الأكواد دي مش هتظهر كاملة تاني. حمّلها أو انسخها دلوقتي وخزّنها في مكان آمن.' }), h('div', { class: 'secret codes-box', dir: 'ltr', text: text }), h('div', { class: 'pdf-pick' }, field('شكل الطباعة', per, 'كل كارت فيه الكود ووظيفته ورسالة من المنصة، وجاهز للقص.'))], [pdfBtn, file, copy, h('span', { class: 'spacer' }), h('button', { class: 'btn outline', type: 'button', onclick: () => { dlg.close(); codes(); } }, 'خلصت')]);
  }
  async function money(s) {
    openDialog('محفظة ' + s.name, [h('p', { class: 'loading-view', text: 'جاري التحميل…' })], [h('button', { class: 'btn outline', type: 'button', onclick: () => dlg.close() }, 'إغلاق')]);
    const r = await call('admin.studentMoney', { id: s.id });
    if (!r.ok) { openDialog('محفظة ' + s.name, [h('p', { class: 'alert', text: message(r.code) })], [h('button', { class: 'btn outline', type: 'button', onclick: () => dlg.close() }, 'إغلاق')]); return; }
    const KIND = { charge: 'شحن بكود', buy: 'شراء', admin: 'من الإدارة' };
    openDialog('محفظة ' + s.name, [
      h('div', { class: 'stats' }, h('div', { class: 'stat', 'data-tone': 'ok' }, h('b', { text: String(r.balance) }), h('span', { text: 'جنيه رصيد' })), h('div', { class: 'stat' }, h('b', { text: String(r.owned.length) }), h('span', { text: 'محتوى مفتوح' }))),
      h('span', { class: 'label', text: 'المحتوى المفتوح' }), r.owned.length ? h('div', { class: 'list' }, r.owned.map(o => h('div', { class: 'row-item' }, h('span', { text: o.title }), tone(o.kind === 'course' ? 'دورة' : 'محاضرة', 'ok')))) : h('p', { class: 'muted', text: 'مفيش.' }),
      h('span', { class: 'label', text: 'العمليات' }), grid(['العملية', 'المبلغ', 'الوقت'], r.history.map(x => [(KIND[x.kind] || x.kind) + (x.note ? ' · ' + x.note : ''), h('span', { class: 'num', text: (x.amount > 0 ? '+' : '') + x.amount }), date(x.at, true)]), 'مفيش عمليات.')
    ], [h('button', { class: 'btn outline', type: 'button', onclick: () => dlg.close() }, 'إغلاق')]);
  }
  const lq = { q: '', offset: 0 };
  const prefetchLogs = () => K.get('events:' + JSON.stringify([lq.q, lq.offset]), () => call('admin.events', lq));
  async function logs() {
    const r = await prefetchLogs();
    if (!r.ok) return failed(r, logs);
    const msg = note('success');
    const q = h('input', { type: 'search', value: lq.q, placeholder: 'IP أو رقم أو عملية', maxlength: 60, dir: 'auto' });
    const search = h('form', { class: 'toolbar', role: 'search', onsubmit: e => { e.preventDefault(); lq.q = q.value.trim(); lq.offset = 0; K.loading(); logs(); } }, field('بحث', q), h('button', { class: 'btn outline', type: 'submit' }, icon('search'), 'بحث'));
    const rows = r.events.map(e => { const res = RESULTS[e.result] || [e.result || '—', e.result === 'ok' ? 'ok' : 'warn']; return [h('span', { class: 'num', text: date(e.time, true) }), e.ip ? h('button', { class: 'link-btn num', type: 'button', onclick: () => { lq.q = e.ip; lq.offset = 0; K.loading(); logs(); } }, e.ip) : h('span', { class: 'muted', text: '—' }), h('span', { class: 'num muted', text: e.device || '—' }), e.phone ? h('span', { class: 'num', text: e.phone }) : '—', ACTIONS[e.action] || e.action, tone(res[0], res[1]), h('small', { text: e.detail || '' })]; });
    const exp = h('button', { class: 'btn outline small', type: 'button', onclick: async () => { busy(exp, true); const x = await call('admin.eventsExport'); busy(exp, false); if (!x.ok) { alert(msg, message(x.code), 'error'); return; } Xlsx.save('security-log-' + stamp(), [{ name: 'سجل الأمان', rows: [['الوقت', 'IP', 'الجهاز', 'الرقم', 'العملية', 'النتيجة', 'تفاصيل'], ...x.events.map(e => [e.time, e.ip, e.device, e.phone, ACTIONS[e.action] || e.action, (RESULTS[e.result] || [e.result])[0], e.detail])] }]); } }, icon('download'), 'تحميل Excel');
    const clear = K.can('logs.clear') ? confirmButton('مسح السجل', 'danger small', async btn => { busy(btn, true); const x = await call('admin.eventsClear'); busy(btn, false); if (!x.ok) { alert(msg, message(x.code), 'error'); return; } lq.offset = 0; K.drop('events'); await logs(); }) : null;
    setView(card('سجل الأمان', `${r.total} عملية · بيتمسح تلقائي اللي أقدم من ${r.hours} ساعة`, [exp, clear],
      h('p', { class: 'alert', 'data-type': 'info', text: 'كل عملية مهمة على المنصة بتتسجل هنا بعنوان الـ IP ومعرّف الجهاز. دوس على أي IP علشان تشوف كل اللي جه منه.' }),
      msg, search, grid(['الوقت', 'IP', 'الجهاز', 'الرقم', 'العملية', 'النتيجة', 'تفاصيل'], rows, 'السجل فاضي.'), pager(r.total, r.offset, 200, o => { lq.offset = o; K.loading(); logs(); })));
  }
  Object.assign(ACTIONS, { quizStart: 'بدء واجب أو امتحان', quizSubmit: 'تسليم واجب أو امتحان' });
  Object.assign(RESULTS, { quiz_done: ['اتسلم قبل كده', 'warn'], quiz_left: ['خرج من الامتحان', 'bad'], quiz_closed: ['الامتحان اتقفل', 'warn'], quiz_soon: ['لسه مبدأش', 'warn'], slow: ['طلبات كتير', 'bad'] });
  return { codes, logs, money, csv, download, prefetch, prefetchLogs };
})();
