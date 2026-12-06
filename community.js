window.PanelCommunity = (() => {
  const K = window.Kit;
  const { h, icon, call, setView, failed, tone, note, card, field, select, confirmButton, openDialog, dlg, busy, alert, message, date } = K;

  const CATS = { all: 'الكل', question: 'سؤال', summary: 'ملخص', poll: 'استطلاع رأي', post: 'منشور عادي' };
  const REACTS = [
    ['like', 'لايك'], ['love', 'لاف'], ['haha', 'هاها'],
    ['angry', 'أغضبني'], ['adore', 'أحببت'], ['agree', 'موافقة'], ['refuse', 'أرفض']
  ];

  let filterCat = 'all';
  let sortBy = 'newest';
  let searchQ = '';
  let data = null;

  const load = async (force = false) => {
    const r = await K.get('community', () => call('admin.community'), force);
    if (r.ok) data = r;
    return r;
  };
  const keep = x => { if (x && x.ok) { data = x; K.put('community', x); } return x; };

  const scoreOf = p => {
    const rs = Object.values(p.reactions || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const ps = (p.poll || []).reduce((a, o) => a + (Number(o.count) || 0), 0);
    return rs + (Number(p.commentsCount) || 0) * 2 + ps;
  };

  function editPostDialog(post) {
    const prio = select([['normal', 'عادي'], ['important', 'مهم (مثبّت فوق الكل)']], post.priority || 'normal');
    const cat = select([['post', 'منشور عادي'], ['question', 'سؤال'], ['summary', 'ملخص'], ['poll', 'استطلاع رأي']], post.category || 'post');
    const hook = h('input', { value: post.hook || '', maxlength: 120 });
    const body = h('textarea', { rows: 4, maxlength: 3000 }, post.body || '');
    const rxInputs = {};
    const rxGrid = h('div', { class: 'grid-2' }, REACTS.map(([k, lbl]) => {
      const inp = h('input', { type: 'number', min: 0, max: 1000000, dir: 'ltr', value: Number(post.reactions?.[k] || 0) });
      rxInputs[k] = inp;
      return field(lbl, inp);
    }));

    const pollRows = (post.poll || []).map(o => ({
      textInp: h('input', { value: o.text || '', maxlength: 100 }),
      cntInp: h('input', { type: 'number', min: 0, max: 1000000, dir: 'ltr', value: Number(o.count || 0) })
    }));
    const pollSection = h('div', { class: 'list', hidden: cat.value !== 'poll' },
      h('strong', { text: 'تعديل الاستطلاع والأصوات' }),
      ...pollRows.map((r, i) => h('div', { class: 'grid-2' }, field(`اختيار ${i + 1}`, r.textInp), field('الأصوات', r.cntInp)))
    );
    cat.addEventListener('change', () => { pollSection.hidden = cat.value !== 'poll'; });

    const msg = note();
    const save = h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      const reactions = {};
      for (const [k] of REACTS) reactions[k] = Math.max(0, Math.floor(Number(rxInputs[k].value) || 0));
      const poll = cat.value === 'poll' ? pollRows.map(r => ({ text: r.textInp.value.trim(), count: Math.max(0, Math.floor(Number(r.cntInp.value) || 0)) })).filter(x => x.text) : [];
      if (cat.value === 'poll' && poll.length < 2) { alert(msg, 'الاستطلاع لازم يحتوي على اختيارين على الأقل.'); return; }
      busy(save, true);
      const x = keep(await call('admin.communityPostSave', {
        id: post.id, category: cat.value, hook: hook.value.trim(), body: body.value.trim(),
        priority: prio.value, reactions, poll
      }));
      busy(save, false);
      if (!x.ok) { alert(msg, message(x.code)); return; }
      dlg.close();
      view();
    } }, icon('check'), 'حفظ التعديلات');

    openDialog('تعديل المنشور والتفاعلات', [
      msg,
      h('div', { class: 'grid-2' }, field('الأولوية', prio), field('الفئة', cat)),
      field('العنوان الرئيسي (HOOK)', hook),
      field('نص المنشور', body),
      h('strong', { text: 'أعداد التفاعلات' }),
      rxGrid,
      pollSection
    ], [save]);
  }

  function commentsDialog(post) {
    const postComments = (data?.comments || []).filter(c => c.postId === post.id);
    const msg = note();
    const listBox = h('div', { class: 'list' });
    const renderList = () => {
      const current = (data?.comments || []).filter(c => c.postId === post.id);
      if (!current.length) { listBox.replaceChildren(h('p', { class: 'empty', text: 'مفيش تعليقات على المنشور ده.' })); return; }
      listBox.replaceChildren(...current.map(c => {
        const bodyInp = h('input', { value: c.body || '', maxlength: 1000 });
        const loveInp = h('input', { type: 'number', min: 0, max: 1000000, dir: 'ltr', value: Number(c.loves || 0) });
        const saveBtn = h('button', { class: 'btn outline small', type: 'button', onclick: async () => {
          busy(saveBtn, true);
          const x = keep(await call('admin.communityCommentSave', { id: c.id, body: bodyInp.value.trim(), loves: Math.max(0, Math.floor(Number(loveInp.value) || 0)) }));
          busy(saveBtn, false);
          if (!x.ok) { alert(msg, message(x.code)); return; }
          alert(msg, 'تم حفظ التعليق.', 'success');
          renderList();
        } }, icon('check'), 'حفظ');
        const delBtn = confirmButton('حذف', 'danger small', async btn => {
          busy(btn, true);
          const x = keep(await call('admin.communityCommentDelete', { id: c.id }));
          busy(btn, false);
          if (!x.ok) { alert(msg, message(x.code)); return; }
          renderList();
        });
        return h('div', { class: 'card', style: 'padding:12px' },
          h('div', { class: 'row-item' }, h('b', { text: c.authorName + (c.parentId ? ' (رد)' : '') }), h('small', { text: date(c.createdAt, true) })),
          h('div', { class: 'grid-2' }, field('التعليق', bodyInp), field('عدد اللاف', loveInp)),
          h('div', { class: 'actions' }, saveBtn, delBtn)
        );
      }));
    };
    renderList();
    openDialog('إدارة التعليقات والردود', [msg, listBox], [
      h('button', { class: 'btn outline', type: 'button', onclick: () => { dlg.close(); view(); } }, 'إغلاق')
    ]);
  }

  async function view() {
    const r = await load();
    if (!r.ok) return failed(r, view);

    const posts = (data.posts || []).filter(p => {
      if (filterCat === 'important' && p.priority !== 'important') return false;
      if (filterCat !== 'all' && filterCat !== 'important' && p.category !== filterCat) return false;
      if (searchQ) {
        const q = searchQ.toLowerCase();
        if (![p.authorName, p.hook, p.body].some(v => String(v || '').toLowerCase().includes(q))) return false;
      }
      return true;
    }).slice().sort((a, b) => {
      if (a.priority !== b.priority) return a.priority === 'important' ? -1 : 1;
      if (sortBy === 'oldest') return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      if (sortBy === 'top') return scoreOf(b) - scoreOf(a) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

    const qInp = h('input', { type: 'search', value: searchQ, placeholder: 'بحث باسم الطالب أو النص' });
    const catSel = select([['all', 'الكل'], ['important', 'مهم فقط'], ['question', 'أسئلة'], ['summary', 'ملخصات'], ['poll', 'استطلاعات رأي'], ['post', 'منشورات عادية']], filterCat);
    const sortSel = select([['newest', 'الأحدث'], ['oldest', 'الأقدم'], ['top', 'الأكثر تفاعلًا']], sortBy);
    qInp.addEventListener('input', () => { searchQ = qInp.value.trim(); view(); });
    catSel.addEventListener('change', () => { filterCat = catSel.value; view(); });
    sortSel.addEventListener('change', () => { sortBy = sortSel.value; view(); });

    const fb = note();
    const list = posts.length ? h('div', { class: 'list' }, posts.map(p => {
      const rxSummary = REACTS.map(([k, lbl]) => `${lbl}: ${p.reactions?.[k] || 0}`).join(' · ');
      const togglePrio = h('button', { class: 'btn outline small', type: 'button', onclick: async () => {
        busy(togglePrio, true);
        const nextPrio = p.priority === 'important' ? 'normal' : 'important';
        const x = keep(await call('admin.communityPostSave', {
          id: p.id, category: p.category, hook: p.hook, body: p.body,
          priority: nextPrio, reactions: p.reactions, poll: p.poll
        }));
        busy(togglePrio, false);
        if (!x.ok) { alert(fb, message(x.code)); return; }
        view();
      } }, p.priority === 'important' ? 'إلغاء التثبيت (عادي)' : 'تعيين كمهم (أولوية)');
      const editBtn = h('button', { class: 'btn outline small', type: 'button', onclick: () => editPostDialog(p) }, icon('edit'), 'تعديل / تفاعلات');
      const commBtn = h('button', { class: 'btn outline small', type: 'button', onclick: () => commentsDialog(p) }, icon('list'), `التعليقات (${p.commentsCount || 0})`);
      const delBtn = confirmButton('حذف', 'danger small', async btn => {
        busy(btn, true);
        const x = keep(await call('admin.communityPostDelete', { id: p.id }));
        busy(btn, false);
        if (!x.ok) { alert(fb, message(x.code)); return; }
        view();
      });
      return h('div', { class: 'card' },
        h('div', { class: 'row-item' },
          h('div', {}, h('b', { text: p.authorName }), ' · ', tone(CATS[p.category] || p.category, ''), ' ', p.priority === 'important' ? tone('مهم (مثبت)', 'ok') : tone('عادي', '')),
          h('small', { text: date(p.createdAt, true) })
        ),
        p.hook ? h('h3', { text: p.hook }) : null,
        p.body ? h('p', { text: p.body }) : null,
        p.imageUrl ? h('img', { src: p.imageUrl, style: 'max-height:180px;border-radius:10px;object-fit:contain' }) : null,
        h('small', { class: 'muted', text: rxSummary }),
        h('div', { class: 'actions' }, togglePrio, editBtn, commBtn, delBtn)
      );
    })) : h('p', { class: 'empty', text: 'مفيش منشورات مطابقة للبحث.' });

    setView(
      card('إدارة المجتمع', `إجمالي المنشورات: ${(data.posts || []).length} · إجمالي التعليقات: ${(data.comments || []).length}. المنشور «مهم» يظهر فوق كل المنشورات للطلاب.`, null,
        h('div', { class: 'toolbar' }, field('بحث', qInp), field('الفئة', catSel), field('الترتيب', sortSel)),
        fb, list)
    );
  }

  return { view, prefetch: () => load() };
})();
