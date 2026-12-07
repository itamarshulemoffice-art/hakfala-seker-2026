// דשבורד הסקר: סקירה, פילוח לפי קבוצות, תשובות פתוחות, משיבים, הגדרות.
(() => {
  const CFG = window.SITE_CONFIG || {};
  const QS = window.SURVEY.questions.filter(q => q.type !== 'info');
  const Q = Object.fromEntries(QS.map(q => [q.id, q]));
  const SHEET = !!CFG.endpoint;
  const KEY_STORE = 'seker26-admin-key';
  const DEMO_STORE = 'seker26-demo-responses';
  const DEMO_SETTINGS = 'seker26-demo-settings';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let all = [];          // כל התשובות (כולל מחוקות)
  let settings = { ...window.SITE_DEFAULTS };
  const filters = {};    // dim -> value
  let tab = 'overview';
  const ui = { crossA: 'sector', crossB: 'stage', openQ: 'challenge', search: '', hotOnly: false, showDeleted: false };

  // ---------- ממדים לפילוח ----------
  const bucket = (n, edges, labels) => { if (n === '' || n == null || isNaN(n)) return ''; n = Number(n); for (let i = 0; i < edges.length; i++) if (n <= edges[i]) return labels[i]; return labels[labels.length - 1]; };
  const AGE = ['עד 25', '26 עד 35', '36 עד 45', '46 עד 55', '56 ומעלה'];
  const YEARS = ['עד שנה', '2 עד 3 שנים', '4 עד 7 שנים', '8 עד 15 שנים', 'מעל 15 שנים'];
  const shortOf = (q, v) => { if (!v) return ''; if (v.startsWith('אחר')) return 'אחר'; const i = q.options.indexOf(v); return i >= 0 && q.short ? q.short[i] : v; };
  const closed = id => ({ id, label: Q[id].label, values: (Q[id].short || Q[id].options), multi: Q[id].type === 'multi',
    get: r => { const a = r.answers[id]; if (!a) return Q[id].type === 'multi' ? [] : ''; return Q[id].type === 'multi' ? a.split(' | ').map(v => shortOf(Q[id], v)) : shortOf(Q[id], a); } });
  const DIMS = [
    closed('sector'), closed('gender'),
    { id: 'ageGroup', label: 'קבוצת גיל', values: AGE, get: r => bucket(r.answers.age, [25, 35, 45, 55], AGE) },
    closed('status'), closed('stage'), closed('revenue'), closed('team'),
    { id: 'yearsGroup', label: 'ותק העסק', values: YEARS, get: r => bucket(r.answers.years, [1, 3, 7, 15], YEARS) },
    closed('activity'), closed('worked'), closed('wanthelp'), closed('format'), closed('tried'), closed('help'),
    { id: 'consent', label: 'אישור דיוור', values: ['אישר דיוור', 'לא אישר'], get: r => (r.consent ? 'אישר דיוור' : 'לא אישר') },
    { id: 'details', label: 'פרטים', values: ['השאיר פרטים', 'אנונימי'], get: r => (r.email || r.phone || r.name ? 'השאיר פרטים' : 'אנונימי') }
  ];
  const DIM = Object.fromEntries(DIMS.map(d => [d.id, d]));
  const FILTER_DIMS = ['sector', 'gender', 'ageGroup', 'status', 'stage', 'revenue', 'team', 'activity', 'worked', 'wanthelp', 'consent'];
  const OVERVIEW_DIMS = ['sector', 'stage', 'revenue', 'status', 'activity', 'team', 'ageGroup', 'gender', 'yearsGroup', 'tried', 'help', 'format', 'worked', 'wanthelp'];
  const OPEN_QS = QS.filter(q => q.type === 'long' || q.type === 'short');
  const has = (r, d, v) => { const x = d.get(r); return Array.isArray(x) ? x.includes(v) : x === v; };

  const live = () => all.filter(r => !r.deleted_at);
  const view = () => live().filter(r => Object.keys(filters).every(k => has(r, DIM[k], filters[k])));

  // ---------- נתונים ----------
  const key = () => localStorage.getItem(KEY_STORE) || '';
  async function call(action, payload) {
    const res = await fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ action, key: key(), ...payload }) });
    const data = await res.json().catch(() => ({}));
    if (!data.ok) { if (data.error === 'key') { localStorage.removeItem(KEY_STORE); showLogin(true); } throw new Error(data.error || 'sheet'); }
    return data;
  }
  const api = SHEET ? {
    async list() { const d = await call('list'); return d.responses || []; },
    async update(id, patch) { await call('update', { id, patch }); },
    async settings() { const res = await fetch(CFG.endpoint + '?action=content'); const d = await res.json(); return d.content || {}; },
    async saveSettings(map) { await call('setContent', { map }); },
    async mailPending() { return (await call('mailPending')).sent || 0; }
  } : {
    async list() { return JSON.parse(localStorage.getItem(DEMO_STORE) || '[]'); },
    async update(id, patch) { const a = JSON.parse(localStorage.getItem(DEMO_STORE) || '[]'); const r = a.find(x => x.id === id); if (r) Object.assign(r, patch); localStorage.setItem(DEMO_STORE, JSON.stringify(a)); },
    async settings() { return JSON.parse(localStorage.getItem(DEMO_SETTINGS) || '{}'); },
    async saveSettings(map) { localStorage.setItem(DEMO_SETTINGS, JSON.stringify(map)); },
    async mailPending() { return 0; }
  };

  async function refresh() {
    $('#refresh').disabled = true;
    try {
      const [list, st] = await Promise.all([api.list(), api.settings()]);
      all = list.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      settings = { ...window.SITE_DEFAULTS };
      Object.keys(st).forEach(k => { if (st[k] !== '' && st[k] != null) settings[k] = String(st[k]); });
      draw();
    } catch (e) { if (e.message !== 'key') toast('לא הצלחתי לטעון את הנתונים. נסה שוב.'); }
    $('#refresh').disabled = false;
  }

  // ---------- עזרים ----------
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
  const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }); };
  const waLink = phone => { let p = String(phone || '').replace(/\D/g, ''); if (p.startsWith('0')) p = '972' + p.slice(1); return p.length >= 11 ? 'https://wa.me/' + p : ''; };
  const isHot = r => r.answers.wanthelp === 'כן';
  function counts(rows, d) {
    const m = new Map(d.values.map(v => [v, 0]));
    let base = 0;
    rows.forEach(r => { const x = d.get(r); const arr = Array.isArray(x) ? x : (x ? [x] : []); if (arr.length) base++; arr.forEach(v => m.set(v, (m.get(v) || 0) + 1)); });
    return { m, base };
  }

  // ---------- ציור ----------
  function draw() {
    $('#mode').textContent = SHEET ? 'מחובר: התשובות נשמרות באחסון הפרטי של הסקר' : 'מצב הדגמה: הנתונים נשמרים רק בדפדפן הזה';
    drawFilters();
    $('#filters').hidden = tab === 'settings';
    ({ overview: drawOverview, cross: drawCross, open: drawOpen, people: drawPeople, settings: drawSettings })[tab]();
  }

  function drawFilters() {
    const box = $('#filterSelects');
    box.textContent = '';
    FILTER_DIMS.forEach(id => {
      const d = DIM[id];
      const s = el('select');
      s.setAttribute('aria-label', 'סינון לפי ' + d.label);
      s.append(new Option(d.label + ': הכל', ''));
      d.values.forEach(v => s.append(new Option(v, v)));
      s.value = filters[id] || '';
      s.classList.toggle('on', !!filters[id]);
      s.addEventListener('change', () => { if (s.value) filters[id] = s.value; else delete filters[id]; draw(); });
      box.append(s);
    });
    const n = view().length, t = live().length;
    $('#filterSum').textContent = Object.keys(filters).length ? 'מציג ' + n + ' מתוך ' + t + ' משיבים' : t + ' משיבים בסך הכל';
    $('#clearFilters').hidden = !Object.keys(filters).length;
  }

  function emptyState(box) {
    const e = el('div', 'empty');
    e.append(el('b', '', live().length ? 'אין משיבים שמתאימים לסינון הזה' : 'עוד אין תשובות'), document.createTextNode(live().length ? 'נסה להסיר אחד מהסינונים.' : 'ברגע שמישהו ימלא את הסקר, התשובות יופיעו כאן.'));
    box.append(e);
  }

  function drawOverview() {
    const box = $('#tab-overview');
    box.textContent = '';
    const rows = view();
    const today = new Date().toDateString();
    const secs = rows.map(r => Number(r.seconds)).filter(s => s > 20 && s < 7200).sort((a, b) => a - b);
    const med = secs.length ? Math.round(secs[Math.floor(secs.length / 2)] / 60) : null;
    const withDetails = rows.filter(r => r.email || r.phone).length;
    const consent = rows.filter(r => r.consent).length;
    const hot = rows.filter(isHot).length;
    const kp = el('div', 'kpis');
    [
      ['משיבים', rows.length, rows.filter(r => new Date(r.created_at).toDateString() === today).length + ' היום', true],
      ['השאירו פרטים', withDetails, pct(withDetails, rows.length) + '% מהמשיבים'],
      ['אישרו דיוור', consent, pct(consent, rows.length) + '% מהמשיבים'],
      ['רוצים עזרה אישית', hot, pct(hot, rows.length) + '% מהמשיבים'],
      ['עבדו איתך בעבר', rows.filter(r => r.answers.worked === 'כן').length, 'לקוחות קיימים'],
      ['דקות למילוי', med == null ? '-' : med, 'חציון']
    ].forEach(([label, n, sub, dark]) => { const k = el('div', 'kpi' + (dark ? ' kpi--dark' : '')); k.append(el('span', '', label), el('b', '', String(n)), el('small', '', sub)); kp.append(k); });
    box.append(kp);
    if (!rows.length) return emptyState(box);
    const grid = el('div', 'grid');
    OVERVIEW_DIMS.forEach(id => grid.append(chartCard(DIM[id], rows)));
    box.append(grid);
    box.append(el('p', 'note', 'לחיצה על שורה בגרף מסננת את כל הדשבורד לפי הקבוצה הזו.'));
  }

  function chartCard(d, rows) {
    const { m, base } = counts(rows, d);
    const card = el('div', 'card');
    card.append(el('h3', '', d.label), el('p', 'card__sub', base + ' ענו' + (d.multi ? ' · אפשר היה לסמן כמה' : '')));
    const bars = el('div', 'bars');
    const max = Math.max(1, ...m.values());
    const top = Math.max(...m.values());
    d.values.forEach(v => {
      const n = m.get(v) || 0;
      const b = el('button', 'barrow' + (n && n === top ? ' top' : ''));
      b.type = 'button';
      b.title = 'לסנן לפי: ' + v;
      const num = el('span', 'barrow__n'); num.append(el('b', '', String(n)), document.createTextNode(' · ' + pct(n, base) + '%'));
      const tr = el('span', 'barrow__t'); const fill = el('i'); fill.style.width = (n / max) * 100 + '%'; tr.append(fill);
      b.append(el('span', 'barrow__l', v), num, tr);
      b.addEventListener('click', () => { if (filters[d.id] === v) delete filters[d.id]; else filters[d.id] = v; draw(); window.scrollTo(0, 0); });
      bars.append(b);
    });
    card.append(bars);
    return card;
  }

  function dimSelect(value, onChange, label) {
    const l = el('label', '', label);
    const s = el('select');
    DIMS.forEach(d => s.append(new Option(d.label, d.id)));
    s.value = value;
    s.addEventListener('change', () => onChange(s.value));
    l.append(s);
    return l;
  }

  function drawCross() {
    const box = $('#tab-cross');
    box.textContent = '';
    const rows = view();
    const pick = el('div', 'pick');
    pick.append(dimSelect(ui.crossA, v => { ui.crossA = v; drawCross(); }, 'מחלקים את הקהל לפי'), dimSelect(ui.crossB, v => { ui.crossB = v; drawCross(); }, 'ורואים בכל קבוצה את'));
    box.append(pick);
    if (!rows.length) return emptyState(box);
    const A = DIM[ui.crossA], B = DIM[ui.crossB];
    const card = el('div', 'card');
    card.append(el('h3', '', A.label + ' מול ' + B.label), el('p', 'card__sub', 'בכל שורה: כמה אחוזים מהקבוצה בחרו בכל תשובה. ככל שהתא זהוב יותר, יותר אנשים שם.'));
    const sc = el('div', 'scroll');
    const t = el('table', 'cross');
    const hr = el('tr'); hr.append(el('th', '', A.label), el('th', '', 'משיבים'));
    B.values.forEach(v => hr.append(el('th', '', v)));
    const thead = el('thead'); thead.append(hr); t.append(thead);
    const tb = el('tbody');
    const addRow = (name, group, bold) => {
      const { m, base } = counts(group, B);
      const tr = el('tr');
      const first = el('td', '', name); if (bold) first.style.fontWeight = '900';
      tr.append(first, el('td', '', String(group.length)));
      B.values.forEach(v => {
        const n = m.get(v) || 0, p = pct(n, base);
        const td = el('td');
        td.append(el('b', '', p + '%'), el('small', '', String(n)));
        td.style.background = 'rgb(230 203 114 / ' + (p / 100) * 0.9 + ')';
        tr.append(td);
      });
      tb.append(tr);
    };
    A.values.forEach(v => { const g = rows.filter(r => has(r, A, v)); if (g.length) addRow(v, g); });
    addRow('כל המשיבים', rows, true);
    t.append(tb); sc.append(t); card.append(sc);
    card.append(el('p', 'note', 'קבוצה של פחות מ-5 משיבים היא רק כיוון, לא מסקנה.'));
    box.append(card);
  }

  function tags(r) {
    const out = [];
    [['sector'], ['stage'], ['revenue']].forEach(([id]) => { const v = DIM[id].get(r); if (v) out.push(el('span', 'chip', v)); });
    if (isHot(r)) out.push(el('span', 'chip chip--gold', 'רוצה עזרה אישית'));
    if (r.answers.worked === 'כן') out.push(el('span', 'chip chip--dark', 'לקוח קיים'));
    return out;
  }

  function drawOpen() {
    const box = $('#tab-open');
    box.textContent = '';
    const pick = el('div', 'pick');
    const l1 = el('label', '', 'השאלה'); const s = el('select');
    OPEN_QS.forEach(q => s.append(new Option(q.label, q.id)));
    s.value = ui.openQ; s.addEventListener('change', () => { ui.openQ = s.value; drawOpen(); }); l1.append(s);
    const l2 = el('label', '', 'חיפוש מילה בתשובות'); const inp = el('input'); inp.type = 'search'; inp.value = ui.search; inp.placeholder = 'למשל: לידים, זמן, עובדים';
    inp.addEventListener('input', () => { ui.search = inp.value; drawOpenList(); }); l2.append(inp);
    pick.append(l1, l2);
    box.append(pick, el('p', 'card__sub', Q[ui.openQ].title));
    const list = el('div', 'answers'); list.id = 'openList';
    box.append(list);
    drawOpenList();
  }
  function drawOpenList() {
    const list = $('#openList');
    list.textContent = '';
    const term = ui.search.trim();
    const rows = view().filter(r => (r.answers[ui.openQ] || '').trim()).filter(r => !term || r.answers[ui.openQ].includes(term));
    if (!rows.length) return emptyState(list);
    list.append(el('p', 'card__sub', rows.length + ' תשובות'));
    rows.forEach(r => {
      const a = el('div', 'ans');
      a.append(el('p', '', r.answers[ui.openQ]));
      const meta = el('div', 'ans__meta');
      meta.append(...tags(r));
      const who = el('button', 'ans__who', (r.name || 'אנונימי') + ' · כל התשובות');
      who.type = 'button'; who.addEventListener('click', () => openDrawer(r));
      meta.append(who);
      a.append(meta);
      list.append(a);
    });
  }

  function drawPeople() {
    const box = $('#tab-people');
    box.textContent = '';
    const pick = el('div', 'pick');
    const mk = (text, on, fn) => { const b = el('button', 'b b--sm ' + (on ? '' : 'b--line'), text); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const hotN = view().filter(isHot).length;
    pick.append(mk('רק מי שביקש קשר (' + hotN + ')', ui.hotOnly, () => { ui.hotOnly = !ui.hotOnly; drawPeople(); }));
    const delN = all.filter(r => r.deleted_at).length;
    if (delN || ui.showDeleted) pick.append(mk('סל מחזור (' + delN + ')', ui.showDeleted, () => { ui.showDeleted = !ui.showDeleted; drawPeople(); }));
    box.append(pick);
    let rows = ui.showDeleted ? all.filter(r => r.deleted_at) : view();
    if (ui.hotOnly) rows = rows.filter(isHot);
    if (!rows.length) return emptyState(box);
    rows = rows.filter(isHot).concat(rows.filter(r => !isHot(r)));
    if (hotN && !ui.showDeleted) box.append(el('p', 'hotnote', hotN + ' משיבים ביקשו שאיצור איתם קשר. הם מסומנים בזהב ומופיעים ראשונים.'));
    const card = el('div', 'card'); const sc = el('div', 'scroll');
    const t = el('table', 'people');
    const hr = el('tr');
    ['תאריך', 'שם', 'טלפון', 'מייל', 'מגזר', 'מצב העסק', 'הכנסה חודשית', 'רוצה עזרה', 'דיוור', 'מתנה נשלחה'].forEach(h => hr.append(el('th', '', h)));
    const thead = el('thead'); thead.append(hr); t.append(thead);
    const tb = el('tbody');
    rows.forEach(r => {
      const tr = el('tr');
      [fmtDate(r.created_at), r.name || 'אנונימי', r.phone || '', r.email || '', DIM.sector.get(r), DIM.stage.get(r), DIM.revenue.get(r), r.answers.wanthelp || '', r.consent ? 'כן' : 'לא', r.mailed ? 'כן' : 'לא']
        .forEach(v => tr.append(el('td', '', v)));
      if (isHot(r)) { tr.className = 'hot'; tr.children[1].prepend(el('span', 'hottag', 'ליצור קשר')); }
      tr.tabIndex = 0;
      tr.addEventListener('click', () => openDrawer(r));
      tr.addEventListener('keydown', e => { if (e.key === 'Enter') openDrawer(r); });
      tb.append(tr);
    });
    t.append(tb); sc.append(t); card.append(sc);
    box.append(card);
  }

  function openDrawer(r) {
    const b = $('#drawerBody');
    b.textContent = '';
    b.append(el('h2', '', r.name || 'משיב אנונימי'), el('p', 'card__sub', fmtDate(r.created_at) + (r.device ? ' · ' + r.device : '') + (r.source ? ' · מקור: ' + r.source : '')));
    const acts = el('div', 'drawer__acts');
    const wa = waLink(r.phone);
    if (wa) { const a = el('a', 'b b--wa b--sm', 'וואטסאפ'); a.href = wa; a.target = '_blank'; a.rel = 'noopener'; acts.append(a); }
    if (r.phone) { const a = el('a', 'b b--line b--sm', r.phone); a.href = 'tel:' + String(r.phone).replace(/[^\d+]/g, ''); acts.append(a); }
    if (r.email) { const a = el('a', 'b b--line b--sm', r.email); a.href = 'mailto:' + r.email; acts.append(a); }
    const del = el('button', 'b b--line b--sm', r.deleted_at ? 'שחזור מסל המחזור' : 'העברה לסל המחזור');
    del.type = 'button';
    del.addEventListener('click', async () => {
      const patch = { deleted_at: r.deleted_at ? null : new Date().toISOString() };
      try { await api.update(r.id, patch); Object.assign(r, patch); $('#drawer').hidden = true; draw(); toast(patch.deleted_at ? 'הועבר לסל המחזור. אפשר לשחזר משם.' : 'שוחזר.'); } catch (e) { toast('הפעולה לא הצליחה.'); }
    });
    acts.append(del);
    b.append(acts);
    const meta = el('div', 'ans__meta'); meta.append(...tags(r), el('span', 'chip', r.consent ? 'אישר דיוור' : 'לא אישר דיוור')); meta.style.marginBottom = '10px';
    b.append(meta);
    QS.forEach(q => { const a = r.answers[q.id]; if (!a) return; const d = el('div', 'qa'); d.append(el('span', '', q.label), el('p', '', a.split(' | ').join('\n'))); b.append(d); });
    $('#drawer').hidden = false;
  }

  function drawSettings() {
    const box = $('#tab-settings');
    box.textContent = '';
    const wrap = el('div', 'set');
    if (!settings['gift.url']) wrap.append(el('div', 'warn', 'חסר קישור למתנה. עד שתדביק אותו כאן, מי שמסיים את הסקר רואה "הקישור יישלח אליך למייל", והמייל לא יוצא.'));
    const form = el('form', 'card');
    let group = '';
    window.SITE_SETTINGS.forEach(s => {
      if (s.group !== group) { group = s.group; const h = el('h3', '', group); if (form.children.length) h.style.marginTop = '14px'; form.append(h); }
      const l = el('label', '', s.label);
      const inp = el(s.type === 'long' ? 'textarea' : 'input');
      inp.name = s.key; inp.value = settings[s.key] ?? '';
      if (s.type === 'url') { inp.dir = 'ltr'; inp.placeholder = 'https://'; inp.inputMode = 'url'; }
      l.append(inp); form.append(l);
    });
    const acts = el('div', 'set__acts');
    acts.append(el('button', 'b b--gold', 'שמירה'));
    form.append(acts);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const map = {};
      for (const s of window.SITE_SETTINGS) {
        const v = form.elements[s.key].value.trim();
        if (s.type === 'url' && v && !/^https:\/\//i.test(v)) return toast('קישור חייב להתחיל ב-https://');
        map[s.key] = v;
      }
      try { await api.saveSettings(map); Object.assign(settings, window.SITE_DEFAULTS, Object.fromEntries(Object.entries(map).filter(([, v]) => v !== ''))); toast('נשמר. האתר מתעדכן מיד.'); drawSettings(); } catch (err) { toast('השמירה לא הצליחה.'); }
    });
    wrap.append(form);

    const tools = el('div', 'card');
    tools.append(el('h3', '', 'כלים'));
    const ta = el('div', 'set__acts');
    const copy = el('button', 'b b--line', 'העתקת הקישור לסקר'); copy.type = 'button';
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(CFG.siteUrl); toast('הקישור הועתק: ' + CFG.siteUrl); } catch (e) { toast(CFG.siteUrl); } });
    ta.append(copy);
    if (SHEET) {
      if (CFG.mail) {
      const pending = live().filter(r => r.email && r.consent && !r.mailed).length;
      const send = el('button', 'b', 'שליחת המתנה במייל למי שעוד לא קיבל (' + pending + ')'); send.type = 'button';
      send.disabled = !pending || !settings['gift.url'];
      send.addEventListener('click', async () => {
        if (!confirm('לשלוח עכשיו מייל עם קישור המתנה ל-' + pending + ' משיבים שאישרו דיוור ועוד לא קיבלו?')) return;
        send.disabled = true;
        try { const n = await api.mailPending(); toast('נשלחו ' + n + ' מיילים.'); refresh(); } catch (e) { toast('השליחה לא הצליחה.'); send.disabled = false; }
      });
      ta.append(send);
      }
      const out = el('button', 'b b--line', 'יציאה'); out.type = 'button';
      out.addEventListener('click', () => { localStorage.removeItem(KEY_STORE); location.reload(); });
      ta.append(out);
    } else {
      const fill = el('button', 'b b--line', 'מילוי 40 תשובות לדוגמה (בדיקה בלבד)'); fill.type = 'button';
      fill.addEventListener('click', () => { demoFill(40); refresh(); toast('נוספו 40 תשובות לדוגמה. הן לא אמיתיות.'); });
      const clr = el('button', 'b b--line', 'ניקוי נתוני ההדגמה'); clr.type = 'button';
      clr.addEventListener('click', () => { if (confirm('למחוק את כל נתוני ההדגמה מהדפדפן הזה?')) { localStorage.removeItem(DEMO_STORE); refresh(); } });
      ta.append(fill, clr);
    }
    tools.append(ta);
    wrap.append(tools);
    box.append(wrap);
  }

  // ---------- ייצוא לאקסל ----------
  function exportCsv() {
    const rows = view();
    if (!rows.length) return toast('אין מה להוריד.');
    const head = ['תאריך', 'שם', 'טלפון', 'מייל', 'אישור דיוור', 'מתנה נשלחה', ...QS.map(q => q.label), 'מקור', 'מכשיר', 'שניות למילוי'];
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const lines = [head.map(cell).join(',')];
    rows.forEach(r => lines.push([fmtDate(r.created_at), r.name, r.phone, r.email, r.consent ? 'כן' : 'לא', r.mailed ? 'כן' : 'לא', ...QS.map(q => r.answers[q.id] || ''), r.source, r.device, r.seconds].map(cell).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'סקר-בעלי-עסקים-2026.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- תשובות לדוגמה (מצב הדגמה בלבד) ----------
  function demoFill(n) {
    const rnd = a => a[Math.floor(Math.random() * a.length)];
    const some = a => a.filter(() => Math.random() < 0.35);
    const arr = JSON.parse(localStorage.getItem(DEMO_STORE) || '[]');
    for (let i = 0; i < n; i++) {
      const answers = {};
      QS.forEach(q => {
        if (q.type === 'single') answers[q.id] = rnd(q.options);
        else if (q.type === 'multi') { const s = some(q.options); answers[q.id] = (s.length ? s : [q.options[0]]).join(' | '); }
        else if (q.type === 'number') answers[q.id] = String(q.id === 'age' ? 22 + Math.floor(Math.random() * 38) : Math.floor(Math.random() * 18));
        else if (Math.random() < 0.7) answers[q.id] = 'תשובה לדוגמה מספר ' + (i + 1) + ' (' + q.label + ')';
      });
      const named = Math.random() < 0.7;
      arr.push({ id: 'demo' + Date.now() + i, created_at: new Date(Date.now() - Math.random() * 6 * 864e5).toISOString(), answers,
        name: named ? 'דוגמה ' + (i + 1) : '', email: named ? 'demo' + (i + 1) + '@example.com' : '', phone: named ? '05000000' + String(10 + i).slice(-2) : '',
        consent: named, source: '', seconds: 240 + Math.floor(Math.random() * 500), device: rnd(['טלפון', 'טלפון', 'מחשב']), mailed: false, deleted_at: null });
    }
    localStorage.setItem(DEMO_STORE, JSON.stringify(arr));
  }

  // ---------- כניסה ואירועים ----------
  function showLogin(err) { $('#app').hidden = true; $('#login').hidden = false; $('#loginErr').hidden = !err; }
  $('#loginForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#keyInput').value.trim(); if (!v) return; localStorage.setItem(KEY_STORE, v); $('#login').hidden = true; $('#app').hidden = false; refresh(); });
  $$('.tabs button').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.tab').forEach(t => { t.hidden = t.id !== 'tab-' + tab; });
    draw();
  }));
  $('#clearFilters').addEventListener('click', () => { Object.keys(filters).forEach(k => delete filters[k]); draw(); });
  $('#refresh').addEventListener('click', refresh);
  $('#export').addEventListener('click', exportCsv);
  $('#drawerClose').addEventListener('click', () => { $('#drawer').hidden = true; });
  $('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer') $('#drawer').hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#drawer').hidden = true; });

  if (SHEET && !key()) showLogin(false);
  else { $('#app').hidden = false; refresh(); }
})();
