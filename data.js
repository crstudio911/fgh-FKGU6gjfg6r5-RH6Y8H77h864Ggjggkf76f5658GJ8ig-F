window.PanelData = (() => {
  const K = window.Kit;
  const { h, icon, call, setView, failed, note, card, field, busy, alert, message, pager, openDialog, dlg, check } = K;
  const NAMES = { users: 'الطلاب', sessions: 'جلسات الطلاب', grades: 'المراحل', settings: 'الإعدادات', staff: 'حسابات اللوحة', staff_sessions: 'جلسات اللوحة', audit: 'سجل العمليات', courses: 'الدورات', lectures: 'المحاضرات', files: 'الملفات', centers: 'السناتر', codes: 'الأكواد', redemptions: 'استخدام الأكواد', wallet: 'المحفظة', access: 'المحتوى المفتوح', events: 'سجل الأمان', notices: 'الإشعارات', resets: 'استعادة كلمة المرور', blocks: 'الحظر', assessments: 'الواجبات والامتحانات', attempts: 'الدرجات', views: 'مشاهدات الفيديو' };
  const OPS = { update: ['تعديل', 'warn'], delete: ['حذف', 'bad'], add: ['إضافة', 'ok'] };
  const state = { sheet: 'users', q: '', offset: 0, pending: [], flash: null };
  const key = () => 'data:' + JSON.stringify([state.sheet, state.q, state.offset]);
  const prefetch = () => K.get(key(), () => call('admin.data', { sheet: state.sheet, q: state.q, offset: state.offset }));
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const nameOf = s => NAMES[s] || s;
  const text = v => (v === null || v === undefined ? '' : String(v));
  const isDate = s => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s);
  const pretty = v => { const s = text(v); if (isDate(s)) { const d = new Date(s); if (!Number.isNaN(d.getTime())) return d.toLocaleString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } return s; };
  function cellOf(v) {
    const s = text(v);
    if (isDate(s)) return h('span', { class: 'num', title: s, text: pretty(s) });
    if (s === '••••') return h('span', { class: 'muted', title: 'مخفي للأمان', text: '••••' });
    const short = s.length > 70 ? s.slice(0, 70) + '…' : s;
    return h('span', { class: /^[\x20-\x7E]+$/.test(s) ? 'num' : '', title: s.length > 70 ? s.slice(0, 600) : null, text: short || '—' });
  }
  const local = iso => { const d = new Date(iso); if (!iso || Number.isNaN(d.getTime())) return ''; const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  function control(kind, value, readonly) {
    const s = text(value);
    if (kind === 'bool') return h('select', { disabled: readonly }, [['', '—'], ['true', 'true'], ['false', 'false']].map(([v, t]) => h('option', { value: v, selected: s.toLowerCase() === v, text: t })));
    if (kind === 'date' || kind === 'ms') return h('input', { type: 'datetime-local', value: local(s), disabled: readonly, dir: 'ltr' });
    if (kind === 'number') return h('input', { type: 'number', step: 'any', value: s, disabled: readonly, dir: 'ltr' });
    if (s.length > 80 || /^[[{]/.test(s)) return h('textarea', { rows: 3, maxlength: 5000, value: s, disabled: readonly, dir: 'auto' });
    return h('input', { value: s, maxlength: 5000, disabled: readonly, dir: 'auto' });
  }
  function read(kind, el) {
    const v = el.value;
    if (kind === 'date' || kind === 'ms') { if (!v) return ''; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
    if (kind === 'number') return v === '' ? '' : Number.isFinite(Number(v)) ? Number(v) : null;
    return v;
  }
  function same(kind, before, after) {
    if (kind === 'date' || kind === 'ms') return local(text(before)) === local(text(after));
    return text(before) === text(after);
  }
  function rowTitle(headers, row) {
    const pick = ['name', 'title', 'key', 'username', 'student_phone', 'phone', 'id'].map(c => headers.indexOf(c)).filter(i => i !== -1 && text(row[i]) && text(row[i]) !== '••••');
    return pick.slice(0, 2).map(i => pretty(row[i])).join(' · ') || 'صف';
  }
  function editor(r, index) {
    const add = index === -1;
    const row = add ? r.headers.map(() => '') : r.rows[index];
    const ref = add ? null : r.refs[index];
    const old = !add && state.pending.find(p => p.row === ref.n);
    const current = old && old.op === 'update' ? r.headers.map((c, i) => (c in old.values ? old.values[c] : row[i])) : row;
    const box = note();
    const inputs = r.headers.map((c, i) => {
      const hidden = r.hidden.includes(c), lockId = c === 'id' && !add;
      if (hidden) return null;
      const el = control(r.kinds[c] || 'text', current[i], lockId);
      return { c, i, el, kind: r.kinds[c] || 'text', f: field(c, el, lockId ? 'ثابت، مش بيتعدل' : add && c === 'id' ? 'سيبه فاضي وهيتعمل تلقائي' : '', /^[[{]/.test(text(current[i])) || text(current[i]).length > 80) };
    }).filter(Boolean);
    const ok = h('button', { class: 'btn primary', type: 'button', onclick: () => {
      const values = {};
      for (const x of inputs) {
        if (x.el.disabled) continue;
        const v = read(x.kind, x.el);
        if (v === null) { alert(box, 'قيمة «' + x.c + '» مش صحيحة.'); x.el.focus(); return; }
        if (add ? text(v) !== '' : !same(x.kind, row[x.i], v)) values[x.c] = v;
      }
      if (!Object.keys(values).length) { alert(box, add ? 'اكتب قيمة واحدة على الأقل.' : 'مفيش أي تغيير في الصف ده.', 'info'); return; }
      state.pending = state.pending.filter(p => !(ref && p.row === ref.n));
      state.pending.push(add ? { op: 'add', values, title: rowTitle(r.headers, r.headers.map(c => values[c] ?? '')) } : { op: 'update', row: ref.n, print: ref.h, values, before: Object.fromEntries(r.headers.map((c, i) => [c, row[i]])), title: rowTitle(r.headers, row) });
      dlg.close();
      K.rerender();
    } }, icon('check'), add ? 'إضافة للتعديلات' : 'حفظ في التعديلات');
    openDialog(add ? 'إضافة صف في «' + nameOf(state.sheet) + '»' : 'تعديل صف في «' + nameOf(state.sheet) + '»', [h('p', { class: 'alert', 'data-type': 'info', text: 'التعديل هيتحط في قائمة المراجعة، ومش هيتحفظ غير لما تراجعه وتوافق عليه.' }), h('div', { class: 'form-grid' }, inputs.map(x => x.f)), box], [ok, h('button', { class: 'btn outline', type: 'button', onclick: () => dlg.close() }, 'إلغاء')]);
  }
  function stageDelete(r, index) {
    const ref = r.refs[index];
    state.pending = state.pending.filter(p => p.row !== ref.n);
    state.pending.push({ op: 'delete', row: ref.n, print: ref.h, title: rowTitle(r.headers, r.rows[index]), before: Object.fromEntries(r.headers.map((c, i) => [c, r.rows[index][i]])) });
    K.rerender();
  }
  function review() {
    const box = note();
    const list = h('div', { class: 'change-list' });
    const draw = () => {
      if (!state.pending.length) { dlg.close(); K.rerender(); return; }
      list.replaceChildren(...state.pending.map((p, n) => {
        const [label, tone] = OPS[p.op];
        const head = h('div', { class: 'change-head' }, h('span', { class: 'pill', 'data-tone': tone, text: label }), h('b', { text: p.title }), p.row ? h('small', { class: 'muted num', text: 'صف ' + p.row }) : null, h('button', { class: 'btn outline small', type: 'button', onclick: () => { state.pending.splice(n, 1); draw(); } }, icon('undo'), 'تراجع'));
        let detail = null;
        if (p.op === 'update') detail = h('table', { class: 'diff' }, h('thead', {}, h('tr', {}, ['العمود', 'قبل', 'بعد'].map(t => h('th', { scope: 'col', text: t })))), h('tbody', {}, Object.keys(p.values).map(c => h('tr', {}, h('td', { class: 'num', text: c }), h('td', { class: 'was', text: pretty(p.before[c]) || '—' }), h('td', { class: 'now', text: pretty(p.values[c]) || '—' })))));
        if (p.op === 'add') detail = h('table', { class: 'diff' }, h('tbody', {}, Object.keys(p.values).map(c => h('tr', {}, h('td', { class: 'num', text: c }), h('td', { class: 'now', text: pretty(p.values[c]) })))));
        if (p.op === 'delete') detail = h('p', { class: 'muted small', text: state.sheet === 'users' ? 'الطالب هيتحذف نهائي مع جلساته ومحفظته ومحتواه المفتوح ودرجاته.' : 'الصف هيتحذف نهائي من الورقة.' });
        return h('article', { class: 'change', 'data-op': p.op }, head, detail);
      }));
    };
    draw();
    const save = h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      busy(save, true);
      const x = await call('admin.dataSave', { sheet: state.sheet, changes: state.pending.map(p => (p.op === 'add' ? { op: 'add', values: p.values } : p.op === 'delete' ? { op: 'delete', row: p.row, print: p.print } : { op: 'update', row: p.row, print: p.print, values: p.values })) });
      busy(save, false);
      if (!x.ok) { alert(box, message(x.code) + (x.column ? ' (العمود: ' + x.column + ')' : '')); return; }
      state.pending = [];
      state.flash = `اتحفظت التعديلات: ${x.result.updated} تعديل، ${x.result.deleted} حذف، ${x.result.added} إضافة.`;
      dlg.close();
      K.rerender();
    } }, icon('check'), 'موافقة وحفظ');
    openDialog('مراجعة التعديلات قبل الحفظ', [h('p', { class: 'alert', 'data-type': 'warn', text: 'راجع كل تعديل كويس. بعد الموافقة التغييرات هتتحفظ في الشيت على طول.' }), list, box], [save, h('button', { class: 'btn outline', type: 'button', onclick: () => dlg.close() }, 'رجوع')]);
    dlg.classList.add('wide');
    dlg.addEventListener('close', () => dlg.classList.remove('wide'), { once: true });
  }
  async function exportSheets(names, q, msg, btn) {
    busy(btn, true);
    const sheets = [];
    const needle = (q || '').trim().toLowerCase();
    for (const s of names) {
      alert(msg, `بنجهز «${nameOf(s)}» (${sheets.length + 1} من ${names.length})…`, 'info');
      const x = await call('admin.dataExport', { sheet: s });
      if (!x.ok) { busy(btn, false); alert(msg, message(x.code)); return false; }
      const rows = needle ? x.rows.filter(r => r.some(c => text(c).toLowerCase().includes(needle))) : x.rows;
      sheets.push({ name: nameOf(s), rows: [x.headers, ...rows] });
    }
    Xlsx.save('smart-chemistry-' + (names.length === 1 ? names[0] : 'data') + '-' + stamp(), sheets);
    busy(btn, false);
    alert(msg, names.length === 1 ? 'اتحمل ملف Excel للورقة.' : `اتحمل ملف Excel فيه ${names.length} ورقة.`, 'success');
    return true;
  }
  function chooseExport(r) {
    const picks = r.sheets.map(s => ({ s: s.name, ...check(nameOf(s.name) + ' (' + s.rows + ')', s.name === state.sheet) }));
    const q = h('input', { type: 'search', maxlength: 60, placeholder: 'مثال: رقم طالب أو اسم', dir: 'auto' });
    const box = note();
    const go = h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      const names = picks.filter(p => p.box.checked).map(p => p.s);
      if (!names.length) { alert(box, 'اختار ورقة واحدة على الأقل.'); return; }
      if (await exportSheets(names, q.value, box, go)) dlg.close();
    } }, icon('download'), 'تحميل');
    const all = h('button', { class: 'btn outline small', type: 'button', onclick: () => { const on = picks.some(p => !p.box.checked); picks.forEach(p => { p.box.checked = on; }); } }, 'تحديد الكل / إلغاء');
    openDialog('تحميل بيانات مختارة', [h('div', { class: 'toolbar' }, all), h('div', { class: 'perm-grid' }, picks.map(p => p.el)), field('بس الصفوف اللي فيها (اختياري)', q, 'سيبها فاضية علشان تحمل الأوراق كاملة.', true), box], [go]);
  }
  function chunks(rows) {
    const out = [];
    let cur = [], size = 0;
    for (const r of rows) {
      const n = JSON.stringify(r).length + 1;
      if (cur.length && (size + n > 80000 || cur.length >= 4000)) { out.push(cur); cur = []; size = 0; }
      cur.push(r); size += n;
    }
    out.push(cur);
    return out;
  }
  const job = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  function importer(r) {
    const input = h('input', { type: 'file', accept: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const box = note();
    const plan = h('div', { class: 'list' });
    const confirmText = h('input', { dir: 'ltr', autocomplete: 'off', maxlength: 10 });
    const confirmField = field('اكتب REPLACE للتأكيد', confirmText);
    confirmField.hidden = true;
    let found = [];
    input.addEventListener('change', async () => {
      plan.replaceChildren(); found = []; confirmField.hidden = true; go.disabled = true;
      const file = input.files && input.files[0];
      if (!file) return;
      if (file.size > 25 * 1024 * 1024) { alert(box, 'الملف كبير أوي. أقصى حجم 25 ميجا.'); return; }
      alert(box, 'بنقرا الملف…', 'info');
      let book;
      try { book = await Xlsx.read(file); } catch { alert(box, 'تعذر قراءة الملف. لازم يكون ملف Excel بصيغة xlsx.'); return; }
      const known = new Map(r.sheets.map(s => [s.name, s]));
      const byLabel = new Map(r.sheets.map(s => [nameOf(s.name), s]));
      const rowsLeft = [];
      for (const s of book) {
        const target = known.get(s.name) || byLabel.get(s.name);
        if (!target) { rowsLeft.push(h('p', { class: 'muted small', text: '«' + s.name + '» مش ورقة معروفة، هيتم تجاهلها.' })); continue; }
        if (r.locked.includes(target.name)) { rowsLeft.push(h('p', { class: 'muted small', text: '«' + s.name + '» ورقة محمية، مش بتتستبدل من هنا.' })); continue; }
        const head = (s.rows[0] || []).map(text);
        let width = head.length;
        while (width && !head[width - 1]) width--;
        const headers = head.slice(0, width);
        if (!headers.length || headers.some(x => !/^[a-z_]{1,40}$/.test(x))) { rowsLeft.push(h('p', { class: 'alert', text: '«' + s.name + '»: أول صف لازم يكون أسماء الأعمدة زي ملف التحميل بالظبط.' })); continue; }
        const rows = s.rows.slice(1).map(x => headers.map((_, i) => (x[i] === undefined ? '' : x[i]))).filter(x => x.some(c => text(c) !== ''));
        const pick = check('', true);
        found.push({ sheet: target.name, headers, rows, pick });
        rowsLeft.push(h('div', { class: 'row-item' }, h('label', { class: 'check' }, pick.box, h('b', { text: nameOf(target.name) })), h('span', { class: 'muted', text: `الحالي ${target.rows} صف ← الجديد ${rows.length} صف · ${headers.length} عمود` })));
      }
      plan.replaceChildren(...rowsLeft);
      if (!found.length) { alert(box, 'مفيش ورقة في الملف تنفع تتستبدل. استخدم ملف اتحمل من هنا كقالب.'); return; }
      alert(box, 'الأوراق المختارة هتتمسح بياناتها كلها وتتبدل باللي في الملف. كلمات المرور والبيانات المخفية بتفضل زي ما هي للصفوف اللي ليها نفس الـ id.', 'warn');
      confirmField.hidden = false; go.disabled = false;
    });
    const go = h('button', { class: 'btn danger', type: 'button', disabled: true, onclick: async () => {
      if (confirmText.value.trim() !== 'REPLACE') { alert(box, message('confirm')); confirmText.focus(); return; }
      const chosen = found.filter(f => f.pick.box.checked);
      if (!chosen.length) { alert(box, 'اختار ورقة واحدة على الأقل.'); return; }
      busy(go, true);
      const done = [];
      for (const f of chosen) {
        const parts = chunks(f.rows), id = job();
        for (let i = 0; i < parts.length; i++) {
          alert(box, `بنرفع «${nameOf(f.sheet)}» · جزء ${i + 1} من ${parts.length}…`, 'info');
          const x = await call('admin.dataImport', { sheet: f.sheet, job: id, part: i, parts: parts.length, headers: f.headers, rows: parts[i], confirm: i === parts.length - 1 ? 'REPLACE' : '' });
          if (!x.ok) { busy(go, false); alert(box, '«' + nameOf(f.sheet) + '»: ' + message(x.code) + (x.column ? ' (العمود ' + x.column + (x.row ? '، صف ' + x.row : '') + ')' : '') + (done.length ? ' · اتستبدل قبلها: ' + done.join('، ') : '')); return; }
          if (i === parts.length - 1) done.push(nameOf(f.sheet) + ' (' + x.rows + ' صف)');
        }
      }
      busy(go, false);
      state.flash = 'اتستبدلت البيانات: ' + done.join('، ') + '.';
      dlg.close();
      K.rerender();
    } }, icon('upload'), 'استبدال البيانات');
    openDialog('استبدال البيانات من ملف Excel', [h('p', { class: 'alert', 'data-type': 'info', text: 'حمّل الأوراق الأول من هنا، عدّل عليها في Excel، وبعدين ارفعها. اسم كل ورقة في الملف لازم يفضل زي ما هو، وأول صف أسماء الأعمدة.' }), field('ملف Excel', input), plan, confirmField, box], [go]);
  }
  async function view() {
    const r = await prefetch();
    if (!r.ok) return failed(r, view);
    const msg = note();
    if (state.flash) { alert(msg, state.flash, 'success'); state.flash = null; }
    const locked = (r.locked || []).includes(state.sheet);
    const canEdit = K.can('data.edit') && !locked;
    const tabs = h('div', { class: 'chips data-tabs', role: 'tablist', 'aria-label': 'الأوراق' }, r.sheets.map(s => h('button', { type: 'button', role: 'tab', class: 'chip' + (s.name === state.sheet ? ' active' : ''), 'aria-selected': String(s.name === state.sheet), onclick: () => {
      if (s.name === state.sheet) return;
      if (state.pending.length) { alert(msg, 'عندك تعديلات لسه متراجعتش في الورقة دي. احفظها أو اتراجع عنها الأول.', 'warn'); return; }
      state.sheet = s.name; state.q = ''; state.offset = 0; K.rerender();
    } }, nameOf(s.name), h('small', { class: 'num', text: String(s.rows) }))));
    const q = h('input', { type: 'search', value: state.q, placeholder: 'دوّر في الورقة دي', maxlength: 60, dir: 'auto' });
    const search = h('form', { class: 'toolbar', role: 'search', onsubmit: e => { e.preventDefault(); state.q = q.value.trim(); state.offset = 0; K.rerender(); } }, field('بحث', q), h('button', { class: 'btn outline', type: 'submit' }, icon('search'), 'بحث'));
    const actions = [];
    if (K.can('data.export')) {
      const one = h('button', { class: 'btn outline small', type: 'button', onclick: () => exportSheets([state.sheet], '', msg, one) }, icon('download'), 'تحميل الورقة دي');
      const pick = h('button', { class: 'btn outline small', type: 'button', onclick: () => chooseExport(r) }, icon('filter'), 'تحميل مخصص');
      const all = h('button', { class: 'btn primary small', type: 'button', onclick: () => exportSheets(r.sheets.map(s => s.name), '', msg, all) }, icon('download'), 'تحميل كل البيانات');
      actions.push(one, pick, all);
    }
    if (K.can('data.import')) actions.push(h('button', { class: 'btn danger small', type: 'button', onclick: () => { if (state.pending.length) { alert(msg, 'احفظ تعديلاتك أو اتراجع عنها قبل الاستبدال.', 'warn'); return; } importer(r); } }, icon('upload'), 'استبدال من Excel'));
    const hidden = r.hidden && r.hidden.length ? h('p', { class: 'alert', 'data-type': 'info', text: 'الأعمدة دي مخفية للأمان ومش بتتحمل ولا بتتعدل: ' + r.hidden.join('، ') + '.' }) : null;
    const lockNote = K.can('data.edit') && locked ? h('p', { class: 'alert', 'data-type': 'info', text: 'الورقة دي محمية (حسابات أو جلسات أو سجلات)، فبتتعدل من القسم الخاص بيها بس.' }) : null;
    const byRow = new Map(state.pending.filter(p => p.row).map(p => [p.row, p]));
    const added = state.pending.filter(p => p.op === 'add');
    const bar = state.pending.length ? h('div', { class: 'pending-bar', role: 'status' }, h('span', {}, icon('edit'), h('b', { class: 'num', text: String(state.pending.length) }), ' تعديل مستني مراجعتك'), h('div', { class: 'toolbar' }, h('button', { class: 'btn primary small', type: 'button', onclick: () => review() }, icon('eye'), 'مراجعة وحفظ'), h('button', { class: 'btn outline small', type: 'button', onclick: () => { state.pending = []; K.rerender(); } }, icon('undo'), 'تراجع عن الكل'))) : null;
    const head = r.headers.map(t => h('th', { scope: 'col', class: 'num', text: t }));
    if (canEdit) head.unshift(h('th', { scope: 'col', text: '' }));
    const body = r.rows.map((row, i) => {
      const p = byRow.get(r.refs[i].n);
      const cells = row.map((c, j) => { const col = r.headers[j]; const changed = p && p.op === 'update' && col in p.values; return h('td', { class: changed ? 'changed' : null }, cellOf(changed ? p.values[col] : c)); });
      if (canEdit) cells.unshift(h('td', { class: 'row-tools' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل الصف', title: 'تعديل', onclick: () => editor(r, i) }, icon('edit')), p && p.op === 'delete' ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تراجع عن الحذف', title: 'تراجع', onclick: () => { state.pending = state.pending.filter(x => x !== p); K.rerender(); } }, icon('undo')) : h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف الصف', title: 'حذف', onclick: () => stageDelete(r, i) }, icon('trash'))));
      return h('tr', { 'data-op': p ? p.op : null }, cells);
    });
    const extra = added.map(p => { const cells = r.headers.map(c => h('td', { class: 'changed' }, cellOf(p.values[c] ?? ''))); if (canEdit) cells.unshift(h('td', { class: 'row-tools' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'شيل الصف الجديد', title: 'تراجع', onclick: () => { state.pending = state.pending.filter(x => x !== p); K.rerender(); } }, icon('undo')))); return h('tr', { 'data-op': 'add' }, cells); });
    const table = r.rows.length || extra.length ? h('div', { class: 'table-wrap data-table' }, h('table', {}, h('thead', {}, h('tr', {}, head)), h('tbody', {}, extra, body))) : h('p', { class: 'empty', text: state.q ? 'مفيش نتائج.' : 'الورقة دي فاضية.' });
    const addBtn = canEdit ? h('button', { class: 'btn outline small', type: 'button', onclick: () => editor(r, -1) }, icon('plus'), 'إضافة صف') : null;
    setView(card('كل البيانات', `${nameOf(state.sheet)} · ${r.total} صف · الأحدث فوق`, actions.length ? actions : null,
      tabs, msg, hidden, lockNote, bar, h('div', { class: 'toolbar data-tools' }, search, addBtn), table, pager(r.total, r.offset, 100, o => { state.offset = o; K.rerender(); })));
  }
  return { view, prefetch };
})();
