// סקר בעלי עסקים 2026: דף פתיחה, שאלה אחר שאלה, דף תודה.
(() => {
  const CFG = window.SITE_CONFIG || {};
  const QS = window.SURVEY.questions;
  const PARTS = window.SURVEY.parts;
  const REAL = QS.filter(q => q.type !== 'info');
  const STORE = 'seker26-progress';
  const DEMO_STORE = 'seker26-demo-responses';
  const DEMO_SETTINGS = 'seker26-demo-settings';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let settings = { ...window.SITE_DEFAULTS };
  let state = load() || { i: 0, answers: {}, other: {}, started: Date.now(), done: false, sent: null };
  const DETAILS = QS.length; // המסך האחרון: פרטים
  let dir = 'in';
  let sending = false;

  function load() { try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

  // ---------- הגדרות (קישורים וטקסטים שאיתמר משנה מהדשבורד) ----------
  async function loadSettings() {
    try {
      if (CFG.endpoint) {
        const res = await fetch(CFG.endpoint + '?action=content');
        const data = await res.json();
        if (data.ok) Object.assign(settings, clean(data.content));
      } else {
        Object.assign(settings, clean(JSON.parse(localStorage.getItem(DEMO_SETTINGS) || '{}')));
      }
    } catch (e) {}
    applySettings();
  }
  function clean(map) { const o = {}; Object.keys(map || {}).forEach(k => { if (map[k] !== '' && map[k] != null) o[k] = String(map[k]); }); return o; }
  function safeUrl(u) { return /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : ''; }
  function applySettings() {
    $$('[data-edit]').forEach(n => { const v = settings[n.dataset.edit]; if (v) n.textContent = v; });
    const raffle = settings['raffle.on'] !== 'לא';
    $$('[data-raffle]').forEach(n => { n.hidden = !raffle; });
    // סרטון ההסבר
    const v = safeUrl(settings['video.url']);
    const box = $('#video');
    if (v && box) {
      const id = (v.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];
      const frame = $('.video__frame', box);
      frame.textContent = '';
      if (id) {
        const f = el('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0';
        f.title = 'סרטון הסבר מאיתמר';
        f.allow = 'accelerometer; encrypted-media; picture-in-picture';
        f.allowFullscreen = true; f.loading = 'lazy';
        frame.append(f);
        box.hidden = false;
      } else if (/\.mp4(\?|$)/i.test(v)) {
        const vid = el('video'); vid.src = v; vid.controls = true; vid.playsInline = true; vid.preload = 'metadata';
        frame.append(vid); box.hidden = false;
      }
    }
    if (settings['survey.status'] !== 'פתוח') {
      const t = settings['survey.status'] === 'בקרוב' ? 'הסקר נפתח בקרוב' : 'הסקר נסגר. תודה לכל מי שענה';
      $$('[data-start]').forEach(b => { b.disabled = true; b.textContent = t; });
    }
    if (!$('#thanks').hidden) renderThanks();
  }

  // ---------- מעבר בין מסכים ----------
  function show(id) {
    ['landing', 'survey', 'thanks'].forEach(v => { $('#' + v).hidden = v !== id; });
    window.scrollTo(0, 0);
  }

  function start() {
    if (settings['survey.status'] !== 'פתוח') return;
    if (state.done) { show('thanks'); renderThanks(); return; }
    if (!state.started) state.started = Date.now();
    show('survey');
    render();
    history.pushState({ survey: true }, '', '#survey');
  }

  // ---------- ציור שאלה ----------
  function render() {
    const box = $('#q');
    box.textContent = '';
    box.className = 'q ' + (dir === 'back' ? 'in-back' : 'in');
    void box.offsetWidth;
    const i = state.i;
    const isDetails = i >= DETAILS;
    const q = QS[i];

    // פס התקדמות
    const answeredIdx = isDetails ? REAL.length : REAL.indexOf(QS.slice(i).find(x => x.type !== 'info'));
    const pct = Math.round((isDetails ? 1 : Math.max(0, answeredIdx) / REAL.length) * 100);
    $('#barFill').style.width = Math.max(3, pct) + '%';
    $('.bar').setAttribute('aria-valuenow', pct);
    $('#partName').textContent = isDetails ? 'דבר אחרון' : PARTS[q.part];
    $('#counter').textContent = isDetails ? 'סיום' : (q.type === 'info' ? 'חצי דרך' : (REAL.indexOf(q) + 1) + ' מתוך ' + REAL.length);
    $('#back').disabled = i === 0;
    $('#hint').textContent = '';
    const next = $('#next');
    next.disabled = false;
    $('span', next).textContent = 'הבא';

    if (isDetails) { renderDetails(box); return; }

    if (q.type === 'info') {
      box.classList.add('info');
      box.insertAdjacentHTML('beforeend', '<svg class="info__x" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="#000" stroke-width="6"/><path d="M38 38 L82 82 M82 38 L38 82" fill="none" stroke="#C9A44B" stroke-width="12" stroke-linecap="round"/></svg>');
      box.append(el('h2', '', q.title), el('p', 'q__desc', q.desc));
      $('span', next).textContent = q.cta || 'ממשיכים';
      return;
    }

    box.append(el('span', 'q__num', 'שאלה ' + (REAL.indexOf(q) + 1)));
    const h = el('h2', '', q.title); h.id = 'qtitle';
    box.append(h);
    if (q.desc) box.append(el('p', 'q__desc', q.desc));
    const body = el('div', 'q__body');
    box.append(body);

    if (q.type === 'single' || q.type === 'multi') {
      if (q.type === 'multi') body.append(el('p', 'q__multi', 'אפשר לסמן כמה תשובות'));
      const list = el('div', 'opts');
      list.setAttribute('role', q.type === 'single' ? 'radiogroup' : 'group');
      list.setAttribute('aria-labelledby', 'qtitle');
      const cur = state.answers[q.id];
      q.options.forEach(o => {
        const b = el('button', 'opt' + (q.type === 'multi' ? ' opt--sq' : ''));
        b.type = 'button';
        b.append(el('span', 'opt__o'), el('span', '', o));
        const on = q.type === 'multi' ? (cur || []).includes(o) : cur === o;
        b.classList.toggle('on', on);
        b.setAttribute('role', q.type === 'single' ? 'radio' : 'checkbox');
        b.setAttribute('aria-checked', on);
        b.addEventListener('click', () => choose(q, o));
        list.append(b);
      });
      body.append(list);
      const otherOn = q.other && (q.type === 'multi' ? (cur || []).includes('אחר') : cur === 'אחר');
      if (otherOn) {
        const inp = el('input', 'field other');
        inp.type = 'text'; inp.placeholder = 'פרט/י בכמה מילים'; inp.maxLength = 200;
        inp.value = state.other[q.id] || '';
        inp.setAttribute('aria-label', 'פירוט התשובה "אחר"');
        inp.addEventListener('input', () => { state.other[q.id] = inp.value; save(); });
        body.append(inp);
      }
      if (q.type === 'single') $('#hint').textContent = 'לחיצה על תשובה ממשיכה הלאה';
    } else if (q.type === 'number') {
      const row = el('div', 'numrow');
      const inp = el('input', 'field field--num');
      inp.type = 'text'; inp.inputMode = 'numeric'; inp.maxLength = 3; inp.autocomplete = 'off';
      inp.value = state.answers[q.id] ?? '';
      inp.setAttribute('aria-labelledby', 'qtitle');
      inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, ''); state.answers[q.id] = inp.value; save(); clearErr(); });
      row.append(inp, el('span', '', q.unit || ''));
      body.append(row);
      focusSoon(inp);
    } else {
      const long = q.type === 'long';
      const inp = el(long ? 'textarea' : 'input', 'field');
      if (!long) inp.type = 'text';
      inp.maxLength = long ? 2000 : 300;
      inp.placeholder = 'התשובה שלך';
      inp.value = state.answers[q.id] || '';
      inp.setAttribute('aria-labelledby', 'qtitle');
      inp.addEventListener('input', () => { state.answers[q.id] = inp.value; save(); clearErr(); });
      body.append(inp);
      const skip = el('button', 'skip', 'לדלג על השאלה הזו');
      skip.type = 'button';
      skip.addEventListener('click', () => { go(1, true); });
      body.append(skip);
      focusSoon(inp);
      if (long && matchMedia('(min-width: 860px)').matches) $('#hint').textContent = 'Ctrl + Enter ממשיך הלאה';
    }
  }

  function focusSoon(inp) { if (matchMedia('(min-width: 860px)').matches) setTimeout(() => inp.focus(), 60); }

  function choose(q, o) {
    clearErr();
    if (q.type === 'single') {
      state.answers[q.id] = o;
      save();
      if (q.other && o === 'אחר') { dir = 'in'; render(); setTimeout(() => { const f = $('.other'); if (f) f.focus(); }, 60); return; }
      $$('.opt').forEach(b => { const on = b.lastChild.textContent === o; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      setTimeout(() => go(1), 420);
    } else {
      const cur = new Set(state.answers[q.id] || []);
      cur.has(o) ? cur.delete(o) : cur.add(o);
      state.answers[q.id] = q.options.filter(x => cur.has(x));
      save();
      const hadOther = !!$('.other');
      const needOther = q.other && cur.has('אחר');
      if (hadOther !== needOther) { const y = window.scrollY; render(); window.scrollTo(0, y); $('#q').className = 'q'; if (needOther) setTimeout(() => $('.other').focus(), 60); return; }
      $$('.opt').forEach(b => { const on = cur.has(b.lastChild.textContent); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    }
  }

  function clearErr() { const e = $('.err'); if (e) e.remove(); }
  function showErr(msg) { clearErr(); const e = el('p', 'err', msg); e.setAttribute('role', 'alert'); $('#q').append(e); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }

  function valid(q) {
    const a = state.answers[q.id];
    if (q.type === 'single') return a ? '' : 'בוחרים תשובה אחת כדי להמשיך.';
    if (q.type === 'multi') return a && a.length ? '' : 'מסמנים לפחות תשובה אחת כדי להמשיך.';
    if (q.type === 'number') {
      if (a === '' || a == null) return 'כותבים מספר כדי להמשיך.';
      const n = Number(a);
      return n >= q.min && n <= q.max ? '' : 'המספר צריך להיות בין ' + q.min + ' ל-' + q.max + '.';
    }
    return '';
  }

  function go(step, skipping) {
    if (sending) return;
    const i = state.i;
    if (step > 0) {
      if (i >= DETAILS) { submit(false); return; }
      const q = QS[i];
      if (q.type !== 'info' && !skipping) { const m = valid(q); if (m) { showErr(m); return; } }
    }
    state.i = Math.min(DETAILS, Math.max(0, i + step));
    dir = step > 0 ? 'in' : 'back';
    save();
    render();
    window.scrollTo(0, 0);
  }

  // ---------- מסך הפרטים ----------
  function renderDetails(box) {
    const d = state.details || (state.details = { name: '', email: '', phone: '', consent: false });
    const raffle = settings['raffle.on'] !== 'לא';
    box.append(el('span', 'q__num', 'דבר אחרון'));
    box.append(el('h2', '', 'לאן לשלוח לך את המתנה?'));
    const gift = settings['gift.name'], val = settings['gift.value'];
    box.append(el('p', 'q__desc', 'משאירים פרטים, ואני שולח לך למייל את ' + gift + ' (בשווי ' + val + ' ש"ח).' +
      (raffle ? ' על הדרך נכנסים גם להגרלה על ' + settings['raffle.name'] + ' בשווי ' + settings['raffle.value'] + ' ש"ח.' : '')));
    const form = el('form', 'form form--two q__body');
    form.noValidate = true;
    form.innerHTML =
      '<label>שם מלא<input class="field" name="name" autocomplete="name" maxlength="80"></label>' +
      '<label>טלפון נייד (וואטסאפ)<input class="field" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" style="text-align:right"></label>' +
      '<label class="wide">דואר אלקטרוני <small>לכאן נשלחת המתנה</small><input class="field" name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" dir="ltr" style="text-align:right"></label>' +
      '<input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<label class="consent wide"><input type="checkbox" name="consent"><span class="opt__o" style="border-radius:9px"></span><span>אני מאשר/ת לקבל חומר שיווקי, עדכונים ומבצעים ("דבר פרסומת") מאיתמר שולם והכפלה עסקית, באמצעות דואר אלקטרוני, הודעות SMS וכל אמצעי תקשורת אלקטרוני אחר, בהתאם לחוק התקשורת.</span></label>' +
      '<p class="form__note wide">בלי אישור דיוור אני לא יכול לשלוח לך את המתנה. הפרטים שמורים אצלי בלבד, ואפשר להסיר את עצמך בכל רגע.</p>';
    form.name.value = d.name; form.phone.value = d.phone; form.email.value = d.email; form.consent.checked = d.consent;
    form.addEventListener('input', () => {
      d.name = form.name.value; d.phone = form.phone.value; d.email = form.email.value; d.consent = form.consent.checked; d.hp = form.company.value;
      save(); clearErr();
    });
    form.addEventListener('submit', e => { e.preventDefault(); submit(false); });
    box.append(form);
    if (!state.done) {
      const anon = el('button', 'skip', 'לשלוח את התשובות בלי פרטים (בלי המתנה)');
      anon.type = 'button';
      anon.addEventListener('click', () => submit(true));
      box.append(anon);
    }
    $('span', $('#next')).textContent = 'שליחה וקבלת המתנה';
  }

  // ---------- שליחה ----------
  function payload(anon) {
    const answers = {};
    REAL.forEach(q => {
      let a = state.answers[q.id];
      if (a == null || a === '' || (Array.isArray(a) && !a.length)) return;
      const other = (state.other[q.id] || '').trim();
      if (Array.isArray(a)) a = a.map(x => (x === 'אחר' && other ? 'אחר: ' + other : x)).join(' | ');
      else if (a === 'אחר' && other) a = 'אחר: ' + other;
      answers[q.id] = String(a).trim();
    });
    const d = anon ? {} : (state.details || {});
    const src = new URLSearchParams(location.search).get('src') || '';
    return {
      token: CFG.token, rid: state.rid, answers,
      name: (d.name || '').trim(), email: (d.email || '').trim(), phone: (d.phone || '').trim(), consent: !anon && !!d.consent,
      company: d.hp || '', source: src.slice(0, 30), seconds: Math.round((Date.now() - (state.started || Date.now())) / 1000),
      device: matchMedia('(max-width: 859px)').matches ? 'טלפון' : 'מחשב'
    };
  }

  // CRM (Itamar 8.12): a respondent who left a name and phone is also saved as a lead in the office CRM, source seker-2026
  // 9.12 (איתמר): הערה לכרטיס ב-CRM: מה כתב על הבעיה, פרטי העסק, ומשפט פתיחה מוכן לשיחה
  function crmNote(p) {
    const a = p.answers || {};
    const cut = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const wants = a.wanthelp === 'כן';
    const lines = [wants ? 'ביקש עזרה אישית בסקר בעלי עסקים 2026 · דורש טיפול' : 'מילא את סקר בעלי עסקים 2026 (לא ביקש עזרה אישית)'];
    const prob = [['challenge', 'האתגר מספר 1'], ['frustration', 'התסכול היומיומי'], ['broken', 'מה מקולקל בתחום'], ['achievement', 'מה רוצה להשיג ב-12 חודשים'], ['question', 'השאלה שלו לאיתמר']]
      .filter(([k]) => a[k]).map(([k, l]) => '• ' + l + ': ' + cut(a[k], 400));
    if (prob.length) lines.push('', 'מה כתב על הבעיה:', ...prob);
    const biz = [['what', 'העסק'], ['stage', 'מצב העסק'], ['revenue', 'הכנסה חודשית'], ['years', 'שנות פעילות'], ['team', 'עובדים']]
      .filter(([k]) => a[k]).map(([k, l]) => l + ': ' + cut(a[k], 120));
    if (biz.length) lines.push('', 'על העסק: ' + biz.join(' · '));
    const first = String(p.name || '').trim().split(/\s+/)[0] || '';
    const pain = cut(a.challenge || a.frustration || a.broken || '', 140);
    let open = 'היי' + (first ? ' ' + first : '') + ', כאן יוסי מהצוות של איתמר שולם. ראיתי שמילאת את הסקר שלנו' + (wants ? ' וביקשת עזרה אישית' : '') + '.';
    open += pain ? ' כתבת שמה שהכי מעסיק אותך עכשיו זה "' + pain + '". אשמח לשמוע איפה זה עומד היום ומה כבר ניסית.' : ' אשמח לשמוע מה הכי תוקע אותך היום בעסק.';
    lines.push('', 'איך לפתוח את השיחה:', open);
    return lines.join('\n').slice(0, 2900);
  }

  function sendToCrm(p) {
    try {
      const phone = (p.phone || '').replace(/\D/g, '');
      if (!p.name || phone.length < 9) return;
      const body = new URLSearchParams({ name: p.name, phone, email: p.email || '', consent: p.consent ? '1' : '',
        note: crmNote(p) });
      if (p.source) body.set('utm_source', p.source);
      // 9.12 (איתמר): מי שענה "כן" על עזרה אישית מסומן ב-CRM כליד שדורש טיפול
      const wants = p.answers.wanthelp === 'כן';
      const src = wants ? 'סקר 2026 · ביקש עזרה אישית · דורש טיפול' : 'seker-2026';
      const url = 'https://hakfala-leads.vercel.app/api/lead?k=hk7Qp2vR9sK4&src=' + encodeURIComponent(src);
      const data = body.toString();
      if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob([data], { type: 'application/x-www-form-urlencoded' }));
      else fetch(url, { method: 'POST', keepalive: true, mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: data }).catch(() => {});
    } catch (e) { /* the CRM copy never blocks the survey */ }
  }

  async function submit(anon) {
    if (sending) return;
    const d = state.details || {};
    if (!anon) {
      if (!(d.name || '').trim()) return showErr('חסר שם מלא.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((d.email || '').trim())) return showErr('חסרה כתובת מייל תקינה. לשם נשלחת המתנה.');
      if ((d.phone || '').trim() && (d.phone.replace(/\D/g, '').length < 9)) return showErr('מספר הטלפון קצר מדי.');
      if (!d.consent) return showErr('מסמנים את אישור הדיוור כדי שאוכל לשלוח לך את המתנה.');
    }
    if (!state.rid) state.rid = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, '').slice(0, 12);
    const p = payload(anon);
    sending = true;
    const next = $('#next');
    next.disabled = true;
    $('span', next).textContent = 'שולח...';
    try {
      if (CFG.endpoint) {
        const res = await fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(p) });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || 'send');
        state.sent = { anon, mailed: !!data.mailed };
        if (!anon) sendToCrm(p);
      } else {
        const all = JSON.parse(localStorage.getItem(DEMO_STORE) || '[]').filter(r => r.id !== p.rid);
        all.unshift({ id: p.rid, created_at: new Date().toISOString(), answers: p.answers, name: p.name, email: p.email, phone: p.phone, consent: p.consent, source: p.source, seconds: p.seconds, device: p.device, mailed: false, deleted_at: null });
        localStorage.setItem(DEMO_STORE, JSON.stringify(all));
        state.sent = { anon, mailed: false };
      }
      state.done = true;
      save();
      sending = false;
      show('thanks');
      renderThanks();
      history.replaceState({}, '', '#thanks');
    } catch (e) {
      sending = false;
      next.disabled = false;
      $('span', next).textContent = 'שליחה וקבלת המתנה';
      showErr('השליחה לא הצליחה. בדוק את החיבור לאינטרנט ולחץ שוב. התשובות שלך שמורות כאן.');
    }
  }

  // ---------- דף התודה ----------
  function renderThanks() {
    const sent = state.sent || { anon: true };
    const raffle = settings['raffle.on'] !== 'לא';
    const giftUrl = safeUrl(settings['gift.url']);
    $('#giftCard').hidden = sent.anon;
    $('#anonCard').hidden = !sent.anon;
    $('#raffleNote').hidden = sent.anon || !raffle;
    if (!sent.anon) {
      const mail = (state.details || {}).email || '';
      const btn = $('#giftBtn');
      if (giftUrl) {
        btn.hidden = false; btn.href = giftUrl;
        $('#giftText').textContent = 'הסדנה מחכה לך כאן. כדאי לשמור את הקישור כבר עכשיו.';
      } else {
        btn.hidden = true;
        $('#giftText').textContent = 'הקישור לסדנה יישלח אליך למייל ב-24 השעות הקרובות. הכתובת: ⁨' + mail + '⁩';
      }
    }
    const gr = safeUrl(settings['group.url']);
    $('#groupBtn').hidden = !gr; if (gr) $('#groupBtn').href = gr;
    $('#joins').hidden = !gr;
    const text = 'איתמר שולם בונה תכנים וכלים חדשים לבעלי עסקים במגזר, ושואל אותנו מה אנחנו צריכים. סקר קצר, ובסוף מתנה: ' + settings['gift.name'] + ' בשווי ' + settings['gift.value'] + ' ש"ח. ' + (CFG.siteUrl || location.origin + location.pathname);
    $('#shareBtn').href = 'https://wa.me/?text=' + encodeURIComponent(text);
  }

  // ---------- אירועים ----------
  $$('[data-start]').forEach(b => b.addEventListener('click', start));
  $('#next').addEventListener('click', () => go(1));
  $('#back').addEventListener('click', () => go(-1));
  $('[data-exit]').addEventListener('click', () => { show('landing'); history.replaceState({}, '', location.pathname + location.search); refreshStartLabels(); });
  $('#addDetails').addEventListener('click', () => { state.i = DETAILS; state.done = false; state.reopened = true; save(); show('survey'); render(); });
  document.addEventListener('keydown', e => {
    if ($('#survey').hidden || e.key !== 'Enter') return;
    const t = e.target;
    if (t.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
    if (t.tagName === 'BUTTON' && !t.matches('#next')) return;
    e.preventDefault();
    go(1);
  });
  window.addEventListener('popstate', () => { if (!$('#survey').hidden) { show('landing'); refreshStartLabels(); } });

  function refreshStartLabels() {
    if (state.done || settings['survey.status'] !== 'פתוח') return;
    const started = state.i > 0;
    $$('[data-start]').forEach(b => { const s = $('span', b) || b; if (started) s.textContent = 'ממשיכים מאיפה שעצרת'; });
  }

  // ---------- פתיחה ----------
  // באתר החי, כל עוד הגיליון לא מחובר, לא אוספים תשובות (כדי שלא יאבדו). במחשב המקומי עובד מצב הדגמה.
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === 'file:';
  if (!CFG.endpoint && !LOCAL) settings['survey.status'] = 'בקרוב';
  loadSettings();
  if (state.done) { show('thanks'); renderThanks(); }
  else if (location.hash === '#survey' && settings['survey.status'] === 'פתוח') { show('survey'); render(); }
  else refreshStartLabels();
})();
