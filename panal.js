window.PANEL_CONFIG = Object.freeze({
  api: 'https://smartchemistry.mahmoudmomajeed.workers.dev/api',
  apis: Object.freeze([
    'https://smartchemistry.mahmoudmomajeed.workers.dev/api',
    'https://api-2-worker.abdoo-qovox-222.workers.dev/api'
  ]),
  site: 'https://smart-chemistry.pages.dev'
});
const Panel = (() => {
  const KEY = 'sc-panel-token';
  const THEME = 'sc-panel-theme';
  const root = document.documentElement;
  const local = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };
  const Vault = (() => {
    const NAME = 'sc-panel-vault-1';
    const keyUrl = k => 'https://sc.panel.invalid/' + encodeURIComponent(k);
    async function get(k) { try { if (!('caches' in window)) return null; const c = await caches.open(NAME); const r = await c.match(keyUrl(k)); return r ? await r.text() : null; } catch { return null; } }
    async function put(k, v) { try { if (!('caches' in window)) return; const c = await caches.open(NAME); await c.put(keyUrl(k), new Response(String(v), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); } catch {} }
    async function del(k) { try { if (!('caches' in window)) return; const c = await caches.open(NAME); await c.delete(keyUrl(k)); } catch {} }
    return { get, put, del };
  })();
  const IDB = (() => {
    let opened = null;
    function open() {
      if (opened) return opened;
      opened = new Promise(resolve => {
        try {
          const req = indexedDB.open('sc-panel-db', 1);
          req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
          req.onsuccess = () => { const db = req.result; db.onversionchange = () => { db.close(); opened = null; }; resolve(db); };
          req.onerror = req.onblocked = () => { opened = null; resolve(null); };
        } catch { opened = null; resolve(null); }
      });
      return opened;
    }
    async function run(mode, fn) {
      const db = await open();
      if (!db) return null;
      return new Promise(resolve => {
        try { const tx = db.transaction('kv', mode); const req = fn(tx.objectStore('kv')); tx.oncomplete = () => resolve(req ? req.result : null); tx.onerror = tx.onabort = () => resolve(null); } catch { resolve(null); }
      });
    }
    return {
      get: k => run('readonly', s => s.get(k)),
      put: (k, v) => run('readwrite', s => s.put(v, k)),
      del: k => run('readwrite', s => s.delete(k))
    };
  })();
  let cachedToken = local.get(KEY) || (() => { try { const v = sessionStorage.getItem(KEY); if (v) { local.set(KEY, v); sessionStorage.removeItem(KEY); } return v; } catch { return null; } })();
  const validTok = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
  const ready = (async () => {
    const [dbTok, vTok] = await Promise.all([IDB.get('token'), Vault.get('token')]);
    const tok = [cachedToken, dbTok, vTok].find(validTok) || null;
    if (tok) {
      cachedToken = tok;
      local.set(KEY, tok);
      await Promise.all([IDB.put('token', tok), Vault.put('token', tok)]);
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});
  })();
  const session = {
    get() { return cachedToken || local.get(KEY); },
    async set(v) { cachedToken = v; local.set(KEY, v); await Promise.all([IDB.put('token', v), Vault.put('token', v)]); },
    async del() { cachedToken = null; local.del(KEY); try { sessionStorage.removeItem(KEY); } catch {} await Promise.all([IDB.del('token'), Vault.del('token')]); }
  };
  const messages = {
    network: 'تعذر الاتصال بالخادم. تأكد من الإنترنت وحاول تاني.',
    invalid: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
    locked: 'محاولات كتير غلط. الحساب اتقفل ربع ساعة.',
    disabled: 'الحساب ده موقوف. كلّم المسؤول عنك.',
    session: 'انتهت الجلسة. سجّل دخولك تاني.',
    forbidden: 'مش عندك صلاحية للعملية دي.',
    validation: 'في بيانات مش صحيحة. راجعها وحاول تاني.',
    not_found: 'العنصر ده مش موجود أو اتحذف.',
    exists: 'رقم الطالب ده مستخدم في حساب تاني.',
    email_exists: 'البريد ده مستخدم في حساب تاني.',
    username_exists: 'اسم المستخدم ده موجود قبل كده.',
    duplicate: 'في مرحلتين بنفس الاسم.',
    confirm: 'كلمة التأكيد غير صحيحة.',
    wrong_password: 'كلمة المرور الحالية غلط.',
    reason_required: 'لازم تحدد سبب الرفض أو تكتبه.',
    note_required: 'اخترت «سبب تاني»، اكتب السبب في الملاحظة.',
    audience: 'حدد المراحل أو الأرقام اللي الإشعار هيظهر لها.',
    dates: 'ميعاد الانتهاء لازم يكون بعد ميعاد البداية.',
    site_url: 'فحص الموقع غير جاهز. تواصل مع المسؤول عن إعداد المنصة.',
    manifest: 'تعذر قراءة قائمة ملفات الموقع. أعد رفع الموقع بالكامل أو تواصل مع المسؤول.',
    center: 'اختار السنتر والميعاد، أو خليه أونلاين.',
    file: 'في عنصر في المحاضرة من غير ملف أو الملف اتحذف. اختار ملف لكل عنصر.',
    file_used: 'الملف ده مستخدم في محاضرة. شيله من المحاضرة الأول.',
    drive_folder: 'فولدر حفظ الملفات غير جاهز. تواصل مع المسؤول عن إعداد المنصة.',
    drive_keys: 'إعدادات حساب رفع الملفات ناقصة. تواصل مع المسؤول.',
    drive_auth: 'تعذر الاتصال بحساب رفع الملفات. تواصل مع المسؤول.',
    drive_quota: 'مساحة حساب رفع الملفات غير متاحة. تواصل مع المسؤول لتغيير حساب التخزين.',
    drive_scope: 'صلاحيات رفع الملفات غير مكتملة. تواصل مع المسؤول لتفعيلها.',
    drive_access: 'حساب رفع الملفات لا يستطيع الوصول للفولدر. تواصل مع المسؤول.',
    drive: 'جوجل درايف رفض العملية. جرّب تاني أو راجع إعدادات الفولدر.',
    upload_expired: 'جلسة الرفع انتهت. ابدأ رفع الملف من الأول.',
    upload: 'تعذر رفع الصورة. حاول لاحقًا أو تواصل مع المسؤول.',
    exam_time: 'الامتحان لازم يكون له وقت (دقيقة على الأقل).',
    questions: 'كل سؤال محتاج نص، واختيارين على الأقل، وإجابة صح.',
    answers: 'حدد الإجابة الصح لكل صفحة.',
    too_long: 'الأسئلة طويلة أوي. قسّمها على أكتر من واجب.',
    slow: 'طلبات كتير ورا بعض. استنى دقيقة وحاول تاني.',
    sheet_locked: 'الورقة دي محمية ومش بتتعدل من هنا. عدّلها من القسم الخاص بيها.',
    conflict: 'في صف اتغير من وقت ما فتحت الصفحة. حدّث البيانات وراجع تعديلاتك تاني.',
    data_value: 'في قيمة مش مناسبة لنوع العمود. راجع التواريخ والأرقام.',
    data_headers: 'أعمدة الملف مش مطابقة لأعمدة الورقة. حمّل الورقة الأول واستخدمها كقالب.',
    duplicate_id: 'في صفين بنفس الـ id. كل صف لازم يكون له id مختلف.',
    server: 'حصلت مشكلة في الخادم. حاول تاني بعد شوية.'
  };
  const PERM_LABELS = {
    'students.view': 'عرض الطلاب وبياناتهم',
    'students.approve': 'تفعيل ورفض وإيقاف الطلاب',
    'students.edit': 'تعديل بيانات الطلاب',
    'students.password': 'تغيير كلمة مرور الطالب',
    'students.logout': 'إنهاء جلسات الطالب',
    'students.devices': 'عرض وإعادة ضبط بصمات الأجهزة',
    'students.delete': 'حذف الطلاب',
    'stages.edit': 'المراحل الدراسية',
    'courses.edit': 'الدورات والمحاضرات',
    'centers.edit': 'السناتر والمواعيد',
    'notices.edit': 'إشعارات الطلاب',
    'assess.edit': 'إنشاء وتعديل الواجبات والامتحانات والإجابات',
    'results.view': 'عرض الدرجات',
    'media.upload': 'رفع الفيديوهات والملفات',
    'media.delete': 'حذف الملفات المرفوعة',
    'codes.create': 'إنشاء الأكواد',
    'codes.manage': 'إيقاف وتفعيل الأكواد',
    'wallet.view': 'محافظ الطلاب ومشترياتهم',
    'settings.edit': 'إعدادات الموقع والصيانة والتسجيل',
    'contacts.edit': 'أرقام التواصل وصفحة «عن المنصة»',
    'staff.manage': 'إنشاء وإدارة الحسابات',
    'security.manage': 'الحماية والحظر',
    'logs.view': 'عرض سجل الأمان',
    'logs.clear': 'مسح سجل الأمان',
    'audit.view': 'عرض سجل العمليات',
    'audit.clear': 'مسح سجل العمليات',
    'data.view': 'عرض كل البيانات',
    'data.export': 'تحميل كل البيانات',
    'data.edit': 'تعديل وحذف وإضافة صفوف بعد المراجعة',
    'data.import': 'استبدال الأوراق من ملف Excel',
    'system.view': 'كشف الخادم والملفات',
    'system.run': 'تشغيل دوال الصيانة'
  };
  const GROUP_LABELS = { students: 'الطلاب', content: 'المحتوى', assess: 'الواجبات والامتحانات', media: 'الملفات', money: 'الأكواد والمحافظ', site: 'الموقع', team: 'الفريق', security: 'الأمان والسجلات', data: 'البيانات', system: 'الخادم' };
  const ROLE_LABELS = { developer: 'مطور', owner: 'مالك', staff: 'موظف' };
  const STATUS = { wait: ['تحت المراجعة', 'warn'], done: ['مفعّل', 'ok'], ban: ['موقوف', 'bad'], reject: ['مرفوض', 'bad'], active: ['نشط', 'ok'], disabled: ['موقوف', 'bad'] };
  function applyTheme(t) {
    root.dataset.theme = t;
    document.querySelectorAll('[data-theme-toggle] use').forEach(u => u.setAttribute('href', t === 'dark' ? '#i-sun' : '#i-moon'));
  }
  applyTheme(local.get(THEME) === 'light' ? 'light' : 'dark');
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-theme-toggle]')) return;
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    local.set(THEME, t);
  });
  const APIS = window.PANEL_CONFIG.apis;
  let apiIdx = (() => { try { const v = Number(sessionStorage.getItem('sc-panel-api')); return Number.isInteger(v) && v >= 0 && v < APIS.length ? v : 0; } catch { return 0; } })();
  function setApiIdx(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= APIS.length || idx === apiIdx) return;
    apiIdx = idx;
    try { sessionStorage.setItem('sc-panel-api', String(idx)); } catch {}
  }
  async function apiOnce(idx, action, payload) {
    let res;
    try {
      res = await fetch(APIS[idx], {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
        credentials: 'omit',
        signal: AbortSignal.timeout(60000)
      });
    } catch { return { ok: false, code: 'network', _retry: true }; }
    try {
      const data = await res.json();
      if (!data || typeof data.ok !== 'boolean') return { ok: false, code: 'server', _retry: true };
      if (res.status >= 500 || res.status === 429 || data.code === 'server' || data.code === 'slow') data._retry = true;
      data._serverIdx = idx;
      return data;
    } catch { return { ok: false, code: res.status === 403 ? 'forbidden' : 'server', _retry: res.status >= 500 || res.status === 429 }; }
  }
  async function api(action, payload = {}, opts = {}) {
    const idx = typeof opts.serverIdx === 'number' && opts.serverIdx >= 0 && opts.serverIdx < APIS.length ? opts.serverIdx : apiIdx;
    let data = await apiOnce(idx, action, payload);
    if (data._retry && !opts.noFailover && APIS.length > 1) {
      const alt = (idx + 1) % APIS.length;
      const altData = await apiOnce(alt, action, payload);
      if (!altData._retry || (altData.code !== 'network' && data.code === 'network')) {
        data = altData;
        setApiIdx(alt);
      }
    }
    delete data._retry;
    return data;
  }
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v === null || v === undefined) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return el;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-' + name); svg.append(use);
    return svg;
  }
  function date(v, withTime) {
    const d = v ? new Date(v) : null;
    if (!d || Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('ar-EG', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function pill(status) { const s = STATUS[status] || [status || '—', '']; return h('span', { class: 'pill', 'data-tone': s[1], text: s[0] }); }
  function busy(btn, on) { if (!btn) return; btn.disabled = on; btn.classList.toggle('loading', on); btn.setAttribute('aria-busy', String(on)); }
  function alert(el, text, type = 'error') { el.textContent = text || ''; el.dataset.type = type; el.hidden = !text; }
  const workerOrigin = idx => new URL(APIS[typeof idx === 'number' && idx >= 0 && idx < APIS.length ? idx : apiIdx]).origin;
  return { ready, workerOrigin, apis: () => APIS.slice(), currentApiIndex: () => apiIdx, setApiIndex: setApiIdx, api, h, icon, date, pill, busy, alert, message: c => messages[c] || messages.server, PERM_LABELS, GROUP_LABELS, ROLE_LABELS, token: session.get, setToken: session.set, clearToken: session.del };
})();
