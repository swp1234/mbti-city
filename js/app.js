// The second tap of a double tap must not answer the next question or press what appears under the finger.
(function (options) {
  var last = null;
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.detail) return; // keyboard and scripts
    var quick = last && e.timeStamp - last.time < 400 && Math.abs(e.clientX - last.x) < 30 && Math.abs(e.clientY - last.y) < 30;
    if (quick && (e.target !== last.target || e.target.closest(options))) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    last = { time: e.timeStamp, x: e.clientX, y: e.clientY, target: e.target };
  }, true);
})('#question-container button');
// MBTI City Match: eight travel questions, or the four letters you already know, to one of 16 cities.
(function () {
  'use strict';

  const { AXES, CITY, points, read } = window.MBTI_CITY_READING;
  const QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'].map((key, i) => ({ key, axis: AXES[i % 4] }));
  // The order on screen changes per question so that a position never gives the letter away.
  const ORDER = [[0, 2, 1, 3], [2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 2, 0]];
  const PAGE = 'https://dopabrain.com/mbti-city/';
  const $ = (id) => document.getElementById(id);
  const t = (key) => (window.i18n ? window.i18n.t(key, '') : '');
  const lang = () => (window.i18n && window.i18n.currentLang) || 'en';
  const scene = (type) => window.MBTI_CITY_SCENES[CITY[type]];
  const sent = new Set();
  let answers = [];
  let index = 0;
  let locked = false;
  let mine = '';
  // The answers behind the result on screen, or null for someone who only gave four letters. Kept in memory only.
  let given = null;
  let buddy = ['', '', '', ''];
  let openCity = '';

  // No answer, letter or city is ever part of an event.
  function track(name, detail) {
    if (sent.has(name)) return;
    sent.add(name);
    if (typeof gtag === 'function') gtag('event', name, { event_category: 'mbti_city_match', app_language: lang(), ...detail });
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }

  function make(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }

  function renderQuestion(focus) {
    const q = QUESTIONS[index];
    const box = $('question-container');
    $('progress-text').textContent = `${index + 1} / ${QUESTIONS.length}`;
    $('progress-bar').style.width = `${((index + 1) / QUESTIONS.length) * 100}%`;
    const title = make('h2', 'question-text', t(`questions.${q.key}.text`));
    title.tabIndex = -1;
    const options = make('div', 'options');
    ORDER[index % 4].forEach((n) => {
      const b = make('button', 'option-btn');
      b.type = 'button';
      if (answers[index] === n) b.classList.add('selected');
      const icon = make('span', 'option-icon', t(`questions.${q.key}.options.${n}.icon`));
      icon.setAttribute('aria-hidden', 'true');
      b.append(icon, make('span', '', t(`questions.${q.key}.options.${n}.text`)));
      b.addEventListener('click', () => choose(n, b));
      options.append(b);
    });
    box.replaceChildren(title, options);
    if (focus) title.focus({ preventScroll: true });
  }

  function choose(n, button) {
    if (locked) return;
    locked = true;
    answers[index] = n;
    button.parentElement.querySelectorAll('.selected').forEach((b) => b.classList.remove('selected'));
    button.classList.add('selected');
    setTimeout(() => {
      locked = false;
      index += 1;
      if (index < QUESTIONS.length) { history.pushState({ step: index }, ''); renderQuestion(true); return; }
      track('mbti_city_complete');
      openResult(read(answers).type, answers.slice());
    }, 260);
  }

  // Four letter pairs as buttons; `picked` is changed in place.
  function renderLetters(box, picked, changed) {
    box.replaceChildren(...AXES.map((axis, i) => {
      const pair = make('div', 'letter');
      [...axis].forEach((letter) => {
        const b = make('button', '', letter);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(picked[i] === letter));
        b.addEventListener('click', () => {
          picked[i] = letter;
          pair.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          changed();
        });
        pair.append(b);
      });
      return pair;
    }));
  }

  function rows(items) {
    const list = make('ul', 'how');
    items.forEach(([mark, text, className]) => {
      const li = make('li', className);
      li.append(make('b', '', mark), make('span', '', text));
      list.append(li);
    });
    return list;
  }

  function openResult(type, from) {
    mine = type;
    given = from;
    buddy = ['', '', '', ''];
    openCity = '';
    history.pushState({ step: 'result' }, '');
    renderResult();
    show('result-screen');
  }

  const answerText = (q) => t(`questions.q${q + 1}.options.${given[q]}.text`);

  // The visitor's own answer, quoted next to the lines it led to.
  function quote(q, note) {
    const p = make('p', 'mine');
    p.append(make('span', 'mine-label', t('read.mine')), make('q', '', answerText(q)));
    if (note) p.append(make('b', 'mine-points', note));
    return p;
  }

  function place(city, key) {
    const p = make('p', 'place');
    p.append(make('strong', '', t(`places.${city}.${key}.name`)), make('span', '', t(`places.${city}.${key}.line`)));
    return p;
  }

  function panel(title, ...children) {
    const box = make('section', 'panel');
    box.append(make('h2', '', t(title)), ...children);
    return box;
  }

  function reading(box) {
    box.setAttribute('data-answer-reading', '');
    return box;
  }

  function renderCore(r) {
    const box = reading(make('div', 'core'));
    box.append(make('p', 'core-line', t(`read.core.${r.core}`)), make('p', '', t(`read.clear.${r.splits}`)));
    return box;
  }

  function renderDay(r) {
    const city = CITY[mine];
    const advice = (q) => make('p', '', t(`read.q${q + 1}.${given[q]}`));
    const part = (title, ...children) => {
      const box = make('div', 'day-part');
      box.append(make('h3', '', t(title)), ...children);
      return box;
    };
    return reading(panel('read.day',
      part('read.morning', place(city, given[1]), quote(1), advice(0), quote(0)),
      part('read.noon', advice(2), quote(2), advice(5), quote(5), advice(6), quote(6)),
      part('read.evening', place(city, r.evening), advice(4), quote(4))));
  }

  function renderAlmost(r) {
    const picture = make('div', 'buddy-city');
    picture.innerHTML = scene(r.almost.type);
    picture.firstChild.setAttribute('aria-hidden', 'true');
    const label = make('div');
    label.append(make('strong', '', t(`results.${r.almost.type}.name`)), make('span', '', `${mine} → ${r.almost.type}`));
    picture.append(label);
    return reading(panel('read.almost', picture, make('p', '', t(r.almost.tie ? 'read.tie' : 'read.close')),
      make('h3', '', t('read.there')), place(CITY[r.almost.type], given[1])));
  }

  function renderOdd(r) {
    if (!r.odd) return reading(panel('read.odd', make('p', '', t('read.aligned'))));
    return reading(panel('read.odd', quote(r.odd.question), make('p', '', t(`read.split.${r.odd.key}`))));
  }

  function renderWhy(r) {
    const box = panel('read.why', make('p', 'story', t(`results.${mine}.description`)));
    if (!r) return box;
    const more = reading(make('details', 'score'));
    more.append(make('summary', '', t('read.score')));
    r.axes.forEach((a) => {
      const row = make('div', 'score-row');
      const head = make('p', 'score-head');
      head.append(make('b', '', `${a.axis[0]} ${a.total[0]} : ${a.total[1]} ${a.axis[1]}`),
        make('span', '', t(!a.split ? 'read.same' : a.gap ? 'read.near' : 'read.even')));
      row.append(head, ...a.questions.map((q) => quote(q, `${a.axis[window.MBTI_CITY_READING.side(given[q])]} +${points(given[q])}`)));
      more.append(row);
    });
    box.append(more);
    return box;
  }

  // Four letters without answers: say so and offer the questions.
  function renderNoAnswers() {
    const go = make('button', 'btn primary', t('read.noBtn'));
    go.id = 'answer-btn';
    go.type = 'button';
    go.addEventListener('click', startQuestions);
    return panel('read.noTitle', make('p', '', t('read.noText')), go);
  }

  function renderResult() {
    const r = given && read(given);
    const card = make('article', 'postcard');
    card.innerHTML = scene(mine);
    card.firstChild.setAttribute('aria-hidden', 'true');
    const text = make('div', 'postcard-text');
    text.append(make('p', 'eyebrow', t('v2.eyebrow')), make('h1', '', t(`results.${mine}.name`)), make('div', 'postmark', mine));
    if (r) text.append(renderCore(r));
    card.append(text);

    const actions = make('div', 'actions');
    const send = make('button', 'btn primary', t('v2.send'));
    const save = make('button', 'btn secondary', t('v2.save'));
    send.type = save.type = 'button';
    send.addEventListener('click', () => sendToFriend(send));
    save.addEventListener('click', savePostcard);
    actions.append(send, save);

    const parts = r
      ? [renderDay(r), ...(r.almost ? [renderAlmost(r)] : []), renderOdd(r), reading(panel('read.packTitle', make('p', '', t(`read.pack.${r.pack}`)), quote(3), quote(7))), renderWhy(r)]
      : [renderNoAnswers(), renderWhy(null), panel('v2.how', rows([...mine].map((l) => [l, t(`v2.${l}`)])))];
    $('result-container').replaceChildren(card, actions, ...parts);
    renderLetters($('buddy-letters'), buddy, renderBuddy);
    renderBuddy();
    renderCities();
  }

  function renderBuddy() {
    const box = $('buddy-result');
    if (buddy.includes('')) { box.replaceChildren(); return; }
    track('mbti_city_buddy');
    const type = buddy.join('');
    const same = AXES.filter((a, i) => mine[i] === buddy[i]).length;
    const top = make('div', 'buddy-city');
    top.innerHTML = scene(type);
    top.firstChild.setAttribute('aria-hidden', 'true');
    const label = make('div');
    label.append(make('span', '', t('v2.their')), make('strong', '', t(`results.${type}.name`)), make('span', '', t('v2.score').replace('{n}', same)));
    top.append(label);
    box.replaceChildren(top, rows(AXES.map((a, i) => (mine[i] === buddy[i]
      ? [mine[i], t(`v2.s${a}`), 'same']
      : [`${mine[i]}·${buddy[i]}`, t(`v2.d${a}`), 'differ']))));
  }

  function renderCities() {
    $('all-cities').replaceChildren(...Object.keys(CITY).filter((k) => k !== mine).map((type) => {
      const b = make('button', 'city');
      const open = openCity === type;
      b.type = 'button';
      b.innerHTML = scene(type);
      b.firstChild.setAttribute('aria-hidden', 'true');
      const name = make('span', '', t(`results.${type}.name`));
      name.prepend(make('small', '', type));
      b.append(name);
      b.setAttribute('aria-expanded', String(open));
      if (open) b.append(make('span', 'city-story', t(`results.${type}.description`)));
      b.addEventListener('click', () => {
        openCity = open ? '' : type;
        track('mbti_city_browse');
        renderCities();
        const again = [...$('all-cities').children].find((x) => x.querySelector('small').textContent === type);
        again.focus({ preventScroll: true });
        again.scrollIntoView({ block: 'nearest' });
      });
      return b;
    }));
  }

  const shareText = () => `${t('share.text').replace('{city}', t(`results.${mine}.name`)).replace('{mbti}', mine)} ${t('share.cta')}`;
  const shareUrl = () => `${PAGE}?lang=${lang()}&source=city_share`;

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(() => copyOld(text));
    return copyOld(text);
  }
  function copyOld(text) {
    const area = make('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
  }

  function sendToFriend(button) {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && touch) {
      navigator.share({ text: shareText(), url: shareUrl() }).then(() => track('mbti_city_share', { method: 'native' })).catch(() => {});
      return;
    }
    copy(`${shareText()} ${shareUrl()}`).then(() => {
      track('mbti_city_share', { method: 'copy' });
      button.textContent = t('share.copied');
      setTimeout(() => { button.textContent = t('v2.send'); }, 2000);
    }).catch(() => {});
  }

  function wrapText(ctx, text, width) {
    const parts = /[\u3040-\u30ff\u4e00-\u9fff]/.test(text) ? [...text] : text.split(/(?<= )/);
    const lines = [''];
    parts.forEach((part) => {
      const next = lines[lines.length - 1] + part;
      // Closing marks stay on the line they end.
      if (ctx.measureText(next.trimEnd()).width > width && lines[lines.length - 1] && !/^[、。，！？：；」）]$/.test(part)) lines.push(part); else lines[lines.length - 1] = next;
    });
    return lines.map((l) => l.trim());
  }

  async function drawPostcard() {
    const c = make('canvas');
    c.width = 1080; c.height = 1350;
    const x = c.getContext('2d');
    const family = '"Gowun Batang", Georgia, "Noto Serif", serif';
    x.fillStyle = '#F3E7D3'; x.fillRect(0, 0, 1080, 1350);
    for (let i = -2; i < 30; i += 1) {
      x.fillStyle = i % 2 ? '#2C5FA8' : '#C2183F';
      [0, 1322].forEach((y) => { x.beginPath(); x.moveTo(i * 44 + 14, y); x.lineTo(i * 44 + 38, y); x.lineTo(i * 44 + 24, y + 28); x.lineTo(i * 44, y + 28); x.fill(); });
    }
    x.fillStyle = '#FFFFFF'; x.fillRect(60, 80, 960, 1190);
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scene(mine))}`;
    await image.decode();
    x.drawImage(image, 84, 104, 912, 570);
    x.save(); x.translate(882, 800); x.rotate(-0.2); x.strokeStyle = '#2C5FA8';
    x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 96, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 80, 0, 7); x.stroke();
    x.fillStyle = '#1D437C'; x.font = '900 48px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(mine, 0, 17); x.restore();
    x.fillStyle = '#A81236'; x.font = '700 32px system-ui, sans-serif'; x.fillText(t('v2.eyebrow'), 104, 750);
    x.fillStyle = '#3B0F1F';
    let size = 84;
    const name = t(`results.${mine}.name`);
    do { size -= 4; x.font = `800 ${size}px ${family}`; } while (x.measureText(name).width > 640 && size > 40);
    x.fillText(name, 104, 850);
    x.fillStyle = '#54283A'; x.font = '600 38px system-ui, sans-serif';
    let y = 965;
    const r = given && read(given);
    x.font = '400 36px system-ui, sans-serif';
    wrapText(x, t(r ? `read.core.${r.core}` : `v2.${mine[0]}`), 870).forEach((line) => { x.fillText(line, 104, y); y += 50; });
    if (r) {
      const stops = [given[1], r.evening].map((k) => t(`places.${CITY[mine]}.${k}.name`)).join(' → ');
      size = 34;
      do { size -= 2; x.font = `700 ${size}px system-ui, sans-serif`; } while (x.measureText(stops).width > 870 && size > 18);
      x.fillText(stops, 104, y + 10);
    }
    x.fillStyle = '#A81236'; x.font = '700 34px system-ui, sans-serif'; x.fillText('dopabrain.com/mbti-city', 104, 1230);
    return c;
  }

  async function savePostcard() {
    try {
      const canvas = await drawPostcard();
      const url = canvas.toDataURL('image/png');
      track('mbti_city_postcard');
      if (!window.matchMedia('(pointer: coarse)').matches) {
        const a = make('a');
        a.href = url; a.download = 'mbti-city.png'; a.click();
        return;
      }
      // Phone browsers and in-app browsers all allow saving a picture by holding it.
      $('card-image').src = url;
      $('card-image').alt = `${t(`results.${mine}.name`)} (${mine})`;
      $('card-dialog').showModal();
    } catch (e) { console.warn('postcard', e); }
  }

  // Nothing of the last round may survive: not the answers, not the text and picture made from them.
  function clearRound() {
    answers = []; index = 0; locked = false; mine = ''; given = null;
    $('result-container').replaceChildren();
    $('card-image').removeAttribute('src');
  }

  function startQuestions() {
    clearRound();
    history.pushState({ step: 0 }, '');
    renderQuestion(false);
    show('question-screen');
    track('mbti_city_start');
  }

  function init() {
    const known = ['', '', '', ''];
    $('start-btn').addEventListener('click', startQuestions);
    $('know-btn').addEventListener('click', () => {
      const open = $('know-panel').hidden;
      $('know-panel').hidden = !open;
      $('know-btn').setAttribute('aria-expanded', String(open));
    });
    renderLetters($('know-letters'), known, () => { $('know-go').disabled = known.includes(''); });
    $('know-go').addEventListener('click', () => { track('mbti_city_known_type'); clearRound(); openResult(known.join(''), null); });
    // Each step is one history entry, so the phone's back button goes to the previous question.
    $('back-btn').addEventListener('click', () => { if (!locked) history.back(); });
    window.addEventListener('popstate', (event) => {
      const step = event.state && event.state.step;
      if (step === 'result' && mine) { renderResult(); show('result-screen'); return; }
      if (typeof step === 'number' && answers.length >= step) { index = step; renderQuestion(false); show('question-screen'); return; }
      show('start-screen');
    });
    $('retry-btn').addEventListener('click', () => { clearRound(); show('start-screen'); });
    $('card-close').addEventListener('click', () => $('card-dialog').close());
    document.querySelectorAll('[data-target-slug]').forEach((a) => a.addEventListener('click', () => track('mbti_city_related_click', { target_slug: a.dataset.targetSlug })));

    const select = $('lang-select');
    select.addEventListener('change', () => window.i18n.switchLang(select.value));
    document.addEventListener('mbticity:language', refresh);
    function refresh() {
      select.value = lang();
      document.querySelectorAll('.next a').forEach((a) => { a.href = `/${a.dataset.targetSlug}/?lang=${lang()}`; });
      if ($('question-screen').classList.contains('active')) renderQuestion(false);
      if ($('result-screen').classList.contains('active')) renderResult();
    }

    const from = Date.now();
    const wait = setInterval(() => {
      if (!(window.i18n && window.i18n.initialized) && Date.now() - from < 2000) return;
      clearInterval(wait);
      refresh();
      $('app-loader').classList.add('hidden');
      track('mbti_city_view');
      if (new URLSearchParams(location.search).get('source') === 'city_share') track('mbti_city_share_open');
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('/mbti-city/sw.js', { scope: '/mbti-city/' }).catch(() => {});
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
